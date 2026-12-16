// Grafik-Pilot (Entwickler-Vergleichsseite, /pilot.html): Rostwüste, Absturzstelle, Kriegsherr Varok.
// Drei Darstellungen derselben Szene im direkten Vergleich:
//   alt = heutiges Pixel-Rig (src/pixel/rig), A = KI-Einzelteile am Teile-Rig, B = KI-Sprite-Frames.
// Effekte (Schildwall, Falle, Salven, Wucht) sind Code und in allen drei Ansichten gleich.
// Die ganze Szene ist eine Funktion der Zeit T (kein Zufallszustand): dadurch lassen sich Videos
// Bild für Bild aufnehmen (window.pilot.render(T)) und Knöpfe springen einfach an eine Stelle.
// Bilder: public/pilot/art/ (erzeugt mit tools/imagegen/pilot.mjs + pilot_build.py).
import { rigFor, getRig, frameAt } from '../pixel/rig/rig.js';
import { sceneFor, drawBiome } from '../pixel/biomes.js';
import { dockedShipImage } from '../pixel/spaceScene.js';
import { RIGS, CHAR_POS, SEQ, LOOP, pose, shipPose, shipLayout, hitStops, finishRigs } from './rigs.js';

const BASE = import.meta.env?.BASE_URL || './';
const artUrl = (n) => window.PILOT_ART?.[n] ?? `${BASE}pilot/art/${n}`;
const canvas = document.getElementById('scene');
const screenCtx = canvas.getContext('2d');
let ctx = screenCtx;
const label = document.getElementById('label');
const info = document.getElementById('info');

const INFO = {
  alt: 'Heutiger Stand: Pixel-Figuren aus dem Code-Rig. Effekte wie in A und B.',
  a: 'KI-Look: KI-Bilder in Einzelteilen (Kopf, Torso, Arme, Beine, Waffe, Schild), im Code bewegt: Atmen, Rückstoß, Ausholen, Taumeln. Jede Bewegung kostet keine neuen Bilder.',
  hand: 'Handgezeichnet: dieselben Teile, umgezeichnet als Tusche-Comic mit flachen Farben, harten Schatten und weniger Kleinkram. Gleiche Teile-Animation.',
  pixel: 'Pixel-Art: dieselben Teile als hochwertige Pixel-Art (feste Palette, echtes Raster, keine weichen Kanten). Die ganze Szene läuft auf dem Pixelraster, auch Drehungen und Effekte. Gleiche Teile-Animation.',
  b: 'B: KI malt 8 fertige Einzelbilder je Figur (4 Stand, 4 Angriff). Jede neue Bewegung braucht neue Bilder, kleine Abweichungen zwischen den Bildern sind möglich.',
};

// ---------- Bilder laden ----------
const imgs = {};
// Ansichten mit Teile-Rig und ihr Bildsatz (Dateipräfix)
const PARTS_VIEWS = new Set(['a', 'hand', 'pixel']);
const PRE = { hand: 'hand-', pixel: 'pixel-' };
const SET = { hand: 'hand', pixel: 'pixel' };
let meta = null;
function load(name) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res((imgs[name] = im));
    im.onerror = () => res(null);
    im.src = artUrl(name);
  });
}
async function loadAll() {
  meta = window.PILOT_RIG ?? (await (await fetch(artUrl('rig.json'))).json());
  const names = ['bg-rostwueste.webp', 'hand-bg-rostwueste.webp', 'pixel-bg-rostwueste.webp'];
  for (const [ch, parts] of Object.entries(meta)) {
    if (ch.startsWith('_')) continue;
    for (const p of Object.keys(parts)) for (const pre of ['', 'hand-', 'pixel-']) names.push(`${pre}${ch}-${p}.webp`);
    names.push(`${ch}-frames.webp`);
  }
  await Promise.all(names.map(load));
  finishRigs(meta);
}

// ---------- Hilfen ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- Ansicht und Zeit ----------
const params = new URLSearchParams(location.search);
let view = params.get('view') ?? 'a';
let speed = 1;
let T = Number(params.get('t') ?? 0);
let W = 0, H = 0, dpr = 1;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  const r = canvas.getBoundingClientRect();
  W = Math.max(200, Math.round(r.width * dpr));
  H = Math.max(150, Math.round(r.height * dpr));
  canvas.width = W;
  canvas.height = H;
}

// Geometrie der Szene: Bodenlinie, Figurengröße (am Handy hochkant durch die Breite begrenzt)
function layout() {
  const portrait = H > W;
  const ground = H * (portrait ? 0.8 : 0.86);
  const figH = Math.min(H * 0.4, W * (portrait ? 0.36 : 0.3));
  return { ground, figH, xs: (f) => W * f };
}

