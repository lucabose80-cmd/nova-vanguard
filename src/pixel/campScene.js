// Lager-Ansicht (eigener Tab): große Pixelszene, die mit der Basisstufe wächst.
// Feldlager -> Außenposten -> Festung, danach (Vorschau) Raumschiff und Raumstation.
// Rein optisch: Gebäude sind antippbar über HTML-Flächen (hotspots), Logik bleibt in game/base.js.
import { Bitmap } from './rig/bitmap.js';
import { frameAt, rigFor } from './rig/rig.js';
import { drawnVehicle } from './rig/vehicleArt.js';
import { hash, mix } from './biomes.js';
import { surfaceTexture, renderSphere } from './planetSurface.js';
import { dockedShipImage } from './spaceScene.js';
import { baseSprite, startRaid, drawRaid, BASE_COLORS as C, bmRect as rect, bmBags as bags, bmTent as tent, bmFlag as flag, bmTurret as turret, bmCrenel as crenel } from './baseScene.js';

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

/** Landeplattform unter dem Hangarmodul: Fahrzeuge stehen darauf statt mitten im Modul. */
const dockPad = (w) => mk(w, 8, (bm) => {
  rect(bm, 0, 3, w, 3, C.steelD); rect(bm, 0, 3, w, 1, C.steelL);
  for (let x = 3; x < w - 3; x += 6) rect(bm, x, 4, 3, 1, C.warn);
  rect(bm, 4, 0, 2, 4, C.steelD); rect(bm, w - 6, 0, 2, 4, C.steelD);
  rect(bm, 2, 6, 2, 1, '#7fe9ff'); rect(bm, w - 4, 6, 2, 1, '#7fe9ff');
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
    park: [[152, G + 10], [177, G + 10]], posts: [[48, G - 2], [57, G - 2], [66, G - 2], [75, G - 2], [118, G]], fire: [138, G - 2], bagsRow: [[0, 94, 38], [86, 95, 8]],
    desc: 'Zelte, Sandsäcke, ein Lagerfeuer',
  },
  outpost: {
    items: [
      [() => baseSprite('outpost').canvas, 0, G - 36], [() => labBuilding(32, 24), 64, G - 24],
      [() => board(), 98, G - 22], [() => container(40, 30), 114, G - 30], [() => hangarShed(40, 34), 154, G - 34],
    ],
    hot: { guard: [0, 64, 62, 36], lab: [64, 76, 32, 24], board: [98, 78, 14, 22], hq: [114, 70, 40, 30], hangar: [154, 66, 38, 34] },
    park: [[150, G + 10], [176, G + 10]], posts: null, postsFrom: 'outpost', fire: null,
    desc: 'Bunker, Wachturm, Container und Fahrzeughalle',
  },
  fortress: {
    items: [
      [() => baseSprite('fortress').canvas, 0, G - 46], [() => board(), 70, G - 22], [() => hqTower(30, 62), 96, G - 62],
      [() => labBuilding(32, 28), 128, G - 28], [() => hangarShed(36, 40), 156, G - 40],
    ],
    hot: { guard: [0, 54, 66, 46], board: [70, 78, 14, 22], hq: [96, 38, 30, 62], lab: [128, 72, 32, 28], hangar: [156, 60, 36, 40] },
    park: [[152, G + 10], [177, G + 10]], posts: null, postsFrom: 'fortress', fire: null,
    desc: 'Mauern, Geschütztürme, Kommandoturm, Forschung und Hangar',
  },
  ship: {
    items: [[() => shipHull(), 2, 46], [() => board(), 118, G - 22]],
    hot: { lab: [10, 54, 50, 36], guard: [14, 44, 30, 16], hangar: [76, 70, 36, 22], board: [118, 78, 14, 22], hq: [136, 46, 46, 28] },
    park: [[86, 90], [104, 90]], posts: [[130, G], [150, G], [60, 90]], fire: null,
    desc: 'Eigenes Schiff: Brücke, Frachtraum, Labor',
  },
  station: {
    items: [[() => stationHub(), 66, 22], [() => stationModule(44, 26), 14, 38], [() => stationModule(44, 26), 134, 38], [() => stationModule(34, 22), 76, 84], [() => board(), 8, 80], [() => dockPad(56), 130, 66]],
    hot: { hq: [66, 22, 60, 50], lab: [14, 38, 44, 26], hangar: [134, 38, 44, 26], guard: [76, 84, 34, 22], board: [8, 80, 14, 22] },
    park: [[142, 67], [174, 67]], posts: [[88, 104], [98, 104]], fire: null,
    desc: 'Station im Orbit: Brücke, Labor, Dock',
  },
};

