// Teile-Figuren im Stil „Handgezeichnet neu“ (public/art/h2/, gebaut von tools/imagegen/spiel_build.py).
// Keine Handarbeit je Figur.
// Die Ruhepose stammt aus dem ganzen KI-Bild (tools/imagegen/rig_fit.py): jedes Teil wurde dort gesucht, Arme und
// Beine an Schulter/Hüfte und Hand/Fuß. Daraus stehen in rig.json je Figur (_rig) Elternteil, Drehpunkt (Mitte der
// Gelenkkugel), Befestigung, Ruhe-Drehung r0 und Reihenfolge. So sitzen Kopf und Gelenke wie im ganzen Bild.
// Koordinaten: Bildpunkte des Teils. pivot = Drehpunkt im Teil, at = Befestigung im Elternteil.

const P = (parent, at, pivot, z, extra = {}) => ({ parent, at, pivot, z, ...extra });

/** Blickrichtung im Bild (1 = nach rechts) und ob die Figur schwebt. Waffenarm und Gelenke kommen aus rig.json. */
export const FIG_INFO = {
  shieldbearer: { face: 1 },
  colossus: { face: 1 },
  trapper: { face: 1 },
  vanguard: { face: 1 },
  grenadier: { face: 1 },
  fieldmedic: { face: 1 },
  dronedoc: { face: 1 },
  marksman: { face: 1 },
  scout: { face: 1, fly: true },
  jetpack: { face: 1, fly: true },
  turret: { face: 1 },
  saboteur: { face: 1 },
  varok: { face: -1 },
  scrapbot: { face: -1 },
  scrapGunner: { face: -1 },
  raiderGrunt: { face: -1 },
  raiderHeavy: { face: -1 },
};

export function buildRig(id, meta) {
  const m = meta[id];
  const fit = m?._rig;
  if (!fit) return null;
  const info = FIG_INFO[id] ?? { face: 1 };
  const parts = {};
  for (const [n, d] of Object.entries(fit.parts)) {
    parts[n] = d.parent ? P(d.parent, d.at, d.pivot, d.z, { r0: d.r0 }) : { pivot: d.pivot, z: d.z, r0: 0 };
  }
  const gun = fit.gun, off = fit.off;
  const R = { id, face: info.face, fly: !!info.fly, parts, gun, off, hip: fit.hip, height: fit.height };
  const tip = (a) => [m[a].unten[0], m[a].h * 0.9];
  R.muzzle = m.waffe ? ['waffe', info.face > 0 ? m.waffe.w * 0.97 : m.waffe.w * 0.03, m.waffe.h * 0.4] : [gun, ...tip(gun)];
  R.hand = [off, ...tip(off)];
  R.center = ['torso', m.torso.w / 2, m.torso.h * 0.45];
  R.headTop = ['kopf', m.kopf.w / 2, 0];
  return R;
}

// ---------- Posen ----------
// state: idle | walk | attack | hurt | death | throw. a = Zeit im Zustand (s), t = Gesamtzeit (s), ph = Phase je Figur.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