// ---------- Teile-Rig (A) ----------
// Matrizen je Teil: Bildpunkte des Teils -> Bildschirm.
function rigMatrices(id, p, foot, scale, flip) {
  const R = RIGS[id];
  const mats = {};
  const order = Object.keys(R.parts);
  const done = new Set();
  const build = (name) => {
    if (done.has(name)) return;
    const d = R.parts[name];
    const q = p[name] ?? {};
    let m;
    if (!d.parent) {
      m = new DOMMatrix().translate(foot.x + (q.x ?? 0) * scale * (flip ? -1 : 1), foot.y + (q.y ?? 0) * scale).scale(flip ? -scale : scale, scale).translate(0, -R.hip);
    } else {
      build(d.parent);
      m = mats[d.parent].translate(d.at[0] + (q.x ?? 0), d.at[1] + (q.y ?? 0));
    }
    m = m.rotate(q.r ?? 0);
    if (d.flipX) m = m.scale(-1, 1);
    m = m.translate(-d.pivot[0], -d.pivot[1]);
    mats[name] = m;
    done.add(name);
  };
  order.forEach(build);
  return mats;
}

function drawRigA(c, id, p, foot, scale, flip = false) {
  const R = RIGS[id];
  const mats = rigMatrices(id, p, foot, scale, flip);
  const list = Object.entries(R.parts).sort((a, b) => (p[a[0]]?.z ?? a[1].z) - (p[b[0]]?.z ?? b[1].z));
  for (const [name] of list) {
    if (p[name]?.hide) continue;
    const im = imgs[`${PRE[view] ?? ''}${id}-${name}.webp`] ?? imgs[`${id}-${name}.webp`];
    if (!im) continue;
    const m = mats[name];
    c.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    // Umgezeichnete Teile (Handzeichnung, Pixel-Art) im Maßstab der Original-Teile, damit die Gelenke passen
    const sz = meta._sets?.[SET[view]]?.[id]?.[name];
    if (sz) c.drawImage(im, 0, 0, sz.w, sz.h);
    else c.drawImage(im, 0, 0);
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  return mats;
}

// ---------- Figuren aller drei Ansichten ----------
const ALT = {
  bollwerk: () => rigFor({ classId: 'guardian', subclassId: 'shieldbearer', origin: 'terran' }),
  koloss: () => rigFor({ classId: 'guardian', subclassId: 'colossus', origin: 'terran' }),
  fallensteller: () => rigFor({ classId: 'hunter', subclassId: 'trapper', origin: 'terran' }),
  varok: () => getRig('raider'),
};

// Liefert Punkte (Bildschirm) für Effekte: Mündung, Schildkern, Wurfhand, Körpermitte, Kopf
function drawFigure(c, id, T, L, tAnim) {
  const pos = CHAR_POS[id];
  const foot = { x: L.xs(pos.x), y: L.ground };
  const boss = id === 'varok';
  const figH = L.figH * (pos.size ?? 1);
  const p = pose(id, tAnim);
  const pts = {};
  if (PARTS_VIEWS.has(view)) {
    const R = RIGS[id];
    const scale = figH / R.height;
    const mats = drawRigA(c, id, p, foot, scale);
    for (const [k, [part, x, y]] of Object.entries(R.points)) pts[k] = mats[part].transformPoint(new DOMPoint(x, y));
  } else if (view === 'b') {
    const fm = meta._frames[id];
    const im = imgs[`${id}-frames.webp`];
    const scale = figH / fm.figH;
    const fi = p.frame ?? Math.floor(tAnim * 5) % 4;
    const sh = p.shift ?? [0, 0];
    if (im) c.drawImage(im, fi * fm.w, 0, fm.w, fm.h, foot.x - (fm.w / 2) * scale + sh[0] * scale, foot.y - fm.fuss * scale + sh[1] * scale, fm.w * scale, fm.h * scale);
    for (const [k, [fx, fy]] of Object.entries(RIGS[id].pointsB)) pts[k] = { x: foot.x + fx * figH, y: foot.y - fy * figH };
  } else {
    const anims = ALT[id]();
    const name = p.alt ?? 'idle';
    const f = frameAt(anims, name, p.altT ?? tAnim, name === 'idle' ? 4 : 10, name === 'idle');
    const px = Math.max(1, Math.round(figH / (boss ? 30 : 38)));
    const s = px * (boss ? 2 : 1) * (boss ? 0.62 : 1);
    if (f) {
      c.imageSmoothingEnabled = false;
      const w = f.w * s, h = f.h * s;
      if (boss) {
        c.save();
        c.translate(Math.round(foot.x + f.ax * s), Math.round(foot.y - f.ay * s));
        c.scale(-1, 1);
        c.drawImage(f.img, 0, 0, w, h);
        c.restore();
      } else c.drawImage(f.img, Math.round(foot.x - f.ax * s), Math.round(foot.y - f.ay * s), w, h);
      c.imageSmoothingEnabled = true;
    }
    for (const [k, [fx, fy]] of Object.entries(RIGS[id].pointsB)) pts[k] = { x: foot.x + fx * figH * 0.7, y: foot.y - fy * figH * 0.55 };
  }
  return { foot, figH, pts };
}

// ---------- Hintergrund ----------
const altBg = document.createElement('canvas');
const altCtx = altBg.getContext('2d');
const altScene = sceneFor({ planet: 'p1', region: 'r1', zoneIndex: 20 });
function drawBackground(T, shake) {
  if (view === 'alt') {
    const lw = 200, lh = Math.round((200 * H) / W);
    if (altBg.width !== lw || altBg.height !== lh) { altBg.width = lw; altBg.height = lh; }
    drawBiome(altCtx, lw, lh, Math.round(lh * 0.86), T * 6, T, altScene);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(altBg, shake.x, shake.y, W, H);
    ctx.imageSmoothingEnabled = true;
    return;
  }
  const bg = imgs[`${PRE[view] ?? ''}bg-rostwueste.webp`];
  if (!bg) return;
  // „cover“, Bodenlinie des Bildes (ca. 86 %) auf die Bodenlinie der Szene
  const s = Math.max(W / bg.width, H / bg.height) * 1.04;
  const dw = bg.width * s, dh = bg.height * s;
  const drift = Math.sin(T * 0.12) * W * 0.004;
  ctx.drawImage(bg, (W - dw) / 2 + drift + shake.x, H - dh + shake.y * 0.6 + dh * 0.02, dw, dh);
}

// Wärme und Licht der Szene auf die Figuren legen (Integration statt „draufgesetzt“)
const figLayer = document.createElement('canvas');
const figCtx = figLayer.getContext('2d');
function grade(c) {
  // Pixel-Art behält ihre feste Palette, kein Verlauf darüber
  if (view === 'alt' || view === 'pixel') return;
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(255, 196, 130, 0.16)');
  g.addColorStop(0.55, 'rgba(214, 140, 80, 0.10)');
  g.addColorStop(1, 'rgba(60, 26, 18, 0.22)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // Bodennah wärmer (Staub, Rückstrahlung vom Sand)
  const g2 = c.createLinearGradient(0, H * 0.6, 0, H);
  g2.addColorStop(0, 'rgba(200, 110, 50, 0)');
  g2.addColorStop(1, 'rgba(200, 110, 50, 0.22)');
  c.fillStyle = g2;
  c.fillRect(0, 0, W, H);
  c.restore();
}

function contactShadow(x, y, w) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, w);
  g.addColorStop(0, 'rgba(40, 18, 8, 0.55)');
  g.addColorStop(1, 'rgba(40, 18, 8, 0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.22);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, w, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- Effekte ----------
function bolt(c, a, b, seed, width, color) {
  const n = 9;
  c.beginPath();
  c.moveTo(a.x, a.y);
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  for (let i = 1; i < n; i++) {
    const t = i / n, j = (hash(seed + i * 7.3) - 0.5) * len * 0.16 * Math.sin(Math.PI * t);
    c.lineTo(a.x + dx * t - (dy / len) * j, a.y + dy * t + (dx / len) * j);
  }
  c.lineTo(b.x, b.y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function glow(c, x, y, r, color, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.replace('A', a));
  g.addColorStop(1, color.replace('A', 0));
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function dome(c, T, L, crew, hits) {
  const k = ease((T - SEQ.domeUp) / 0.7) * (1 - ease((T - SEQ.domeDown) / 0.5));
  if (k <= 0) return null;
  const left = crew.fallensteller.foot.x - L.figH * 0.28, right = crew.bollwerk.foot.x + L.figH * 0.42;
  const cx = (left + right) / 2, rx = ((right - left) / 2) * (0.6 + 0.4 * k), ry = L.figH * 1.2 * k;
  const cy = L.ground + L.figH * 0.04;
  c.save();
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(cx, cy, ry * 0.2, cx, cy, Math.max(rx, ry));
  g.addColorStop(0, 'rgba(255, 60, 40, 0)');
  g.addColorStop(0.75, `rgba(255, 70, 50, ${0.10 * k})`);
  g.addColorStop(1, `rgba(255, 110, 80, ${0.28 * k})`);
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(cx, cy, rx, ry, 0, Math.PI, 0);
  c.fill();
  // Wabenlinien, die langsam wandern
  c.beginPath();
  c.ellipse(cx, cy, rx, ry, 0, Math.PI, 0);
  c.clip();
  c.strokeStyle = `rgba(255, 120, 90, ${0.12 * k})`;
  c.lineWidth = Math.max(1, L.figH * 0.004);
  const cell = L.figH * 0.11;
  for (let y = cy - ry; y < cy; y += cell * 0.87) {
    const row = Math.round((y - cy) / (cell * 0.87));
    for (let x = cx - rx - cell; x < cx + rx + cell; x += cell * 1.5) {
      const ox = x + (row % 2 ? cell * 0.75 : 0) + ((T * 6) % (cell * 1.5));
      c.beginPath();
      for (let i = 0; i <= 6; i++) { const a = (Math.PI / 3) * i; c.lineTo(ox + Math.cos(a) * cell * 0.5, y + Math.sin(a) * cell * 0.5); }
      c.stroke();
    }
  }
  // Treffer: Wellenringe auf der Kuppel
  for (const h of hits) {
    const age = T - h.t;
    if (age < 0 || age > 0.6) continue;
    const r = L.figH * (0.05 + age * 0.9);
    c.strokeStyle = `rgba(255, 200, 150, ${0.8 * (1 - age / 0.6)})`;
    c.lineWidth = L.figH * 0.012 * (1 - age / 0.6) + 1;
    c.beginPath();
    c.arc(h.x, h.y, r, 0, Math.PI * 2);
    c.stroke();
    glow(c, h.x, h.y, L.figH * 0.12 * (1 - age / 0.6), 'rgba(255,220,180,A)', 0.9);
  }
  c.restore();
  // Randlinie
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = `rgba(255, 90, 60, ${0.55 * k})`;
  c.lineWidth = Math.max(1.5, L.figH * 0.01);
  c.beginPath();
  c.ellipse(cx, cy, rx, ry, 0, Math.PI, 0);
  c.stroke();
  c.restore();
  return { cx, cy, rx, ry, k };
}

// Punkt auf der Kuppel, auf den eine Salve von rechts trifft
function domeHit(d, i) {
  const a = -Math.PI * (0.12 + 0.3 * hash(i * 3.1));
  return { x: d.cx + Math.cos(a) * d.rx, y: d.cy + Math.sin(a) * d.ry };
}

function text(c, s, x, y, size, color, a = 1) {
  c.save();
  c.globalAlpha = a;
  c.font = `800 ${Math.round(size)}px system-ui, sans-serif`;
  c.textAlign = 'center';
  c.lineWidth = size * 0.16;
  c.strokeStyle = 'rgba(20, 8, 4, 0.9)';
  c.strokeText(s, x, y);
  c.fillStyle = color;
  c.fillText(s, x, y);
  c.restore();
}

// ---------- Schiff ----------
const altShip = (() => { try { return dockedShipImage('frigate', { pal: 'player' }); } catch { return null; } })();
function drawShip(T, L) {
  const sp = shipLayout(T, W, H, L);
  if (!sp) return;
  const sw = Math.min(W * 0.4, H * 0.75);
  if (PARTS_VIEWS.has(view)) {
    const scale = sw / 976;
    const p = shipPose(T);
    const mats = rigMatrices('schiff', p, { x: sp.x, y: sp.y }, scale, false);
    // Schub aus den Gondeln
    const flames = [];
    for (const g of ['gondelHinten', 'gondelVorn']) {
      const [ex, ey] = RIGS.schiff.points[g];
      const [mx, my] = RIGS.schiff.parts[g].pivot;
      const a = mats[g].transformPoint(new DOMPoint(ex, ey)), b = mats[g].transformPoint(new DOMPoint(mx, my));
      flames.push({ a, dir: Math.atan2(a.y - b.y, a.x - b.x) });
    }
    const order = Object.entries(RIGS.schiff.parts).sort((x, y) => x[1].z - y[1].z);
    for (const [name] of order) {
      const m = mats[name];
      ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      const im = imgs[`${PRE[view] ?? ''}schiff-${name}.webp`] ?? imgs[`schiff-${name}.webp`];
      const sz = meta._sets?.[SET[view]]?.schiff?.[name];
      const ox = name === 'tuer' ? (p.tuer?.slide ?? 0) : 0;
      if (sz) ctx.drawImage(im, ox, 0, sz.w, sz.h);
      else ctx.drawImage(im, ox, 0);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    flameFx(flames, sw, T, sp.thrust);
  } else if (view === 'b') {
    const fm = meta._frames.schiff;
    const im = imgs['schiff-frames.webp'];
    const scale = sw / (fm.w * 0.95);
    const fi = sp.landing ? 4 + Math.min(3, Math.floor(sp.landK * 4)) : Math.floor(T * 8) % 4;
    if (im) ctx.drawImage(im, fi * fm.w, 0, fm.w, fm.h, sp.x - (fm.w / 2) * scale, sp.y - fm.h * 0.62 * scale, fm.w * scale, fm.h * scale);
  } else if (altShip) {
    const s = Math.max(2, Math.round(sw / altShip.w / 1.4));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(altShip.img, Math.round(sp.x - (altShip.w * s) / 2), Math.round(sp.y - (altShip.h * s) / 2), altShip.w * s, altShip.h * s);
    ctx.imageSmoothingEnabled = true;
  }
  // Staub unter dem landenden Schiff (alle Ansichten)
  if (sp.dust > 0) {
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const a = ((T * 0.9 + hash(i)) % 1), x = sp.x + (hash(i + 4) - 0.5) * sw * (0.4 + a * 1.2), y = L.ground - a * L.figH * 0.3;
      ctx.globalAlpha = sp.dust * (1 - a) * 0.5;
      ctx.fillStyle = '#c99a6a';
      ctx.beginPath();
      ctx.arc(x, y, L.figH * (0.05 + a * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function flameFx(flames, sw, T, thrust) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, f] of flames.entries()) {
    const len = sw * (0.06 + 0.1 * thrust) * (0.85 + 0.15 * Math.sin(T * 40 + i));
    const ex = f.a.x + Math.cos(f.dir) * len, ey = f.a.y + Math.sin(f.dir) * len;
    const g = ctx.createLinearGradient(f.a.x, f.a.y, ex, ey);
    g.addColorStop(0, 'rgba(255, 230, 200, 0.95)');
    g.addColorStop(0.3, 'rgba(255, 70, 40, 0.8)');
    g.addColorStop(1, 'rgba(255, 30, 10, 0)');
    ctx.strokeStyle = g;
    ctx.lineCap = 'round';
    ctx.lineWidth = sw * 0.045;
    ctx.beginPath();
    ctx.moveTo(f.a.x, f.a.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    glow(ctx, f.a.x, f.a.y, sw * 0.07, 'rgba(255,60,40,A)', 0.6);
  }
  ctx.restore();
}

// ---------- Ein Bild der Szene ----------
// Pixel-Art: die ganze Szene auf einem kleinen Raster zeichnen (Figur ca. 160 Pixel hoch) und hart vergrößern,
// so bleiben auch gedrehte Teile und Effekte auf demselben Pixelraster.
const lowCanvas = document.createElement('canvas');
function renderView(Traw) {
  if (view !== 'pixel') { render(Traw); return; }
  const sW = W, sH = H;
  const k = Math.min(1, 160 / layout().figH);
  const lw = Math.max(120, Math.round(sW * k)), lh = Math.max(90, Math.round(sH * k));
  if (lowCanvas.width !== lw || lowCanvas.height !== lh) { lowCanvas.width = lw; lowCanvas.height = lh; }
  const lc = lowCanvas.getContext('2d');
  lc.imageSmoothingEnabled = false;
  figCtx.imageSmoothingEnabled = false;
  ctx = lc; W = lw; H = lh;
  try { render(Traw); } finally { ctx = screenCtx; W = sW; H = sH; figCtx.imageSmoothingEnabled = true; }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(lowCanvas, 0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
}

function render(Traw) {
  const T = ((Traw % LOOP) + LOOP) % LOOP;
  const L = layout();
  // Hit-Stop: Figuren frieren nach schweren Treffern kurz ein, Effekte laufen weiter
  const tAnim = hitStops(T);
  // Wackeln nach schweren Treffern
  let sk = 0;
  for (const [t0, power] of SEQ.shakes) { const a = T - t0; if (a >= 0 && a < 0.35) sk += power * (1 - a / 0.35); }
  const shake = { x: Math.sin(T * 91) * sk * L.figH * 0.03, y: Math.cos(T * 77) * sk * L.figH * 0.02 };

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  drawBackground(T, shake);
  drawShip(T, L);

  // Figuren: erst Schatten, dann alle Figuren in eine Ebene, Licht drüberlegen, einsetzen
  if (figLayer.width !== W || figLayer.height !== H) { figLayer.width = W; figLayer.height = H; }
  figCtx.setTransform(1, 0, 0, 1, 0, 0);
  figCtx.imageSmoothingEnabled = view !== 'pixel';
  figCtx.clearRect(0, 0, W, H);
  figCtx.save();
  figCtx.translate(shake.x, shake.y);
  const crew = {};
  for (const id of ['fallensteller', 'koloss', 'bollwerk', 'varok']) {
    const pos = CHAR_POS[id];
    contactShadow(L.xs(pos.x) + shake.x, L.ground + shake.y, L.figH * (pos.size ?? 1) * 0.34);
    crew[id] = drawFigure(figCtx, id, T, L, id === 'varok' ? tAnim.varok : tAnim.crew);
  }
  figCtx.restore();
  grade(figCtx);
  // Treffer-Aufblitzen Varok
  const flash = SEQ.varokHits.reduce((m, t0) => Math.max(m, 1 - clamp((T - t0) / 0.12) - (T < t0 ? 1 : 0)), 0);
  ctx.drawImage(figLayer, 0, 0);
  if (flash > 0) {
    const v = crew.varok;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, v.pts.center.x, v.pts.center.y, v.figH * 0.6, 'rgba(255,255,255,A)', 0.55 * flash);
    ctx.restore();
  }

  effects(T, L, crew);
  ambient(T, L);
  label.textContent = { alt: 'Alt · Pixel-Rig', a: 'KI-Look · Teile am Rig', hand: 'Handgezeichnet · Teile am Rig', pixel: 'Pixel-Art · Teile am Rig', b: 'B · KI-Einzelbilder' }[view] + `  ·  ${T.toFixed(1)} s`;
}

function effects(T, L, crew) {
  const c = ctx;
  const b = crew.bollwerk.pts, k = crew.koloss.pts, f = crew.fallensteller.pts, v = crew.varok.pts;
  // Salven von Varok auf die Kuppel
  const hits = [];
  for (const [s0, s1] of SEQ.bursts) for (let i = 0; s0 + i * 0.09 < s1; i++) hits.push({ t: s0 + i * 0.09 + 0.08, i: i + s0 * 10 });
  // Schildwall: Energiebögen von Kern zu Kern, dann Kuppel
  c.save();
  c.globalCompositeOperation = 'lighter';
  const arcK = clamp((T - SEQ.arcs) / 0.25) * (1 - clamp((T - SEQ.domeUp - 0.6) / 0.4));
  if (arcK > 0) {
    for (let j = 0; j < 3; j++) {
      bolt(c, b.core, k.core, Math.floor(T * 24) + j * 13, L.figH * 0.012, `rgba(255, 90, 60, ${0.8 * arcK})`);
      bolt(c, b.core, k.core, Math.floor(T * 24) + j * 29, L.figH * 0.004, `rgba(255, 230, 210, ${arcK})`);
    }
    glow(c, b.core.x, b.core.y, L.figH * 0.18, 'rgba(255,80,50,A)', 0.8 * arcK);
    glow(c, k.core.x, k.core.y, L.figH * 0.18, 'rgba(255,80,50,A)', 0.8 * arcK);
  }
  // Schildkerne glühen, solange die Kuppel steht
  const dk = ease((T - SEQ.domeUp) / 0.7) * (1 - ease((T - SEQ.domeDown) / 0.5));
  if (dk > 0) for (const p of [b.core, k.core]) glow(c, p.x, p.y, L.figH * (0.08 + 0.02 * Math.sin(T * 9)), 'rgba(255,90,60,A)', 0.7 * dk);
  c.restore();
  // Einschläge der Schilde in den Boden
  for (const [t0, who] of SEQ.plants) {
    const a = T - t0;
    if (a < 0 || a > 0.6) continue;
    const p = crew[who].foot, x = p.x + crew[who].figH * 0.2;
    dustRing(x, L.ground, crew[who].figH, a / 0.6, 11 + t0);
  }
  const d = dome(c, T, L, crew, hits.map((h) => ({ t: h.t, ...(dk > 0 ? domeHitSafe(h.i) : { x: -1e4, y: 0 }) })));
  function domeHitSafe(i) { const dd = { cx: (crew.fallensteller.foot.x - L.figH * 0.28 + crew.bollwerk.foot.x + L.figH * 0.42) / 2, cy: L.ground + L.figH * 0.04 }; dd.rx = (crew.bollwerk.foot.x + L.figH * 0.42 - (crew.fallensteller.foot.x - L.figH * 0.28)) / 2; dd.ry = L.figH * 1.2; return domeHit(dd, i); }

  // Leuchtspuren und Mündungsfeuer von Varok
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const h of hits) {
    const t0 = h.t - 0.08, a = T - t0;
    if (a < -0.001 || a > 0.12) continue;
    const to = d ? domeHit(d, h.i) : { x: crew.bollwerk.foot.x, y: L.ground - L.figH * 0.6 };
    const k2 = clamp(a / 0.08);
    const hx = lerp(v.muzzle.x, to.x, k2), hy = lerp(v.muzzle.y, to.y, k2);
    const tx = lerp(v.muzzle.x, to.x, Math.max(0, k2 - 0.35)), ty = lerp(v.muzzle.y, to.y, Math.max(0, k2 - 0.35));
    c.strokeStyle = 'rgba(255, 210, 120, 0.95)';
    c.lineWidth = L.figH * 0.008 + 1;
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx, hy); c.stroke();
    if (a < 0.05) glow(c, v.muzzle.x, v.muzzle.y, L.figH * 0.11, 'rgba(255,200,90,A)', 1);
  }
  c.restore();
  // Hülsen
  for (const h of hits) {
    const a = T - (h.t - 0.08);
    if (a < 0 || a > 0.7) continue;
    const x = v.muzzle.x + L.figH * (0.25 + a * 0.5 + hash(h.i) * 0.1), y = v.muzzle.y - L.figH * (0.3 * a - 1.6 * a * a) ;
    c.fillStyle = '#e0b050';
    c.fillRect(x, Math.min(y, L.ground - 2), L.figH * 0.012 + 1, L.figH * 0.006 + 1);
  }

  // Kanonenschuss des Koloss
  {
    const a = T - SEQ.cannon;
    if (a >= 0 && a < 0.06) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, k.muzzle.x, k.muzzle.y, L.figH * 0.22, 'rgba(255,200,120,A)', 1); c.restore(); }
    if (a >= 0 && a < SEQ.cannonFly) {
      const t = a / SEQ.cannonFly;
      const x = lerp(k.muzzle.x, v.center.x, t), y = lerp(k.muzzle.y, v.center.y, t) - Math.sin(Math.PI * t) * L.figH * 0.08;
      c.save(); c.globalCompositeOperation = 'lighter';
      glow(c, x, y, L.figH * 0.06, 'rgba(255,120,60,A)', 1);
      c.strokeStyle = 'rgba(255,160,90,0.7)'; c.lineWidth = L.figH * 0.02;
      c.beginPath(); c.moveTo(lerp(k.muzzle.x, v.center.x, Math.max(0, t - 0.2)), lerp(k.muzzle.y, v.center.y, Math.max(0, t - 0.2))); c.lineTo(x, y); c.stroke();
      c.restore();
    }
    explosion(T - SEQ.cannon - SEQ.cannonFly, v.center, L.figH, 1.2, 5);
    dmgNumber(T - SEQ.cannon - SEQ.cannonFly, '-1.284', v.head, L.figH, '#ffcf5c', 1.25);
  }
  // Pistolenschüsse
  for (const [i, t0] of SEQ.pistol.entries()) {
    const a = T - t0;
    if (a >= 0 && a < 0.05) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, b.muzzle.x, b.muzzle.y, L.figH * 0.08, 'rgba(255,190,120,A)', 1); c.restore(); }
    if (a >= 0 && a < 0.1) {
      const t = a / 0.1;
      c.save(); c.globalCompositeOperation = 'lighter';
      c.strokeStyle = 'rgba(255,90,70,0.9)'; c.lineWidth = L.figH * 0.008 + 1;
      c.beginPath(); c.moveTo(lerp(b.muzzle.x, v.center.x, Math.max(0, t - 0.3)), lerp(b.muzzle.y, v.center.y - L.figH * 0.1 * i, Math.max(0, t - 0.3)));
      c.lineTo(lerp(b.muzzle.x, v.center.x, t), lerp(b.muzzle.y, v.center.y - L.figH * 0.1 * i, t)); c.stroke(); c.restore();
    }
    sparks(T - t0 - 0.1, { x: v.center.x, y: v.center.y - L.figH * 0.1 * i }, L.figH, 20 + i);
    dmgNumber(T - t0 - 0.1, ['-212', '-198', '-240'][i], { x: v.head.x + (i - 1) * L.figH * 0.12, y: v.head.y }, L.figH, '#ffffff', 0.8);
  }
  // Falle: im Bogen geworfen, klappt auf, schnappt beim Ladeangriff zu
  trapFx(T, L, crew);
  // Ladeangriff von Varok mit Ladebalken, der zerbricht
  chargeFx(T, L, crew);
}

function explosion(a, p, figH, size, seed) {
  if (a < 0 || a > 0.8) return;
  const c = ctx;
  c.save();
  c.globalCompositeOperation = 'lighter';
  glow(c, p.x, p.y, figH * 0.35 * size * (0.4 + a), 'rgba(255,170,80,A)', 1 - a / 0.8);
  glow(c, p.x, p.y, figH * 0.15 * size, 'rgba(255,255,230,A)', Math.max(0, 1 - a / 0.15));
  c.restore();
  for (let i = 0; i < 16; i++) {
    const ang = hash(seed + i) * Math.PI * 2, sp = figH * (0.4 + hash(seed + i * 2) * 0.8);
    const x = p.x + Math.cos(ang) * sp * a, y = p.y + Math.sin(ang) * sp * a + 2.2 * figH * a * a;
    c.fillStyle = i % 3 ? '#ffb04a' : '#3a2a22';
    c.globalAlpha = 1 - a / 0.8;
    c.fillRect(x, y, figH * 0.018, figH * 0.018);
  }
  c.globalAlpha = 1;
  // Rauchwolke
  for (let i = 0; i < 6; i++) {
    c.globalAlpha = 0.35 * (1 - a / 0.8);
    c.fillStyle = '#4a3a30';
    c.beginPath();
    c.arc(p.x + (hash(seed + i * 5) - 0.5) * figH * 0.3, p.y - a * figH * 0.3 - hash(i) * figH * 0.1, figH * (0.08 + a * 0.15), 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

function sparks(a, p, figH, seed) {
  if (a < 0 || a > 0.3) return;
  const c = ctx;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = `rgba(255, 220, 150, ${1 - a / 0.3})`;
  c.lineWidth = figH * 0.006 + 1;
  for (let i = 0; i < 8; i++) {
    const ang = Math.PI * (0.6 + hash(seed + i) * 0.8) + Math.PI, r0 = figH * 0.3 * a, r1 = r0 + figH * 0.06;
    c.beginPath();
    c.moveTo(p.x + Math.cos(ang) * r0, p.y + Math.sin(ang) * r0);
    c.lineTo(p.x + Math.cos(ang) * r1, p.y + Math.sin(ang) * r1);
    c.stroke();
  }
  c.restore();
}

function dmgNumber(a, s, p, figH, color, size) {
  if (a < 0 || a > 1.0) return;
  const pop = a < 0.12 ? 0.6 + (a / 0.12) * 0.8 : 1.4 - Math.min(0.4, (a - 0.12) * 2);
  text(ctx, s, p.x, p.y - figH * (0.1 + a * 0.35), figH * 0.12 * size * pop, color, 1 - clamp((a - 0.7) / 0.3));
}

function dustRing(x, y, figH, a, seed) {
  const c = ctx;
  for (let i = 0; i < 10; i++) {
    const dir = (i / 9 - 0.5) * 2;
    c.globalAlpha = 0.5 * (1 - a);
    c.fillStyle = '#c8955f';
    c.beginPath();
    c.arc(x + dir * figH * 0.5 * a, y - figH * 0.05 * Math.sin(a * Math.PI) - hash(seed + i) * figH * 0.08 * a, figH * (0.03 + 0.06 * a), 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

function trapFx(T, L, crew) {
  const c = ctx;
  const f = crew.fallensteller.pts, v = crew.varok;
  const land = { x: v.foot.x - v.figH * 0.62, y: L.ground };
  const im = imgs['fallensteller-falle.webp'];
  const size = L.figH * 0.22;
  const a = T - SEQ.trapRelease;
  if (a < 0 || T > SEQ.trapGone) return;
  if (a < SEQ.trapFly) {
    const t = a / SEQ.trapFly;
    const x = lerp(f.hand.x, land.x, t), y = lerp(f.hand.y, land.y - size * 0.2, t) - Math.sin(Math.PI * t) * L.figH * 0.7;
    if (view === 'alt') { c.fillStyle = '#8a8466'; c.fillRect(x - size * 0.2, y - size * 0.2, size * 0.4, size * 0.4); return; }
    c.save(); c.translate(x, y); c.rotate(t * Math.PI * 5); if (im) c.drawImage(im, -size / 2, -size * 0.7, size, size * 1.4); c.restore();
    return;
  }
  // liegt am Boden, blinkt; schnappt zu, wenn Varok lädt
  const snapA = T - SEQ.trapSnap;
  const open = clamp((a - SEQ.trapFly) / 0.2);
  c.save();
  c.translate(land.x, land.y);
  const sy = snapA > 0 ? 0.45 + Math.min(0.5, snapA * 4) : 0.4 * open + 0.05;
  c.scale(1, sy);
  if (view !== 'alt' && im) c.drawImage(im, -size * 0.6, -size * 1.1, size * 1.2, size * 1.4);
  else { c.fillStyle = '#8a8466'; c.fillRect(-size * 0.5, -size * 0.6, size, size * 0.6); }
  c.restore();
  if (Math.sin(T * 12) > 0 && snapA < 0) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, land.x + size * 0.3, land.y - size * 0.12, size * 0.25, 'rgba(255,40,30,A)', 0.9); c.restore(); }
  if (a - SEQ.trapFly < 0.3) dustRing(land.x, land.y, L.figH * 0.6, (a - SEQ.trapFly) / 0.3, 3);
  if (snapA >= 0 && snapA < 0.35) {
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(c, land.x, land.y - size * 0.3, L.figH * 0.3 * (1 - snapA), 'rgba(255,240,200,A)', 1 - snapA / 0.35);
    c.restore();
    sparks(snapA, { x: land.x, y: land.y - size * 0.3 }, L.figH * 1.5, 77);
  }
}

function chargeFx(T, L, crew) {
  const c = ctx;
  const v = crew.varok;
  const a = T - SEQ.charge0;
  if (a < 0 || T > SEQ.snapEnd) return;
  const interrupted = T >= SEQ.trapSnap;
  const k = interrupted ? (SEQ.trapSnap - SEQ.charge0) / (SEQ.chargeLen) : a / SEQ.chargeLen;
  const bw = v.figH * 0.9, bh = Math.max(6, v.figH * 0.05), x = v.foot.x - bw / 2, y = v.foot.y - v.figH * 1.22;
  if (!interrupted) {
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(c, v.pts.center.x, v.pts.center.y, v.figH * (0.55 + 0.08 * Math.sin(T * 20)), 'rgba(255,40,20,A)', 0.35 + 0.3 * k);
    c.restore();
    c.fillStyle = 'rgba(20,8,6,0.75)'; c.fillRect(x - 3, y - 3, bw + 6, bh + 6);
    c.fillStyle = Math.sin(T * 30) > 0 ? '#ff3b30' : '#ffb04a'; c.fillRect(x, y, bw * clamp(k), bh);
    text(c, 'Ladeangriff!', v.foot.x, y - bh * 0.8, v.figH * 0.09, '#ff6a4a');
  } else {
    const s = T - SEQ.trapSnap;
    // Balken zerbricht in Splitter
    for (let i = 0; i < 10; i++) {
      const px = x + (bw * k * i) / 10, vx = (hash(i + 1) - 0.5) * v.figH * 1.4, vy = -v.figH * (0.4 + hash(i + 9) * 0.6);
      c.globalAlpha = 1 - clamp(s / 0.9);
      c.fillStyle = i % 2 ? '#ff3b30' : '#ffd2a8';
      c.save(); c.translate(px + vx * s, y + vy * s + 2.5 * v.figH * s * s); c.rotate(s * 9 * (hash(i) - 0.5)); c.fillRect(-bw / 20, -bh / 2, bw / 10, bh); c.restore();
    }
    c.globalAlpha = 1;
    text(c, 'Unterbrochen!', v.foot.x, y - bh * 0.4 - s * v.figH * 0.15, v.figH * 0.11 * (s < 0.1 ? 0.7 + s * 4 : 1.1), '#ffe08a', 1 - clamp((s - 0.9) / 0.4));
  }
}

// Staub, der über den Boden treibt, und Hitzeflimmern über dem Sand (alle Ansichten)
function ambient(T, L) {
  const c = ctx;
  for (let i = 0; i < 26; i++) {
    const sp = 0.02 + hash(i) * 0.05;
    const x = ((hash(i + 3) + T * sp) % 1) * W * 1.1 - W * 0.05;
    const y = L.ground - hash(i + 7) * L.figH * 1.2 + Math.sin(T * (0.6 + hash(i)) + i) * L.figH * 0.03;
    c.globalAlpha = 0.25 + hash(i + 11) * 0.3;
    c.fillStyle = '#e8c49a';
    c.beginPath();
    c.arc(x, y, Math.max(1, L.figH * 0.006 * (1 + hash(i + 5) * 1.5)), 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

// ---------- Bedienung ----------
function setView(v) {
  view = v;
  for (const b of document.querySelectorAll('#views button')) b.classList.toggle('on', b.dataset.view === v);
  info.textContent = INFO[v];
}
document.getElementById('views').addEventListener('click', (e) => { const v = e.target.closest('button')?.dataset.view; if (v) setView(v); });
document.getElementById('acts').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  const act = b?.dataset.act;
  if (!act) return;
  if (act === 'slow') { speed = speed === 1 ? 0.3 : 1; b.classList.toggle('on', speed !== 1); return; }
  T = { restart: 0, schiff: 0, wall: SEQ.jumpWall, trap: SEQ.jumpTrap, burst: SEQ.jumpBurst }[act];
});

let last = performance.now();
let manual = params.has('manual');
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!manual) { T += dt * speed; renderView(T); }
  requestAnimationFrame(frame);
}

window.pilot = {
  render: (t) => { manual = true; T = t; renderView(t); },
  setView,
  resize: () => { resize(); renderView(T); },
  loop: LOOP,
};

resize();
window.addEventListener('resize', resize);
setView(view);
loadAll().then(() => {
  window.pilot.ready = true;
  requestAnimationFrame(frame);
});
