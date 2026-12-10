// Lager-Ansicht (eigener Tab): große Pixelszene, die mit der Basisstufe wächst.
// Feldlager -> Außenposten -> Festung, danach (Vorschau) Raumschiff und Raumstation.
// Rein optisch: Gebäude sind antippbar über HTML-Flächen (hotspots), Logik bleibt in game/base.js.
import { Bitmap } from './rig/bitmap.js';
import { frameAt, rigFor } from './rig/rig.js';
import { drawnVehicle } from './rig/vehicleArt.js';
import { hash } from './biomes.js';
import { baseSprite, BASE_COLORS as C, bmRect as rect, bmBags as bags, bmTent as tent, bmFlag as flag, bmTurret as turret, bmCrenel as crenel } from './baseScene.js';

export const CAMP_W = 192;
export const CAMP_H = 120;
const G = 100; // Bodenlinie

const mk = (w, h, paint) => {
  const bm = new Bitmap(w, h);
  paint(bm);
  bm.outline('#0a0d14');
  return bm.toCanvas();
};
const circle = (bm, cx, cy, r, c) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.4) bm.set(cx + x, cy + y, c); };
const ring = (bm, cx, cy, rx, ry, c) => { for (let a = 0; a < 360; a += 2) bm.set(cx + Math.cos((a * Math.PI) / 180) * rx, cy + Math.sin((a * Math.PI) / 180) * ry, c); };
const lamps = (bm, x, y, n, step, c = C.lamp) => { for (let i = 0; i < n; i++) rect(bm, x + i * step, y, 2, 2, c); };

// ---------- Gebäude (Bitmaps) ----------
const container = (w, h, { roof = C.steelD, body = C.steel, door = true } = {}) => mk(w, h, (bm) => {
  rect(bm, 0, 3, w, h - 3, body);
  rect(bm, 0, 3, w, 1, C.steelL);
  rect(bm, 0, h - 2, w, 2, C.steelD);
  for (let x = 4; x < w - 2; x += 5) rect(bm, x, 4, 1, h - 6, C.steelD);
  rect(bm, -0, 0, w, 3, roof);
  rect(bm, 0, 0, w, 1, C.steelL);
  lamps(bm, 3, 7, Math.floor((w - 8) / 7), 7);
  if (door) { rect(bm, w - 11, h - 12, 8, 10, C.dark); rect(bm, w - 11, h - 12, 8, 1, C.warn); }
});
const dish = (bm, x, y) => {
  rect(bm, x + 3, y + 4, 1, 6, C.steelL);
  for (let i = 0; i < 9; i++) bm.set(x + i - 1, y + Math.round(Math.abs(i - 4) * 0.6), C.steelL);
  for (let i = 1; i < 8; i++) bm.set(x + i - 1, y + 1 + Math.round(Math.abs(i - 4) * 0.6), C.concL);
  bm.set(x + 3, y - 2, C.warn);
};
const hangarShed = (w, h, open = true) => mk(w, h, (bm) => {
  rect(bm, 0, 5, w, h - 5, C.conc);
  rect(bm, 0, 5, w, 1, C.concL);
  rect(bm, 0, h - 2, w, 2, C.concD);
  for (let i = 0; i < 5; i++) rect(bm, i * 2, i, w - i * 4, 1, i === 0 ? C.steelL : C.steel);
  rect(bm, 4, 9, w - 8, h - 11, C.dark);
  if (open) for (let x = 6; x < w - 6; x += 7) rect(bm, x, 11, 1, h - 13, '#1d2332');
  else for (let y = 11; y < h - 3; y += 4) rect(bm, 4, y, w - 8, 1, C.steelD);
  rect(bm, 4, 7, w - 8, 2, C.warn);
  for (let x = 6; x < w - 8; x += 6) rect(bm, x, 7, 3, 2, C.dark);
  rect(bm, w - 6, 2, 1, 3, C.lamp);
});
const nest = (w) => mk(w, 18, (bm) => {
  bags(bm, 0, 7, w, 3);
  turret(bm, 6, 6);
  turret(bm, w - 14, 6);
  rect(bm, 0, 16, w, 1, C.bagD);
});
const board = () => mk(14, 22, (bm) => {
  rect(bm, 2, 8, 2, 14, C.wood); rect(bm, 10, 8, 2, 14, C.wood);
  rect(bm, 0, 0, 14, 10, C.steelD); rect(bm, 1, 1, 12, 8, C.dark);
  rect(bm, 2, 2, 5, 3, C.warn); rect(bm, 8, 2, 4, 1, C.lamp); rect(bm, 8, 4, 4, 1, C.lamp); rect(bm, 2, 6, 9, 1, C.steelL);
});
const labTent = () => mk(34, 26, (bm) => {
  tent(bm, 13, 6, 24, 12, '#7a8a94', '#56646e', '#9db0ba');
  rect(bm, 24, 14, 8, 10, C.steelD); rect(bm, 25, 15, 6, 3, C.lamp); rect(bm, 25, 19, 6, 1, C.warn);
  dish(bm, 22, 0);
});
const labBuilding = (w, h) => mk(w, h, (bm) => {
  rect(bm, 0, 6, w, h - 6, C.steel); rect(bm, 0, 6, w, 1, C.steelL); rect(bm, 0, h - 2, w, 2, C.steelD);
  for (let x = 3; x < w - 6; x += 7) { rect(bm, x, 11, 5, 5, C.dark); rect(bm, x + 1, 12, 3, 1, C.lamp); }
  rect(bm, w - 9, h - 11, 6, 9, C.dark);
  rect(bm, 0, 3, w, 3, C.concD);
  dish(bm, w - 14, 0);
  circle(bm, 7, 5, 4, C.concL);
});
const hqTower = (w, h) => mk(w, h, (bm) => {
  rect(bm, 0, 8, w, h - 8, C.conc); rect(bm, 0, 8, w, 1, C.concL); rect(bm, w - 4, 8, 4, h - 8, C.concD);
  for (let y = 14; y < h - 6; y += 8) lamps(bm, 3, y, Math.floor((w - 8) / 6), 6);
  rect(bm, w / 2 - 3, h - 12, 6, 12, C.dark);
  crenel(bm, -1, 4, w + 2);
  rect(bm, w / 2, -8, 1, 12, C.steelL); rect(bm, w / 2 - 2, -5, 5, 1, C.steelL);
  flag(bm, 3, -2, 10);
});

