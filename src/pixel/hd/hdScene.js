// Neue Grafik „Handgezeichnet neu“ im Kampf (Etappe 1: nur Kepler-7 · Rostwüste).
// Lädt Figuren und Hintergrund aus public/art/h2/ erst, wenn sie gebraucht werden, und zeichnet sie in die
// bestehende Kampfszene (PixelBattle). Spiellogik, Treffer und Effekte bleiben unverändert.
// Schalter in den Optionen (localStorage), Standard: an.
import { buildRig, poseFor, drawRig, pointOf } from './rig.js';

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

const S = { state: 'idle', meta: null, rigs: {}, imgs: {}, bg: null, falle: {} };

function loadImg(src) {
  return new Promise((res) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });
}

/** Lädt alles einmal (im Hintergrund). Gibt true zurück, sobald es fertig ist. */
export function hdReady() {
  if (S.state === 'ready') return true;
  if (S.state === 'idle') {
    S.state = 'loading';
    (async () => {
      try {
        const meta = await (await fetch(url('rig.json'))).json();
        S.meta = meta;
        const jobs = [];
        for (const id of Object.keys(meta)) {
          if (id.startsWith('_')) continue;
          const R = buildRig(id, meta);
          if (!R) continue;
          S.rigs[id] = R;
          S.imgs[id] = {};
          for (const n of Object.keys(R.parts)) jobs.push(loadImg(url(`${id}-${n}.webp`)).then((im) => { S.imgs[id][n] = im; }));
        }
        for (const n of ['zu', 'offen', 'geschnappt']) jobs.push(loadImg(url(`falle-${n}.webp`)).then((im) => { S.falle[n] = im; }));
        jobs.push(loadImg(url('bg-rostwueste.webp')).then((im) => { S.bg = im; }));
        await Promise.all(jobs);
        S.state = 'ready';
      } catch {
        S.state = 'failed';
      }
    })();
  }
  return false;
}

export function figFor(c) {
  if (c?.subclassId && S.rigs[c.subclassId]) return c.subclassId;
  return CLASS_FIG[c?.classId] ?? 'vanguard';
}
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
 * Figur zeichnen. state: idle | walk | attack | hurt | death; a = Zeit im Zustand; size = Höhe in Szenenpixeln.
 * Gibt Kennpunkte zurück (Mündung, Mitte, Kopf) für Geschosse und Zahlen.
 */
export function drawHdFigure(ctx, id, { x, y, size, state = 'idle', a = 0, t = 0, ph = 0, white = false, alpha = 1, trap = 'hand' }) {
  const R = S.rigs[id];
  if (!R) return null;
  const scale = size / R.height;
  const pose = poseFor(R, state, a, t, ph);
  const hide = id === 'trapper' ? new Set(['falle']) : null;
  drawRig(ctx, R, S.imgs[id], pose, x, y, scale, { white, alpha, hide });
  if (id === 'trapper' && trap === 'hand' && S.falle.zu) {
    const h = pointOf(R, pose, R.hand, x, y, scale);
    const im = S.falle.zu;
    const k = (size * 0.2) / im.width;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(im, h.x - im.width * k / 2, h.y - im.height * k * 0.3, im.width * k, im.height * k);
    ctx.restore();
  }
  return { pose, scale, R };
}

/** Kennpunkt (muzzle, center, headTop) einer gezeichneten Figur in Szenenkoordinaten. */
export function hdPoint(id, which, x, y, size) {
  const R = S.rigs[id];
  if (!R) return { x, y: y - size / 2 };
  return pointOf(R, poseFor(R, 'idle', 0, 0), R[which], x, y, size / R.height);
}

/** Falle in einem Zustand zeichnen (am Boden). */
export function drawTrap(ctx, kind, x, y, w) {
  const im = S.falle[kind];
  if (!im) return;
  const k = w / im.width;
  ctx.drawImage(im, x - (im.width * k) / 2, y - im.height * k, im.width * k, im.height * k);
}
