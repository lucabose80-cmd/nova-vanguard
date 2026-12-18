// Ganzfiguren im Stil „Handgezeichnet neu“ (public/art/h2/fig-*.webp, gebaut von tools/imagegen/figur_build.py).
// Jede Figur ist ihr ganzes, freigegebenes Bild, nur an der Hüfte in drei Stücke geschnitten: Oberkörper (mit Kopf,
// Armen, Waffe) und zwei Beine. In Ruhe ergibt das genau das ganze Bild: keine schwebenden Köpfe, keine Gelenke.
// Bewegung: Atmen, Laufen (Beine schwingen um die Hüfte), Rückstoß, Wurf, Treffer, Fallen. Effekte bleiben Code.

/** Figur aus figuren.json vorbereiten. Koordinaten: Bildpunkte, Ursprung = Fußpunkt (Mitte zwischen den Beinen, Boden). */
export function buildFig(id, meta) {
  const m = meta?.[id];
  if (!m) return null;
  const ax = m.beinL && m.beinR ? (m.beinL[0] + m.beinR[0]) / 2 : m.w / 2;
  const ay = m.foot;
  const rel = (p) => [p[0] - ax, p[1] - ay];
  return {
    id,
    w: m.w,
    h: m.h,
    face: m.face,
    fly: !!m.fly,
    ax,
    ay,
    height: m.foot - m.headTop[1],
    hip: m.hip - ay,
    pieces: m.pieces,
    legs: { beinL: m.beinL && rel(m.beinL), beinR: m.beinR && rel(m.beinR) },
    muzzle: ['oben', ...rel(m.muzzle)],
    hand: ['oben', ...rel(m.hand)],
    headTop: ['oben', ...rel(m.headTop)],
    center: ['oben', ...rel(m.center)],
    // Zusatzanker (tools/imagegen/anker_extra.py): Drohne des Drohnenarztes, Mündung des Geschützes; sonst Mündung der Waffe
    drone: ['oben', ...rel(m.drone ?? m.muzzle)],
    gun: ['oben', ...rel(m.gun ?? m.muzzle)],
    // Waffe anlegen: Winkel (Grad), um den der Oberkörper gedreht wird, damit die Mündung waagerecht zeigt.
    // Nur bei Figuren mit Schusswaffe (Schild, Werkzeug und Fallen bleiben, wie gezeichnet).
    aim: AIMLESS.has(id.slice(id.lastIndexOf('-') + 1)) ? 0 : aimAngle(m),
  };
}

const AIMLESS = new Set(['shieldbearer', 'colossus', 'trapper', 'turret']);
function aimAngle(m) {
  const cx = m.center[0], cy = m.center[1];
  const dx = m.muzzle[0] - cx, dy = m.muzzle[1] - cy;
  const phi = (Math.atan2(dy, Math.abs(dx) < 1 ? 1 : dx * (m.face || 1)) * 180) / Math.PI; // Grad, positiv = nach unten
  return Math.max(0, Math.min(30, phi)) * 0.9;
}

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

/**
 * Pose: root (ganze Figur um den Fußpunkt), oben (Oberkörper um die Hüfte), beinL/beinR (Drehung um den Beinansatz).
 * state: idle | walk | attack | throw | hurt | death; a = Zeit im Zustand (s), t = Gesamtzeit (s), ph = Phase je Figur.
 */
