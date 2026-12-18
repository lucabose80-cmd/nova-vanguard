// Neue Grafik „Handgezeichnet neu“ im Kampf (Etappe 1: nur Kepler-7 · Rostwüste).
// Lädt Figuren und Hintergrund aus public/art/h2/ erst, wenn sie gebraucht werden, und zeichnet sie in die
// bestehende Kampfszene (PixelBattle). Spiellogik, Treffer und Effekte bleiben unverändert.
// Schalter in den Optionen (localStorage), Standard: an.
import { buildFig, poseFig, drawFig, pointFig } from './figur.js';
import { VEH_SCALE_S, VEH_FLY_W_S, VEH_LEN_S } from '../formation.js';

const LS_KEY = 'nova-vanguard-hd-art';
const listeners = new Set();
let enabled = true;
try { enabled = localStorage.getItem(LS_KEY) !== 'off'; } catch { /* ignore */ }
export const hdArtEnabled = () => enabled;
export const onHdArtSetting = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export function setHdArtEnabled(on) {
  enabled = !!on;
  try { localStorage.setItem(LS_KEY, enabled ? 'on' : 'off'); } catch { /* ignore */ }
  listeners.forEach((f) => f(enabled));
}

/** Gebiete mit neuer Grafik (Etappe 1). */
export const HD_REGIONS = new Set(['p1/r1']);
export const hdRegion = (loc) => HD_REGIONS.has(`${loc?.planet ?? 'p1'}/${loc?.region ?? 'r1'}`);

// Unterklasse -> Figur; ohne Unterklasse die erste Unterklasse der Klasse
const CLASS_FIG = { soldier: 'vanguard', guardian: 'shieldbearer', medic: 'fieldmedic', sniper: 'marksman', hunter: 'trapper', engineer: 'turret' };
export const ENEMY_FIG = { scrapbot: 'scrapbot', scrapGunner: 'scrapGunner', raiderGrunt: 'raiderGrunt', raiderHeavy: 'raiderHeavy', raider: 'varok' };

const BASE = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');
const url = (n) => `${BASE}art/h2/${n}`;

const S = { state: 'idle', meta: null, rigs: {}, imgs: {}, loaded: {}, bg: null, falle: {} }; // rigs = Ganzfiguren (figur.js)

function loadImg(src) {
  return new Promise((res) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });
}

const loading = {};
/** Lädt die Bilder einer Figur einmal; Rückgabe: Promise. */
function loadFigure(id) {
  const F = S.rigs[id];
  if (!F) return Promise.resolve();
  loading[id] ??= Promise.all(F.pieces.map((n) => loadImg(url(`fig-${id}-${n}.webp`)).then((im) => { S.imgs[id][n] = im; }))).then(() => { S.loaded[id] = true; });
  return loading[id];
}

/** Lädt alles einmal (im Hintergrund). Gibt true zurück, sobald es fertig ist. */
export function hdReady() {
  if (S.state === 'ready') return true;
  if (S.state === 'idle') {
    S.state = 'loading';
    (async () => {
      try {
        const meta = await (await fetch(url('figuren.json'))).json();
        S.meta = meta;
        const jobs = [];
        for (const id of Object.keys(meta)) {
          const F = buildFig(id, meta);
          if (!F) continue;
          S.rigs[id] = F;
          S.imgs[id] = {};
          // Fraktions-Varianten (<herkunft>-<klasse>) erst bei Bedarf laden, Legion und Gegner sofort
          if (!id.includes('-')) jobs.push(loadFigure(id));
        }
        for (const n of ['zu', 'offen', 'geschnappt']) jobs.push(loadImg(url(`falle-${n}.webp`)).then((im) => { S.falle[n] = im; }));
        jobs.push(loadImg(url('bg-rostwueste.webp')).then((im) => { S.bg = im; }));
        await Promise.all(jobs);
        for (const id of Object.keys(S.rigs)) if (!id.includes('-')) S.loaded[id] = true;
        S.state = 'ready';
      } catch {
        S.state = 'failed';
      }
    })();
  }
  return false;
}

