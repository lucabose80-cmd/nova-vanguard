// Neue Grafik „Handgezeichnet neu“ im Kampf (Etappe 1: nur Kepler-7 · Rostwüste).
// Lädt Figuren und Hintergrund aus public/art/h2/ erst, wenn sie gebraucht werden, und zeichnet sie in die
// bestehende Kampfszene (PixelBattle). Spiellogik, Treffer und Effekte bleiben unverändert.
// Schalter in den Optionen (localStorage), Standard: an.
import { buildFig, poseFig, drawFig, pointFig } from './figur.js';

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

/** Weicher Schatten unter einer Figur. */
export function hdShadow(ctx, x, y, w) {
  ctx.save();
  ctx.fillStyle = 'rgba(40,20,10,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 0.5, w / 2, Math.max(1.2, w * 0.12), 0, 0, Math.PI * 2);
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
  drawFig(ctx, F, S.imgs[id], pose, x, y, scale, { white, alpha });
  return { pose, scale, F };
}

/** Kennpunkt (muzzle, hand, center, headTop) einer Figur (Standard: in Ruhe, mit state 'attack' und a = 0.1 mit angelegter Waffe), in Szenenkoordinaten. */
export function hdPoint(id, which, x, y, size, state = 'idle', a = 0) {
  const F = S.rigs[id];
  if (!F) return { x, y: y - size / 2 };
  return pointFig(F, poseFig(F, state, a, 0), F[which], x, y, size / F.height);
}

/** Falle in einem Zustand zeichnen (am Boden). */
export function drawTrap(ctx, kind, x, y, w) {
  const im = S.falle[kind];
  if (!im) return;
  const k = w / im.width;
  ctx.drawImage(im, x - (im.width * k) / 2, y - im.height * k, im.width * k, im.height * k);
}