// ---------- Raumschiff und Station (Vorschau) ----------
const shipHull = () => mk(188, 52, (bm) => {
  // Rumpf mit Nase nach rechts
  for (let y = 8; y < 44; y++) {
    const k = Math.abs(y - 26) / 18;
    const front = 166 + Math.round((1 - k * k) * 20);
    for (let x = 12; x < front; x++) bm.set(x, y, y < 14 ? '#aab3c6' : y > 38 ? '#4c5262' : y < 20 ? '#8a94aa' : '#6a7284');
  }
  rect(bm, 12, 25, 154, 1, C.steelD);
  for (let x = 20; x < 160; x += 14) rect(bm, x, 14, 1, 24, C.steelD);
  // Brücke (Kuppel) vorn oben
  for (let y = 0; y < 12; y++) { const hw = Math.round(14 * Math.sqrt(1 - Math.pow((11 - y) / 12, 2))); for (let x = -hw; x <= hw; x++) bm.set(150 + x, y + 2, y < 4 ? '#8fe9ff' : '#3aa8c8'); }
  lamps(bm, 40, 28, 6, 9, '#ffe9a3');
  // Frachtraum offen
  rect(bm, 76, 26, 36, 18, C.dark); rect(bm, 76, 26, 36, 1, C.warn); lamps(bm, 80, 28, 7, 4, '#ffe9a3');
  // Triebwerke links
  rect(bm, 2, 12, 10, 8, C.steelD); rect(bm, 2, 30, 10, 8, C.steelD); rect(bm, 0, 14, 3, 4, '#ff9a3d'); rect(bm, 0, 32, 3, 4, '#ff9a3d');
  // Heckflosse
  for (let i = 0; i < 12; i++) rect(bm, 18 + i, 2 + i * 0.5, 4, 8, C.steelD);
  // Landebeine
  rect(bm, 40, 44, 3, 8, C.steelD); rect(bm, 140, 44, 3, 8, C.steelD); rect(bm, 36, 50, 11, 2, C.steelL); rect(bm, 136, 50, 11, 2, C.steelL);
});
const stationHub = () => mk(60, 60, (bm) => {
  ring(bm, 30, 30, 28, 9, C.steelL); ring(bm, 30, 30, 27, 8, C.steel); ring(bm, 30, 31, 28, 9, C.steelD);
  circle(bm, 30, 30, 14, C.steel); circle(bm, 30, 30, 10, C.concL); circle(bm, 30, 30, 6, C.dark); circle(bm, 30, 30, 2, C.lamp);
  rect(bm, 29, 2, 2, 14, C.steelL);
  lamps(bm, 12, 29, 2, 30, C.warn);
});
const stationModule = (w, h) => mk(w, h, (bm) => {
  rect(bm, 0, 4, w, h - 8, C.steel); rect(bm, 0, 4, w, 1, C.steelL); rect(bm, 0, h - 5, w, 1, C.steelD);
  rect(bm, 0, 8, 3, h - 16, C.steelD); rect(bm, w - 3, 8, 3, h - 16, C.steelD);
  lamps(bm, 6, 9, Math.floor((w - 10) / 7), 7);
  rect(bm, 6, h - 12, w - 12, 5, C.dark);
  rect(bm, w / 2 - 1, 0, 2, 4, C.steelL);
});