/** Klasse (Legion-Figur) eines Charakters. */
function baseFig(c) {
  if (c?.subclassId && S.rigs[c.subclassId] && !c.subclassId.includes('-')) return c.subclassId;
  return CLASS_FIG[c?.classId] ?? 'vanguard';
}
/** Figur eines Charakters: Fraktions-Variante, sobald geladen (sonst Legion-Figur, die Variante lädt im Hintergrund). */
export function figFor(c) {
  const base = baseFig(c);
  const key = c?.origin && c.origin !== 'terran' ? `${c.origin === 'colonist' ? 'pirate' : c.origin}-${base}` : null;
  if (key && S.rigs[key]) {
    if (S.loaded[key]) return key;
    loadFigure(key);
  }
  return base;
}
/** Klasse einer Figur-ID ohne Fraktion (z. B. 'xeno-trapper' -> 'trapper'). */
/** Klasse + Fraktion eines Charakters für die Klasseneffekte, ohne Bilder zu laden (alte Pixelgrafik). */
export function crewFx(c) {
  const sc = c?.subclassId;
  return { cls: sc && !sc.includes('-') && CFX_IDS.has(sc) ? sc : CLASS_FIG[c?.classId] ?? 'vanguard', origin: c?.origin === 'colonist' ? 'pirate' : c?.origin ?? 'terran' };
}
const CFX_IDS = new Set(['vanguard', 'grenadier', 'shieldbearer', 'colossus', 'fieldmedic', 'dronedoc', 'marksman', 'scout', 'jetpack', 'trapper', 'turret', 'saboteur']);
export const figClass = (id) => id.slice(id.lastIndexOf('-') + 1);
/** Fraktion einer Figur-ID ('xeno-trapper' -> 'xeno', Legion-Figuren: 'terran'). */
export const figOrigin = (id) => (id.includes('-') ? id.slice(0, id.indexOf('-')) : 'terran');
export const enemyFig = (rigName, boss) => (boss ? 'varok' : ENEMY_FIG[rigName] ?? 'scrapbot');
export const rigOf = (id) => S.rigs[id];

// Figurenhöhe in Szenenpixeln (Szene ist 112 hoch)
export const HD_SIZE = { crew: 40, enemy: 42, boss: 74 };

/** Hintergrund: Wüste, über die ganze Höhe, beim Weiterziehen langsam verschoben (gespiegelt gekachelt, ohne Naht). */
export function drawHdBg(ctx, W, H, groundY, scroll) {
  const bg = S.bg;
  if (!bg) return false;
  // Der Sandboden liegt im unteren Drittel des Bildes: Bild so skalieren, dass 80 % Bildhöhe auf der Bodenlinie liegt
  const s = Math.max(H / bg.height, (groundY / 0.8) / bg.height);
  const w = bg.width * s, h = bg.height * s;
  const y = groundY - h * 0.8;
  const off = ((scroll * 0.6) % (2 * w) + 2 * w) % (2 * w);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  for (let x = -off; x < W; x += w) {
    const k = Math.round((x + off) / w);
    if (k % 2) {
      ctx.save();
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(bg, 0, 0, w, h);
      ctx.restore();
    } else ctx.drawImage(bg, x, y, w, h);
  }
  ctx.restore();
  return true;
}