export function poseFig(F, state, a, t, ph = 0, ready = false) {
  const f = F.face;
  const H = F.height;
  const br = Math.sin(t * 2.2 + ph);
  const p = {
    root: { x: 0, y: 0, r: 0 },
    oben: { x: 0, y: 0, r: Math.sin(t * 1.1 + ph * 2) * 0.9, sy: 1 + br * 0.016, aim: 0 },
    beinL: { r: 0 },
    beinR: { r: 0 },
  };
  // Lebendig im Stand: Gewicht verlagert sich, Beine federn leicht, im Gefecht wippt die Figur (Kampfhaltung)
  const sw = Math.sin(t * 0.9 + ph * 3);
  p.root.x = sw * H * 0.006 * f;
  p.beinL.r = sw * 1.6;
  p.beinR.r = -sw * 1.6;
  if (ready) {
    p.root.y -= (0.5 + 0.5 * Math.sin(t * 5.2 + ph)) * H * 0.008;
    p.oben.r += Math.sin(t * 2.6 + ph) * 0.7;
  }
  // Waffe in Anschlag: in Kampfhaltung halb, beim Schuss ganz, danach wieder senken
  let aimK = ready ? 0.5 : 0;
  if (state === 'attack') aimK = a < 0.07 ? 0.5 + 0.5 * ease(a / 0.07) : a < 0.3 ? 1 : 1 - 0.5 * ease((a - 0.3) / 0.12);
  p.oben.aim = -(F.aim ?? 0) * aimK * f;
  if (F.fly) {
    p.root.y = -H * 0.05 - Math.abs(Math.sin(t * 2.5 + ph)) * H * 0.02;
    p.beinL.r = 5 * f + Math.sin(t * 3 + ph) * 2;
    p.beinR.r = 8 * f + Math.sin(t * 3 + ph + 1) * 2;
  }
  if (state === 'walk') {
    const s = Math.sin(t * 9 + ph);
    if (!F.fly) {
      p.beinL.r = s * 16;
      p.beinR.r = -s * 16;
      p.root.y = -Math.abs(Math.cos(t * 9 + ph)) * H * 0.028;
    }
    p.oben.r += (3 + Math.sin(t * 9 + ph) * 1.4) * f;
    p.oben.sy = 1 + Math.cos(t * 18 + ph) * 0.012;
  } else if (state === 'attack') {
    const k = a < 0.35 ? Math.exp(-a * 14) : 0;
    p.root.x = -H * 0.05 * k * f;
    p.oben.r += -4.5 * k * f;
    p.oben.sy -= 0.03 * k;
    p.beinL.r += 5 * k * f;
    p.beinR.r -= 4 * k * f;
  } else if (state === 'throw') {
    const rel = 0.3;
    p.oben.r += (a < rel ? -7 * ease(a / rel) : 9 * (1 - ease((a - rel) / 0.4)) * (a < rel + 0.4 ? 1 : 0)) * f;
    if (a >= rel && a < rel + 0.4) p.root.x = H * 0.02 * (1 - ease((a - rel) / 0.4)) * f;
  } else if (state === 'hurt') {
    const k = Math.max(0, 1 - a / 0.25);
    p.root.x = -H * 0.07 * k * f;
    p.oben.r += -10 * k * f;
    p.oben.sy -= 0.04 * k;
    p.beinL.r += 6 * k * f;
  } else if (state === 'death') {
    const k = ease(a / 0.5);
    p.root.r = -80 * k * f;
    p.root.x = -H * 0.12 * k * f;
    p.oben.r += -8 * k * f;
    p.beinL.r = 8 * k * f;
    p.beinR.r = -5 * k * f;
  }
  return p;
}

// ---------- Zeichnen ----------
const whiteCache = new WeakMap();
function whiteOf(img) {
  let w = whiteCache.get(img);
  if (!w) {
    w = document.createElement('canvas');
    w.width = img.width;
    w.height = img.height;
    const c = w.getContext('2d');
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w.width, w.height);
    whiteCache.set(img, w);
  }
  return w;
}

/** Matrizen der Stücke (Bildpunkte -> Figurraum, Ursprung Fußpunkt). */
export function pieceMatrices(F, pose) {
  const r = pose.root;
  const root = new DOMMatrix().translate(r.x, r.y).rotate(r.r);
  const img = (m) => m.translate(-F.ax, -F.ay); // Bild liegt mit dem Fußpunkt im Ursprung
  const o = pose.oben;
  let oben = root.translate(o.x, o.y + F.hip).rotate(o.r).scale(1, o.sy ?? 1).translate(0, -F.hip);
  if (o.aim) { const c = F.center; oben = oben.translate(c[1], c[2]).rotate(o.aim).translate(-c[1], -c[2]); }
  const mats = { oben: img(oben) };
  for (const n of ['beinL', 'beinR']) {
    const pv = F.legs[n];
    if (!pv) continue;
    mats[n] = img(root.translate(pv[0], pv[1]).rotate(pose[n].r).translate(-pv[0], -pv[1]));
  }
  return mats;
}

/** Kennpunkt (Mündung, Hand, Kopf, Mitte) in Szenenkoordinaten. */
export function pointFig(F, pose, pt, x, y, scale) {
  const [name, px, py] = pt;
  const m = pieceMatrices(F, pose)[name];
  if (!m) return { x, y };
  const q = new DOMMatrix().translate(x, y).scale(scale, scale).multiply(m).transformPoint(new DOMPoint(px + F.ax, py + F.ay));
  return { x: q.x, y: q.y };
}

/** Figur zeichnen. x, y = Fußpunkt in Szenenkoordinaten, scale = Szenenpixel je Bildpunkt. */
export function drawFig(ctx, F, imgs, pose, x, y, scale, { white = false, alpha = 1 } = {}) {
  const mats = pieceMatrices(F, pose);
  const base = ctx.getTransform().translate(x, y).scale(scale, scale);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  for (const n of ['beinL', 'beinR', 'oben']) {
    const img = imgs[n];
    if (!img || !mats[n]) continue;
    ctx.setTransform(base.multiply(mats[n]));
    ctx.drawImage(white ? whiteOf(img) : img, 0, 0);
  }
  ctx.restore();
}