// ---------- Stufen: Aufbau, Standplätze, Antipp-Flächen ----------
// hot: [x, y, w, h] je Gebäude. park: Standplätze für Fahrzeuge (Fuß). posts: Standplätze der Wachen (Fuß).
const STAGE_SCENES = {
  camp: {
    items: [
      [() => labTent(), 4, G - 26], [() => nest(46), 38, G - 18],
      [() => mk(50, 40, (bm) => { tent(bm, 25, 6, 38, 23, C.tent, C.tentD, C.tentL); flag(bm, 44, 0, 14); }), 84, G - 40],
      [() => board(), 142, G - 22], [() => mk(40, 34, (bm) => { for (const x of [1, 37]) rect(bm, x, 6, 2, 28, C.wood); for (let y = 0; y < 8; y++) for (let x = 0; x < 40; x++) if ((x + y) % 3) bm.set(x, y + (Math.abs(x - 20) < 12 ? 0 : 3), x % 2 ? C.tentD : C.tentL); }), 152, G - 34],
    ],
    hot: { lab: [4, 74, 34, 26], guard: [38, 82, 46, 18], hq: [84, 60, 50, 40], board: [142, 78, 14, 22], hangar: [152, 66, 40, 34] },
    park: [[160, G - 1], [180, G - 1]], posts: [[48, G - 2], [57, G - 2], [66, G - 2], [75, G - 2], [118, G]], fire: [138, G - 2], bagsRow: [[0, 94, 38], [86, 95, 8]],
    desc: 'Zelte, Sandsäcke, ein Lagerfeuer',
  },
  outpost: {
    items: [
      [() => baseSprite('outpost').canvas, 0, G - 36], [() => labBuilding(32, 24), 64, G - 24],
      [() => board(), 98, G - 22], [() => container(40, 30), 114, G - 30], [() => hangarShed(40, 34), 154, G - 34],
    ],
    hot: { guard: [0, 64, 62, 36], lab: [64, 76, 32, 24], board: [98, 78, 14, 22], hq: [114, 70, 40, 30], hangar: [154, 66, 38, 34] },
    park: [[166, G - 1], [182, G - 1]], posts: null, postsFrom: 'outpost', fire: null,
    desc: 'Bunker, Wachturm, Container und Fahrzeughalle',
  },
  fortress: {
    items: [
      [() => baseSprite('fortress').canvas, 0, G - 46], [() => board(), 70, G - 22], [() => hqTower(30, 62), 96, G - 62],
      [() => labBuilding(32, 28), 128, G - 28], [() => hangarShed(36, 40), 156, G - 40],
    ],
    hot: { guard: [0, 54, 66, 46], board: [70, 78, 14, 22], hq: [96, 38, 30, 62], lab: [128, 72, 32, 28], hangar: [156, 60, 36, 40] },
    park: [[168, G - 1], [184, G - 1]], posts: null, postsFrom: 'fortress', fire: null,
    desc: 'Mauern, Geschütztürme, Kommandoturm, Forschung und Hangar',
  },
  ship: {
    items: [[() => shipHull(), 2, 46], [() => board(), 118, G - 22]],
    hot: { lab: [10, 54, 50, 36], guard: [14, 44, 30, 16], hangar: [76, 70, 36, 22], board: [118, 78, 14, 22], hq: [136, 46, 46, 28] },
    park: [[86, 90], [104, 90]], posts: [[130, G], [150, G], [60, 90]], fire: null,
    desc: 'Eigenes Schiff: Brücke, Frachtraum, Labor',
  },
  station: {
    items: [[() => stationHub(), 66, 22], [() => stationModule(44, 26), 14, 38], [() => stationModule(44, 26), 134, 38], [() => stationModule(34, 22), 76, 84], [() => board(), 8, 80]],
    hot: { hq: [66, 22, 60, 50], lab: [14, 38, 44, 26], hangar: [134, 38, 44, 26], guard: [76, 84, 34, 22], board: [8, 80, 14, 22] },
    park: [[148, 62], [166, 62]], posts: [[88, 104], [98, 104]], fire: null,
    desc: 'Station im Orbit: Brücke, Labor, Dock',
  },
};