const skyBands = ['#0b1030', '#131a46', '#1f2358', '#2f2a66', '#483a73', '#6a4a76'];
function paintBackdrop(ctx, stage, seed) {
  const space = stage.env === 'space';
  const bands = space ? ['#02030a', '#050818', '#0a1230'] : skyBands;
  const h = space ? CAMP_H : G;
  // weicher Verlauf Zeile für Zeile statt harter Streifen
  for (let y = 0; y < h; y++) {
    const u = (y / Math.max(1, h - 1)) * (bands.length - 1), i = Math.min(bands.length - 2, Math.floor(u));
    const f = u - i;
    ctx.fillStyle = mix(bands[i], bands[i + 1], f * f * (3 - 2 * f));
    ctx.fillRect(0, y, CAMP_W, 1);
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(hash(seed + i) * CAMP_W), y = Math.floor(hash(seed + i * 3 + 1) * (space ? CAMP_H : G * 0.7));
    ctx.fillStyle = hash(i * 5) > 0.8 ? '#ffffffcc' : '#9fb4ff77';
    ctx.fillRect(x, y, 1, 1);
  }
  if (space) {
    // Planet unten: echte Oberfläche mit Licht und Atmosphäre (gleicher Stil wie die Karten)
    const R = 128, cx = 96, cy = 224;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 2 * R + 4;
    const g2 = cv.getContext('2d');
    const img = g2.createImageData(cv.width, cv.height);
    renderSphere(img, cv.width, surfaceTexture('ocean', ['#9fe6ff', '#2a74b8', '#061428'], 'camp'), { yaw: 25, tilt: 12, R, rimAmt: 0.8 });
    g2.putImageData(img, 0, 0);
    ctx.drawImage(cv, cx - R - 2, cy - R - 2);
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

// ---------- Eigene Kreuzer und Begleitschiffe an der Station ----------
const DOCKS = [[46, 101], [146, 101]];
const CR_SCALE = 0.55; // Kreuzer in Lagergröße
const escortHome = (i, t) => {
  const a = t * 0.28 + (i * Math.PI * 2) / 6;
  return { x: 96 + Math.cos(a) * 80, y: 24 + Math.sin(a) * 13, face: Math.sin(a) > 0 };
};
/** Position eines Begleitschiffs im Gefecht: vor der Station, aufgefächert. */
const escortFight = (i) => ({ x: 120 + (i % 3) * 11, y: 26 + ((i * 17) % 58) });
function drawDockedFleet(ctx, fleet, t, raid) {
  (fleet.cruisers ?? []).slice(0, DOCKS.length).forEach((c, i) => {
    const im = dockedShipImage('capital', { level: c.level, type: c.type, flip: false });
    if (!im?.img) return;
    const [x, y] = DOCKS[i];
    const bob = Math.round(Math.sin(t * 1.4 + i * 2) * 0.6);
    const w = Math.round(im.w * CR_SCALE), h = Math.round(im.h * CR_SCALE);
    ctx.drawImage(im.img, Math.round(x - w / 2), Math.round(y - h / 2) + bob, w, h);
  });
  (fleet.escorts ?? []).slice(0, 6).forEach((e, i) => {
    if (raid?.escDead?.[i]) return;
    const fight = raid && raid.t > 1.6;
    const pos = fight ? escortFight(i) : escortHome(i, t);
    const face = fight ? false : pos.face;
    const im = dockedShipImage(e.cls, { level: e.level, flip: face });
    if (!im?.img) return;
    ctx.fillStyle = '#9fe9ff';
    if (Math.floor(t * 6 + i) % 2) ctx.fillRect(Math.round(pos.x + (face ? -im.w / 2 - 1 : im.w / 2)), Math.round(pos.y), 1, 1);
    ctx.drawImage(im.img, Math.round(pos.x - im.w / 2), Math.round(pos.y - im.h / 2));
  });
}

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

  // Wachen (bei einem Überfall zeichnet die Überfall-Animation die Verteidiger selbst)
  const posts = campPosts(stageId);
  const groundRaid = view.raid?.kind === 'ground';
  // Im Raumschiff und in der Station stehen keine Figuren/Fahrzeuge frei im Bild: sie würden schweben
  const inSpace = stageId === 'ship' || stageId === 'station';
  (groundRaid || inSpace ? [] : view.guards ?? []).slice(0, posts.length).forEach((c, i) => {
    const rig = rigFor(c);
    drawF(ctx, frameAt(rig, 'idle', t + i * 0.37, 4), posts[i][0], posts[i][1] + 1, 0.5);
  });

  // Fahrzeuge im Hangar
  (inSpace ? [] : view.vehicles ?? []).slice(0, sc.park.length).forEach((vid, i) => {
    const v = drawnVehicle(vid, view.skin ?? '');
    if (!v) return;
    const f = v.idle[Math.floor(t * 2 + i) % v.idle.length];
    const sc2 = 0.25;
    const bob = v.hover || v.float ? Math.round(Math.sin(t * 2 + i) * 1) : 0;
    if (stageId !== 'ship' && stageId !== 'station') {
      // Bodenkontakt: weicher Schatten unter dem Fahrzeug, Schwebende werfen ihn etwas kleiner
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      const sw = v.hover || v.float ? 14 : 20;
      ctx.fillRect(Math.round(sc.park[i][0] - sw / 2), sc.park[i][1] + 1, sw, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(Math.round(sc.park[i][0] - sw / 2 - 2), sc.park[i][1] + 1, sw + 4, 1);
    }
    drawF(ctx, f, sc.park[i][0], sc.park[i][1] + bob, sc2);
  });

  // Fahrzeug-Armee (Bodenlager): Begleiter in einer Reihe vorn, größer als die Hangar-Plätze, damit man sie sieht
  (view.army ?? []).slice(0, 3).forEach((vid, i) => {
    const v = drawnVehicle(vid, view.skin ?? '');
    if (!v) return;
    const f = v.idle[Math.floor(t * 2 + i) % v.idle.length];
    const x = 70 + i * 30;
    const y = G + 17;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(x - 11, y + 1, 22, 2);
    drawF(ctx, f, x, y, 0.34);
  });

  // Eigene Schiffe an der Station: Kreuzer liegen in den Docks, Begleitschiffe patrouillieren (im Angriff fliegen sie raus und kämpfen)
  if ((stageId === 'station' || stageId === 'ship') && view.fleet) drawDockedFleet(ctx, view.fleet, t, view.raid?.kind === 'space' ? view.raid : null);

  // Zustand der Station und Überfälle
  if (stageId === 'station' || stageId === 'ship') drawStationState(ctx, stageId, view, t);
  if (view.inc && stageId === 'station') drawIncoming(ctx, view.inc, t);
  if (view.raid) {
    const dt = view.dt ?? 0.09;
    const alive = view.raid.kind === 'ground' ? drawCampGroundRaid(ctx, stageId, view.raid, dt) : drawSpaceRaid(ctx, view.raid, dt);
    if (!alive) view.raid.done = true;
  }
  if (view.banner) drawBanner(ctx, view.banner, view.dt ?? 0.09);

  // Blinkende Lichter (Funkfeuer)
  if (Math.floor(t * 1.5) % 2 === 0) {
    ctx.fillStyle = '#ff4d4d';
    const beacon = { camp: [111, 58], outpost: [47, 62], fortress: [111, 30], ship: [150, 3], station: [96, 18] }[stageId];
    ctx.fillRect(beacon[0], beacon[1], 2, 2);
  }
}

// ---------- Überfälle, Alarm, Schäden in der Lagerszene (rein optisch, Ergebnis kommt aus der Spiellogik) ----------
export const campPosts = (stageId) => {
  const sc = STAGE_SCENES[stageId];
  return sc.posts ?? baseSprite(sc.postsFrom).posts.map(([px, py]) => [px, py + (sc.postsFrom === 'outpost' ? G - 36 : G - 46)]);
};

const fxNew = () => ({ parts: [] });
function fxBurst(fx, x, y, cols, n = 8, speed = 30) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
    fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 8, life: 0.35 + Math.random() * 0.4, c: cols[i % cols.length] });
  }
}
function fxDraw(ctx, fx, dt) {
  fx.parts = fx.parts.filter((p) => (p.life -= dt) > 0);
  for (const p of fx.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
}

/** Kurzer Schriftzug oben im Bild (z. B. ÜBERFALL!). tone: good | danger | warn */
export const newBanner = (text, tone = 'danger') => ({ text, tone, t: 0 });
export function drawBanner(ctx, b, dt) {
  b.t += dt;
  const a = Math.max(0, Math.min(1, (3.2 - b.t) * 2, b.t * 6));
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = "bold 9px 'NovaIcons', monospace"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = Math.ceil(ctx.measureText(b.text).width) + 8;
  ctx.fillStyle = '#05070dcc'; ctx.fillRect(Math.round(CAMP_W / 2 - w / 2), 6, w, 12);
  ctx.fillStyle = { good: '#7dffb0', danger: '#ff6b6b', warn: '#ffd24d' }[b.tone] ?? '#fff';
  ctx.fillText(b.text, CAMP_W / 2, 12);
  ctx.restore();
}

// -- Bodenüberfall: Angreifer laufen durch das Tor am rechten Rand an, die Wachen schießen --
function drawGate(ctx, t, open) {
  const x = CAMP_W - 14;
  rectC(ctx, x, G - 20, 3, 22, '#3a4254'); rectC(ctx, x + 11, G - 20, 3, 22, '#3a4254'); rectC(ctx, x, G - 22, 14, 3, '#566078');
  rectC(ctx, x + 3, G - 19, 8, 21, open ? '#1a1410' : '#2a2f3c');
  ctx.fillStyle = Math.floor(t * 4) % 2 ? '#ff4d4d' : '#7a2020'; ctx.fillRect(x + 6, G - 25, 2, 2);
}
const rectC = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

/** Überfall auf die Bodenbasis. result = state.base.lastRaid, guards = Figuren der Verteidigung. */
export function startCampGroundRaid(stageId, result, guards, approach, seed = 1) {
  const posts = campPosts(stageId);
  const raid = startRaid(result, guards.slice(0, posts.length), approach, seed);
  raid.kind = 'ground';
  raid.fx = fxNew();
  return raid;
}
export function drawCampGroundRaid(ctx, stageId, raid, dt) {
  const posts = campPosts(stageId).map(([x, y]) => ({ x, y }));
  const right = Math.min(166, Math.max(...posts.map((p) => p.x)) + 26);
  drawGate(ctx, raid.t, raid.t > 0.6 && raid.t < 5);
  const env = {
    W: CAMP_W, groundY: G + 7, posts, right,
    burst: (x, y, cols, n, sp) => fxBurst(raid.fx, x, y, cols, n, sp),
    say: (text, tone) => { raid.banner = newBanner(text, tone); },
  };
  const alive = drawRaid(ctx, raid, dt, env);
  fxDraw(ctx, raid.fx, dt);
  if (raid.hit > 0) { ctx.fillStyle = `rgba(255,60,30,${raid.hit * 0.14})`; ctx.fillRect(0, 0, CAMP_W, CAMP_H); }
  if (raid.banner) drawBanner(ctx, raid.banner, dt);
  return alive;
}

// -- Raumangriff auf die Station --
const SHIP_COL = { rival: ['#7fb0ff', '#2f5fb0'], event: ['#ff9a3d', '#a8541a'], purge: ['#c58bff', '#6a2fa8'], mine: ['#9fe9ff', '#3a8aa8'] };
const shipCache = {};
/** Kleines Raumschiff, Nase nach links. */
const smallShip = (kind) => (shipCache[kind] ??= mk(14, 7, (bm) => {
  const [hull, dark] = SHIP_COL[kind] ?? SHIP_COL.event;
  rect(bm, 2, 2, 9, 3, hull); rect(bm, 0, 3, 3, 1, hull); rect(bm, 8, 0, 3, 7, dark); rect(bm, 4, 2, 3, 1, '#ffffffaa'); rect(bm, 11, 3, 2, 1, '#ffb066');
}));
const HUB = [96, 52];
const line = (ctx, x0, y0, x1, y1, c) => { ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };

/** Angriff auf die Station. result = { won, src, name } aus siege.raid.history[0]. */
export function startSpaceRaid(result, seed = 1, fleet = null) {
  const n = 3 + Math.floor(hash(seed) * 3);
  const ships = Array.from({ length: n }, (_, i) => ({
    delay: i * 0.4, y: 22 + ((i * 17 + Math.floor(hash(seed + i) * 9)) % 56), stop: 132 + (i % 3) * 10,
    dieAt: result.won ? 4.6 + i * 0.75 : 1e9, dead: false, shot: hash(seed + i * 3) * 0.5,
  }));
  return { kind: 'space', fleet, escDead: {}, t: 0, won: !!result.won, src: result.src ?? 'event', ships, fx: fxNew(), total: result.won ? 4.6 + n * 0.75 + 1.4 : 10.5, hit: 0, banner: newBanner('ANGRIFF!', 'danger'), lasers: [] };
}
export function drawSpaceRaid(ctx, raid, dt) {
  raid.t += dt;
  const t = raid.t, fly = 3.6;
  const [hx, hy] = HUB;
  let strike = 0;
  raid.ships.forEach((s, i) => {
    const k = Math.max(0, Math.min(1, (t - 1 - s.delay) / fly));
    if (t < 1 + s.delay) return;
    const leaving = !raid.won && t > raid.total - 3.2;
    const x = leaving ? s.stop + (t - (raid.total - 3.2)) * 26 : CAMP_W + 14 - (CAMP_W + 14 - s.stop) * (1 - Math.pow(1 - k, 2));
    if (s.dead) return;
    if (t > s.dieAt) { s.dead = true; fxBurst(raid.fx, x, s.y, ['#ffffff', '#ffd24d', '#ff8a3d'], 16, 50); return; }
    ctx.drawImage(smallShip(raid.src), Math.round(x - 7), Math.round(s.y - 3));
    if (k >= 1 && !leaving) {
      s.shot -= dt;
      if (s.shot <= 0) { s.shot = 0.55 + hash(i + Math.floor(t * 4)) * 0.5; raid.lasers.push({ x0: x - 6, y0: s.y, x1: hx + 18, y1: hy + (i - 2) * 6, life: 0.12, c: '#ff5a5a' }); if (!raid.won) strike = 1; else if (t > 3) strike = 0.4; }
    }
  });
  // Abwehrfeuer der Station
  if (t > 2.6 && t < raid.total - 1) {
    raid.fireAt = (raid.fireAt ?? 0) - dt;
    if (raid.fireAt <= 0) {
      raid.fireAt = 0.35;
      const tgt = raid.ships.filter((s) => !s.dead && t > 1 + s.delay + 1.5);
      if (tgt.length) { const a = tgt[Math.floor(hash(Math.floor(t * 7)) * tgt.length)]; raid.lasers.push({ x0: hx + 24, y0: hy - 4 + (Math.floor(t * 5) % 3) * 6, x1: a.stop, y1: a.y, life: 0.1, c: '#7fe9ff' }); }
    }
  }
  // Eigene Begleitschiffe und Kreuzer greifen ein: Feuer auf die nächsten Angreifer, bei einer Niederlage fallen einige
  if (raid.fleet && t > 2.2 && t < raid.total - 1.2) {
    raid.escAt = (raid.escAt ?? 0) - dt;
    if (raid.escAt <= 0) {
      raid.escAt = 0.28;
      const alive = raid.ships.filter((s) => !s.dead && t > 1 + s.delay + 1.5);
      if (alive.length) {
        const k = raid.escK = ((raid.escK ?? 0) + 1) % 997;
        const esc = (raid.fleet.escorts ?? []).slice(0, 6);
        const src = k % (esc.length + (raid.fleet.cruisers?.length ?? 0) || 1);
        const a = alive[k % alive.length];
        if (src < esc.length) { if (!raid.escDead[src]) { const p = escortFight(src); raid.lasers.push({ x0: p.x + 4, y0: p.y, x1: a.stop - 4, y1: a.y, life: 0.1, c: '#9fe9ff' }); } }
        else { const [dx, dy] = DOCKS[src - esc.length] ?? DOCKS[0]; raid.lasers.push({ x0: dx + 10, y0: dy - 2, x1: a.stop - 4, y1: a.y, life: 0.1, c: '#7fe9ff' }); }
      }
    }
    if (!raid.won) {
      (raid.fleet.escorts ?? []).slice(0, 2).forEach((e, i) => {
        if (!raid.escDead[i] && t > raid.total - 5.2 + i * 0.9) { raid.escDead[i] = true; const p = escortFight(i); fxBurst(raid.fx, p.x, p.y, ['#ffffff', '#9fe9ff', '#ff8a3d'], 14, 40); }
      });
    }
  }
  raid.lasers = raid.lasers.filter((l) => (l.life -= dt) > 0);
  for (const l of raid.lasers) line(ctx, l.x0, l.y0, l.x1, l.y1, l.c);
  if (strike && !raid.won) { raid.hit = Math.min(1, raid.hit + 0.15); fxBurst(raid.fx, hx + 8 + Math.random() * 20, hy - 8 + Math.random() * 16, ['#ff8a3d', '#ffd24d', '#555a68'], 3, 26); }
  raid.hit *= 0.93;
  if (raid.hit > 0.05) { ctx.fillStyle = `rgba(255,60,30,${raid.hit * 0.22})`; ctx.fillRect(0, 0, CAMP_W, CAMP_H); }
  if (!raid.ended && t > raid.total - 3.2) { raid.ended = true; raid.banner = newBanner(raid.won ? 'ABGEWEHRT' : 'STATION GETROFFEN', raid.won ? 'good' : 'danger'); }
  fxDraw(ctx, raid.fx, dt);
  if (raid.banner) drawBanner(ctx, raid.banner, dt);
  return t < raid.total;
}

/** Anflug-Warnung: Feindschiffe nähern sich, roter Rand blinkt. inc = { p: 0..1, src, alarm }. */
export function drawIncoming(ctx, inc, t) {
  const n = 3;
  for (let i = 0; i < n; i++) {
    const x = CAMP_W + 12 - (CAMP_W - 150) * Math.min(1, inc.p) - i * 7;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(smallShip(inc.src ?? 'event'), Math.round(x - 7), 26 + i * 18);
  }
  ctx.globalAlpha = 1;
  if (Math.floor(t * 2) % 2 === 0) {
    ctx.fillStyle = '#ff4d4d88';
    ctx.fillRect(0, 0, CAMP_W, 1); ctx.fillRect(0, CAMP_H - 1, CAMP_W, 1); ctx.fillRect(0, 0, 1, CAMP_H); ctx.fillRect(CAMP_W - 1, 0, 1, CAMP_H);
  }
  ctx.font = "bold 8px 'NovaIcons', monospace"; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  ctx.fillStyle = inc.alarm ? '#ffd24d' : '#ff6b6b';
  ctx.fillText(inc.alarm ? '📯 ALARM' : 'ANFLUG', CAMP_W - 3, 3);
}

/** Beschädigte Station (hurt) raucht und funkt, Wrack (wreck) treibt als Trümmer im Orbit. */
export function drawStationState(ctx, stageId, view, t) {
  const smoke = (x, y, k) => {
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.6 + i * 0.2 + k * 0.13) % 1;
      ctx.fillStyle = `rgba(150,150,160,${0.55 * (1 - ph)})`;
      const s = 2 + Math.floor(ph * 3);
      ctx.fillRect(Math.round(x + Math.sin(ph * 5 + i + k) * 3), Math.round(y - ph * 18), s, s);
    }
  };
  const spark = (x, y, k) => { if (Math.floor(t * 6 + k * 3) % 3 === 0) { ctx.fillStyle = '#ffe27a'; ctx.fillRect(x + (k % 3), y - (k % 2), 1, 1); ctx.fillRect(x - 2, y + 1, 1, 1); } };
  if (stageId === 'station' && view.hurt && !view.wreck) {
    smoke(82, 30, 1); smoke(150, 44, 2); smoke(30, 46, 3);
    spark(100, 36, 1); spark(140, 52, 2); spark(40, 56, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(14, 22, 164, 66);
  }
  if (view.wreck) {
    // Trümmer: dunkle Platten mit Rauch und Funken, treiben langsam
    const parts = stageId === 'station'
      ? [[70, 34, 22, 6], [104, 40, 16, 5], [60, 58, 12, 4], [118, 62, 20, 5], [90, 74, 10, 3], [40, 46, 14, 4], [146, 50, 12, 4]]
      : [[150, 14, 12, 4], [164, 22, 8, 3], [140, 26, 9, 3]];
    if (stageId === 'station') { ctx.fillStyle = 'rgba(3,5,12,0.78)'; ctx.fillRect(0, 0, CAMP_W, CAMP_H - 18); }
    parts.forEach(([x, y, w, h], i) => {
      const dx = Math.round(Math.sin(t * 0.5 + i) * 2), dy = Math.round(Math.cos(t * 0.4 + i * 2) * 2);
      ctx.fillStyle = '#2b303d'; ctx.fillRect(x + dx, y + dy, w, h);
      ctx.fillStyle = '#4a5266'; ctx.fillRect(x + dx, y + dy, w, 1);
      ctx.fillStyle = '#10131c'; ctx.fillRect(x + dx + 2, y + dy + h - 1, w - 3, 1);
      if (i % 3 === 0) spark(x + dx + 2, y + dy, i);
    });
    if (stageId === 'station') { smoke(96, 52, 4); ctx.fillStyle = '#ff6b6b'; if (Math.floor(t * 1.5) % 2) ctx.fillRect(96, 50, 2, 2); }
  }
}