/** Schatten unter einer Figur: dunkler Kern mit weichem Rand, damit sie fest auf dem Boden steht. Flieger: kleiner und blasser. */
export function hdShadow(ctx, x, y, w, k = 1, fly = 0) {
  const f = fly ? Math.max(0.35, 1 - fly / 40) : 1;
  ctx.save();
  ctx.globalAlpha = k;
  const ry = Math.max(1.4, w * 0.13);
  const g = ctx.createRadialGradient(x, y + 0.5, 0, x, y + 0.5, w * 0.55 * f);
  g.addColorStop(0, `rgba(25,12,8,${0.7 * f})`);
  g.addColorStop(0.55, `rgba(25,12,8,${0.45 * f})`);
  g.addColorStop(1, 'rgba(25,12,8,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y + 0.5, w * 0.55 * f, ry * (0.9 + 0.2 * f), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Figur zeichnen. state: idle | walk | attack | throw | hurt | death; a = Zeit im Zustand; size = Höhe in Szenenpixeln.
 */
export function drawHdFigure(ctx, id, { x, y, size, state = 'idle', a = 0, t = 0, ph = 0, white = false, alpha = 1, ready = false }) {
  const F = S.rigs[id];
  if (!F) return null;
  const scale = size / F.height;
  const pose = poseFig(F, state, a, t, ph, ready);
  const yy = y + (F.fly ? 0 : 0.8);
  drawFig(ctx, F, S.imgs[id], pose, x, yy, scale, { white, alpha });
  // Schildkante mit genau der gezeichneten Pose (das Energieschild sitzt so immer am Generator)
  let sh = null;
  if (F.shield) {
    const [name, px, py, pyb] = F.shield;
    const p0 = pointFig(F, pose, [name, px, py], x, yy, scale), p1 = pointFig(F, pose, [name, px, pyb], x, yy, scale);
    sh = { x: Math.max(p0.x, p1.x), y0: p0.y, y1: p1.y };
  }
  return { pose, scale, F, sh };
}

/** Kennpunkt (muzzle, hand, center, headTop) einer Figur (Standard: in Ruhe, mit state 'attack' und a = 0.1 mit angelegter Waffe), in Szenenkoordinaten. */
export function hdPoint(id, which, x, y, size, state = 'idle', a = 0) {
  const F = S.rigs[id];
  if (!F) return { x, y: y - size / 2 };
  return pointFig(F, poseFig(F, state, a, 0), F[which], x, y, size / F.height);
}

/** Vorderkante des getragenen Schilds (Schildträger, Koloss) in Szenenkoordinaten: { x, y0, y1 } oder null. */
export function hdShield(id, x, y, size, state = 'idle', a = 0, t = 0, ph = 0) {
  const F = S.rigs[id];
  if (!F?.shield) return null;
  const [name, px, py, pyb] = F.shield;
  const pose = poseFig(F, state, a, t, ph);
  const k = size / F.height;
  const p0 = pointFig(F, pose, [name, px, py], x, y, k);
  const p1 = pointFig(F, pose, [name, px, pyb], x, y, k);
  return { x: Math.max(p0.x, p1.x), y0: p0.y, y1: p1.y };
}

/** Falle in einem Zustand zeichnen (am Boden). */
export function drawTrap(ctx, kind, x, y, w) {
  const im = S.falle[kind];
  if (!im) return;
  const k = w / im.width;
  ctx.drawImage(im, x - (im.width * k) / 2, y - im.height * k, im.width * k, im.height * k);
}

// ---------- Fahrzeuge (vehikel.json, veh-<id>.webp), laden bei Bedarf ----------
// Maßstab je Bauart steht im Regelwerk (formation.js VEH_SCALE_S / VEH_FLY_W_S, docs/kampfszene.md).
// Mündungen, die die Bildanalyse falsch gesetzt hat (Bildpunkte im Fahrzeugbild): Titan-Kanone oben, Kanonenboot-MG unter der Nase.
// (Späh-Gleiter, Truppengleiter und Bunker: Mündung von Hand in vehikel.json, Dachgeschütz bzw. Schiene unter der Nase.)
const MUZZLE_FIX = { titan: [340, 14], gunship: [412, 160] };
const V = { meta: null, imgs: {}, state: 'idle' };
function loadVehicles() {
  if (V.state !== 'idle') return;
  V.state = 'loading';
  fetch(url('vehikel.json')).then((r) => r.json()).then((meta) => { V.meta = meta; V.state = 'ready'; }).catch(() => { V.state = 'failed'; });
}
/** Fahrzeugbild bereit? Gibt { img, m } oder null zurück und lädt es sonst im Hintergrund. */
export function hdVehicle(id) {
  loadVehicles();
  const m = V.meta?.[id];
  if (!m) return null;
  if (V.imgs[id] === undefined) { V.imgs[id] = null; loadImg(url(`veh-${id}.webp`)).then((im) => { V.imgs[id] = im; }); }
  return V.imgs[id] ? { img: V.imgs[id], m } : null;
}
/**
 * Fahrzeug zeichnen. x = Mitte, y = Boden (bei Schwebern Mitte), hover = schwebt, kick = Rückstoß 0..1, tilt = Neigung in Grad.
 * Gibt die Mündung in Szenenkoordinaten zurück.
 */
export function hdVehicleGeom(id, v, x, y, { hover = false, kick = 0, k = 1, S = HD_SIZE.crew } = {}) {
  const wS = VEH_FLY_W_S[id] ?? VEH_LEN_S[id];
  const s = (wS ? (S * wS) / v.m.w : (S * (VEH_SCALE_S[id] ?? 1.4)) / v.m.h) * k;
  const w = v.m.w * s, h = v.m.h * s;
  const bottom = hover ? y + h / 2 : y;
  const cx = x - kick * 2;
  const mz = MUZZLE_FIX[id] ?? v.m.muzzle;
  return { s, w, h, bottom, cx, mx: cx + (mz[0] - v.m.w / 2) * s, my: bottom - (v.m.h - mz[1]) * s };
}
export function drawHdVehicle(ctx, id, v, x, y, { hover = false, kick = 0, tilt = 0, alpha = 1, k = 1, shadow = true, S = HD_SIZE.crew, groundY = null } = {}) {
  const { w, h, bottom, cx, mx, my } = hdVehicleGeom(id, v, x, y, { hover, kick, k, S });
  if (shadow) hdShadow(ctx, x, hover ? (groundY ?? y + 30) : y + 0.5, w * 0.8, alpha, hover ? 40 : 0);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(cx, bottom);
  ctx.rotate((tilt * Math.PI) / 180);
  ctx.drawImage(v.img, -w / 2, -h, w, h);
  ctx.restore();
  return { x: mx, y: my, w, h };
}

/** Für die Galerie (galerie.html): alle Figuren-IDs, Laden einer Figur, Ladezustand. */
export const hdFigureIds = () => Object.keys(S.rigs);
export const hdLoadFigure = (id) => loadFigure(id);
export const hdFigureLoaded = (id) => !!S.loaded[id];
export const hdVehicleIds = () => [...Object.keys(VEH_SCALE_S), ...Object.keys(VEH_LEN_S), ...Object.keys(VEH_FLY_W_S)];