const skyBands = ['#0b1030', '#131a46', '#1f2358', '#2f2a66', '#483a73', '#6a4a76'];
function paintBackdrop(ctx, stage, seed) {
  const space = stage.env === 'space';
  const bands = space ? ['#04060f', '#060a1a', '#0a1028'] : skyBands;
  const h = space ? CAMP_H : G;
  bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, Math.floor((h * i) / bands.length), CAMP_W, Math.ceil(h / bands.length) + 1); });
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(hash(seed + i) * CAMP_W), y = Math.floor(hash(seed + i * 3 + 1) * (space ? CAMP_H : G * 0.7));
    ctx.fillStyle = hash(i * 5) > 0.8 ? '#ffffffcc' : '#9fb4ff77';
    ctx.fillRect(x, y, 1, 1);
  }
  if (space) {
    // Planet unten
    const cx = 96, cy = 220, r = 128;
    const g = ctx.createRadialGradient(cx, cy, r - 14, cx, cy, r);
    g.addColorStop(0, '#2c5b7a'); g.addColorStop(1, '#8fd0ff');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff22';
    for (let i = 0; i < 7; i++) ctx.fillRect(Math.floor(hash(i + 40) * CAMP_W), 112 + (i % 3) * 3, 20 + (i % 4) * 8, 1);
    return;
  }
  // Mond
  ctx.fillStyle = '#d8dff0'; ctx.beginPath(); ctx.arc(158, 20, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#aab3cc'; ctx.fillRect(155, 18, 3, 2); ctx.fillRect(160, 22, 2, 2);
  // ferne Hügel
  ctx.fillStyle = '#241f3c';
  for (let x = 0; x < CAMP_W; x++) { const y = G - 14 - Math.round(Math.sin(x / 17 + seed) * 4 + Math.sin(x / 7) * 2); ctx.fillRect(x, y, 1, G - y); }
  // Boden
  ctx.fillStyle = '#4a4032'; ctx.fillRect(0, G, CAMP_W, CAMP_H - G);
  ctx.fillStyle = '#6a5a44'; ctx.fillRect(0, G, CAMP_W, 1);
  ctx.fillStyle = '#3a3226';
  for (let i = 0; i < 40; i++) ctx.fillRect(Math.floor(hash(i + 90) * CAMP_W), G + 2 + Math.floor(hash(i + 7) * (CAMP_H - G - 3)), 3 + Math.floor(hash(i) * 6), 1);
}