export function poseFor(R, state, a, t, ph = 0) {
  const br = Math.sin(t * 2.2 + ph);
  const f = R.face;
  const p = {
    torso: { y: br * 1.6, r: Math.sin(t * 1.1 + ph * 2) * 0.6 },
    kopf: { r: br * 1.0 },
    [R.gun]: { r: -br * 1.4 * f },
    [R.off]: { r: br * 1.4 * f },
    beinL: { r: 0 },
    beinR: { r: 0 },
    root: { x: 0, y: 0, r: 0 },
  };
  if (R.fly) {
    p.beinL.r = 8 * f + Math.sin(t * 3 + ph) * 3;
    p.beinR.r = 12 * f + Math.sin(t * 3 + ph + 1) * 3;
    p.root.y = -Math.abs(Math.sin(t * 2.5 + ph)) * 4;
  }
  if (p.drohne === undefined && R.parts.drohne) p.drohne = { x: Math.sin(t * 1.7 + ph) * 6, y: Math.sin(t * 3.1 + ph) * 5, r: Math.sin(t * 2 + ph) * 5 };
  if (R.parts.banner) p.banner = { r: Math.sin(t * 3.2) * 4 + Math.sin(t * 7.1) * 1.5 };
  if (state === 'walk') {
    const s = Math.sin(t * 9 + ph);
    if (!R.fly) {
      p.beinL.r = s * 20;
      p.beinR.r = -s * 20;
      p.root.y = -Math.abs(Math.cos(t * 9 + ph)) * 5;
    }
    p[R.off].r += -s * 10;
    p.torso.r += 2 * f;
  } else if (state === 'attack') {
    const k = Math.exp(-a * 16) * (a < 0.35 ? 1 : 0);
    p[R.gun].r += 12 * k * f;
    if (p.waffe) p.waffe = { r: -10 * k * f };
    p.torso.x = -8 * k * f;
    p.torso.r += -2.5 * k * f;
    p.kopf.r += -2 * k * f;
  } else if (state === 'throw') {
    const rel = 0.35;
    let arm = 0;
    if (a < rel) arm = 150 * ease(a / rel);
    else if (a < rel + 0.18) arm = 150 - 190 * ease((a - rel) / 0.18);
    else arm = -40 * (1 - ease((a - rel - 0.18) / 0.5));
    p[R.off].r += arm * f;
    p.torso.r += (a < rel ? -6 * ease(a / rel) : 6 * (1 - ease((a - rel) / 0.5))) * f;
  } else if (state === 'hurt') {
    const k = Math.max(0, 1 - a / 0.25);
    p.torso.r += -7 * k * f;
    p.torso.x = -10 * k * f;
    p.kopf.r += -6 * k * f;
    p[R.gun].r += 10 * k * f;
    p[R.off].r += 14 * k * f;
  } else if (state === 'death') {
    const k = ease(a / 0.5);
    p.root.r = -82 * k * f;
    p.root.x = -R.height * 0.18 * k * f;
    p.root.y = R.hip * 0.25 * k;
    p.kopf.r += -10 * k * f;
    p[R.gun].r += 30 * k * f;
    p[R.off].r += 40 * k * f;
    p.beinL.r = 10 * k * f;
    p.beinR.r = -6 * k * f;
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

/** Weltmatrizen aller Teile (DOMMatrix, Fußpunkt = Ursprung, Bildpunkte der Teile). */
export function partMatrices(R, pose) {
  const mats = {};
  const root = pose.root ?? {};
  const base = new DOMMatrix().translate(root.x ?? 0, root.y ?? 0).rotate(root.r ?? 0).translate(0, -R.hip);
  const get = (name) => {
    if (mats[name]) return mats[name];
    const d = R.parts[name];
    const q = pose[name] ?? {};
    let m;
    if (!d.parent) m = base.translate(q.x ?? 0, q.y ?? 0);
    else m = get(d.parent).translate(d.at[0] + (q.x ?? 0), d.at[1] + (q.y ?? 0));
    m = m.rotate((d.r0 ?? 0) + (q.r ?? 0)).translate(-d.pivot[0], -d.pivot[1]);
    mats[name] = m;
    return m;
  };
  for (const n of Object.keys(R.parts)) get(n);
  return mats;
}

/** Punkt eines Teils in Szenenkoordinaten (für Mündung, Hand, Kopf). */
export function pointOf(R, pose, pt, x, y, scale) {
  const [name, px, py] = pt;
  const m = partMatrices(R, pose)[name];
  if (!m) return { x, y };
  const q = new DOMMatrix().translate(x, y).scale(scale, scale).multiply(m).transformPoint(new DOMPoint(px, py));
  return { x: q.x, y: q.y };
}

/** Figur zeichnen. x, y = Fußpunkt in Szenenkoordinaten, scale = Szenenpixel je Bildpunkt. */
export function drawRig(ctx, R, imgs, pose, x, y, scale, { white = false, alpha = 1, hide } = {}) {
  const mats = partMatrices(R, pose);
  const base = ctx.getTransform().translate(x, y).scale(scale, scale);
  const order = Object.keys(R.parts).sort((a, b) => (pose[a]?.z ?? R.parts[a].z) - (pose[b]?.z ?? R.parts[b].z));
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  for (const n of order) {
    if (hide?.has(n) || pose[n]?.hide) continue;
    const img = imgs[n];
    if (!img) continue;
    ctx.setTransform(base.multiply(mats[n]));
    ctx.drawImage(white ? whiteOf(img) : img, 0, 0);
  }
  ctx.restore();
}