const cache = {};
/** Feste Ebene (Himmel, Boden, Gebäude) einer Stufe als Canvas. */
export function campStatic(stageId, stage) {
  if (cache[stageId]) return cache[stageId];
  const sc = STAGE_SCENES[stageId];
  const canvas = document.createElement('canvas');
  canvas.width = CAMP_W; canvas.height = CAMP_H;
  const ctx = canvas.getContext('2d');
  paintBackdrop(ctx, stage, stageId.length * 3);
  for (const [make, x, y] of sc.items) ctx.drawImage(make(), x, y);
  if (sc.bagsRow) {
    const bm = new Bitmap(CAMP_W, CAMP_H);
    for (const [x, y, w] of sc.bagsRow) bags(bm, x, y, w, 2);
    bm.outline('#0a0d14');
    ctx.drawImage(bm.toCanvas(), 0, 0);
  }
  cache[stageId] = canvas;
  return canvas;
}

export const campHotspots = (stageId) => STAGE_SCENES[stageId].hot;
export const campDesc = (stageId) => STAGE_SCENES[stageId].desc;

const drawF = (ctx, f, x, y, scale, flip = false) => {
  const w = f.w * scale, h = f.h * scale;
  if (flip) { ctx.save(); ctx.translate(Math.round(x + f.ax * scale), Math.round(y - f.ay * scale)); ctx.scale(-1, 1); ctx.drawImage(f.img, 0, 0, w, h); ctx.restore(); }
  else ctx.drawImage(f.img, Math.round(x - f.ax * scale), Math.round(y - f.ay * scale), w, h);
};

/**
 * Eine Animationsbild zeichnen. view = { stageId, guards: [Figuren], vehicles: [Fahrzeug-IDs], skin }.
 * t in Sekunden.
 */
export function drawCamp(ctx, stageId, stage, view, t) {
  const sc = STAGE_SCENES[stageId];
  ctx.clearRect(0, 0, CAMP_W, CAMP_H);
  ctx.drawImage(campStatic(stageId, stage), 0, 0);

  // Lagerfeuer
  if (sc.fire) {
    const [fx, fy] = sc.fire;
    ctx.fillStyle = C.wood; ctx.fillRect(fx - 4, fy - 1, 9, 2);
    const fl = Math.floor(t * 8);
    for (let i = 0; i < 3; i++) {
      const h = 5 + Math.round(hash(fl + i * 9) * 4) - i;
      ctx.fillStyle = ['#ff7a2d', '#ffb02d', '#ffe27a'][i];
      ctx.fillRect(fx - 2 + i, fy - 1 - h + i * 2, 5 - i * 2, h - i * 2);
    }
    ctx.fillStyle = 'rgba(255,150,60,0.12)'; ctx.beginPath(); ctx.arc(fx, fy - 4, 20, 0, Math.PI * 2); ctx.fill();
  }

  // Wachen
  const posts = sc.posts ?? baseSprite(sc.postsFrom).posts.map(([px, py]) => [px, py + (sc.postsFrom === 'outpost' ? G - 36 : G - 46)]);
  (view.guards ?? []).slice(0, posts.length).forEach((c, i) => {
    const rig = rigFor(c);
    drawF(ctx, frameAt(rig, 'idle', t + i * 0.37, 4), posts[i][0], posts[i][1] + 1, 0.5);
  });

  // Fahrzeuge im Hangar
  (view.vehicles ?? []).slice(0, sc.park.length).forEach((vid, i) => {
    const v = drawnVehicle(vid, view.skin ?? '');
    if (!v) return;
    const f = v.idle[Math.floor(t * 2 + i) % v.idle.length];
    const sc2 = 0.25;
    const bob = v.hover || v.float ? Math.round(Math.sin(t * 2 + i) * 1) : 0;
    drawF(ctx, f, sc.park[i][0], sc.park[i][1] + bob, sc2);
  });

  // Blinkende Lichter (Funkfeuer)
  if (Math.floor(t * 1.5) % 2 === 0) {
    ctx.fillStyle = '#ff4d4d';
    const beacon = { camp: [111, 58], outpost: [47, 62], fortress: [111, 30], ship: [150, 3], station: [96, 18] }[stageId];
    ctx.fillRect(beacon[0], beacon[1], 2, 2);
  }
}
