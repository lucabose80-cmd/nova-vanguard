// Einheitliche Schildsprache der neuen Grafik: Energiefeld mit Wabengitter, hellem Rand, Lichtwelle, Einschlagwellen.
// Alle Schilde (Kuppel über dem Trupp, persönliches Feld, Barriere-Blasen, Drohnenwand) nutzen dieselben Bausteine
// und dieselbe Farbfamilie, damit man sie sofort als "Schild" erkennt. Reiner Code, keine Spiellogik.
// Koordinaten: Szenenpixel. Die Kuppel wird aus den Schilden der Figuren aufgebaut (Strahlen steigen auf, Rand läuft
// von beiden Seiten zur Spitze, Gitter flammt auf) und bleibt dann mit Fäden zu den Schilden verbunden.

const TAU = Math.PI * 2;
export const SHIELD_COLOR = '#7fe8ff';
const RIM = '#dff9ff';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a)})`;
};

/** Sechsecke (flache Oberseite) über ein Rechteck; ruft fn(cx, cy) je Zelle. */
function eachHex(x0, y0, x1, y1, s, fn) {
  const w = s * 1.5, h = s * Math.sqrt(3);
  for (let col = Math.floor(x0 / w) - 1; col * w < x1 + s; col++) {
    for (let row = Math.floor(y0 / h) - 1; row * h < y1 + h; row++) fn(col * w, row * h + (col & 1 ? h / 2 : 0), s);
  }
}
function hexPath(ctx, cx, cy, s) {
  for (let i = 0; i < 6; i++) {
    const a = (TAU / 6) * i;
    const px = cx + Math.cos(a) * s, py = cy + Math.sin(a) * s;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

/**
 * Energiefeld füllen und das Gitter zeichnen. Aufruf innerhalb eines Clips; Koordinaten = Szenenpixel.
 * box = Rechteck des Feldes, t = Zeit, k = Stärke (0..1), waves = [{x, y, p}] Einschlagwellen (p = Alter 0..1).
 */
function lattice(ctx, box, t, k, waves, color) {
  const [x0, y0, x1, y1] = box;
  const s = 4.2;
  // Gitterlinien (ruhig)
  ctx.beginPath();
  eachHex(x0, y0, x1, y1, s, (cx, cy) => hexPath(ctx, cx, cy, s * 0.96));
  ctx.strokeStyle = rgba(color, 0.14 * k);
  ctx.lineWidth = 0.35;
  ctx.stroke();
  // Wandernde Lichtwelle (diagonal) und Einschlagwellen: Zellen leuchten kurz auf
  const hot = [];
  eachHex(x0, y0, x1, y1, s, (cx, cy) => {
    let a = Math.max(0, 1 - Math.abs((((cx + cy * 0.6 - t * 26) % 90) + 90) % 90 - 8) / 9) * 0.5;
    for (const w of waves) {
      const d = Math.hypot(cx - w.x, cy - w.y);
      a = Math.max(a, Math.max(0, 1 - Math.abs(d - w.p * 46) / 8) * (1 - w.p) * 1.6);
    }
    if (a > 0.04) hot.push([cx, cy, a]);
  });
  for (const [cx, cy, a] of hot) {
    ctx.beginPath();
    hexPath(ctx, cx, cy, s * 0.92);
    ctx.fillStyle = rgba(color, Math.min(0.55, a * 0.45) * k);
    ctx.fill();
    ctx.strokeStyle = rgba(RIM, Math.min(0.9, a) * k);
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
}

/**
 * Halbkuppel (oder Vollellipse, full = true) mit Aufbau-Animation.
 * s = { cx, cy (Boden bzw. Mitte), rx, ry, build (0..1), hits: [{ang, p}], flash }.
 */
export function drawShieldShape(ctx, s, t, { color = SHIELD_COLOR, k = 1, full = false } = {}) {
  const { cx, cy, rx, ry } = s;
  const build = clamp(s.build ?? 1);
  if (build <= 0.02 || rx < 2) return;
  const sweep = ease(build);
  ctx.save();
  // Feld: Rand läuft beim Aufbau von beiden Seiten zur Spitze (Halbkuppel) bzw. rundherum (Blase)
  ctx.beginPath();
  if (full) {
    ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + TAU * sweep);
    if (sweep < 1) ctx.lineTo(cx, cy);
  } else {
    const half = (Math.PI / 2) * sweep;
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI + half);
    ctx.lineTo(cx, cy);
    ctx.ellipse(cx, cy, rx, ry, 0, TAU - half, TAU);
    ctx.lineTo(cx, cy);
    ctx.closePath();
  }
  ctx.save();
  ctx.clip();
  // Füllung: innen fast klar, zum Rand dichter
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.7, rgba(color, 0.07 * k));
  g.addColorStop(1, rgba(color, (0.26 + (s.flash ?? 0) * 0.35) * k));
  ctx.fillStyle = g;
  ctx.fillRect(-rx - 2, -rx - 2, rx * 2 + 4, rx * 2 + 4);
  ctx.restore();
  lattice(ctx, [cx - rx, cy - ry, cx + rx, cy + (full ? ry : 2)], t, k * (0.55 + 0.45 * sweep), (s.hits ?? []).map((h) => ({ x: cx + Math.cos(h.ang) * rx, y: cy + Math.sin(h.ang) * ry, p: h.p })), color);
  ctx.restore();
  // Rand: hell, mit Lichtfleck, der entlang läuft
  const rim = (w, a, col) => {
    ctx.beginPath();
    if (full) ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + TAU * sweep);
    else {
      const half = (Math.PI / 2) * sweep;
      ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI + half);
      ctx.moveTo(cx + Math.cos(TAU - half) * rx, cy + Math.sin(TAU - half) * ry);
      ctx.ellipse(cx, cy, rx, ry, 0, TAU - half, TAU);
    }
    ctx.lineWidth = w;
    ctx.strokeStyle = rgba(col, a);
    ctx.lineCap = 'round';
    ctx.stroke();
  };
  rim(2.6, 0.16 * k, color);
  rim(0.9, (0.8 + (s.flash ?? 0)) * k, RIM);
  // Läufer auf dem Rand
  if (build >= 1) {
    const q = ((t * 0.22) % 1);
    const ang = full ? q * TAU : Math.PI + q * Math.PI;
    const lx = cx + Math.cos(ang) * rx, ly = cy + Math.sin(ang) * ry;
    const gl = ctx.createRadialGradient(lx, ly, 0, lx, ly, 4);
    gl.addColorStop(0, rgba('#ffffff', 0.9 * k));
    gl.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = gl;
    ctx.fillRect(lx - 4, ly - 4, 8, 8);
  }
  // Einschlagwellen auf dem Rand
  for (const h of s.hits ?? []) {
    const hx = cx + Math.cos(h.ang) * rx, hy = cy + Math.sin(h.ang) * ry;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 2 + h.p * 11, 3 + h.p * 15, 0, 0, TAU);
    ctx.strokeStyle = rgba('#ffffff', (1 - h.p) * 0.9);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    const gl = ctx.createRadialGradient(hx, hy, 0, hx, hy, 9);
    gl.addColorStop(0, rgba('#ffffff', (1 - h.p) * 0.8));
    gl.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = gl;
    ctx.fillRect(hx - 9, hy - 9, 18, 18);
  }
  ctx.restore();
}

/** Wabenfeld als senkrechte Wand (Drohnenschild): Rechteck mit Gitter, gleiche Sprache wie die Kuppel. */
export function drawShieldPanel(ctx, x0, y0, x1, y1, t, { color = SHIELD_COLOR, k = 1 } = {}) {
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 1.5); else ctx.rect(x0, y0, x1 - x0, y1 - y0);
  ctx.clip();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, rgba(color, 0.12 * k));
  g.addColorStop(0.6, rgba(color, 0.3 * k));
  g.addColorStop(1, rgba(color, 0.14 * k));
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  lattice(ctx, [x0, y0, x1, y1], t, k, [], color);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = rgba(RIM, 0.8 * k);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x1, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.restore();
}

/** Stärke eines persönlichen Feldes (Barriere-Blase): fill = Vorrat 0..1, hit = Treffer-Aufleuchten 0..1. */
export function drawShieldBubble(ctx, cx, cy, rx, ry, t, fill, hit = 0, build = 1) {
  drawShieldShape(ctx, { cx, cy, rx, ry, build, flash: hit, hits: [] }, t, { k: 0.45 + fill * 0.5, full: true });
}

// ---------- Zustand und Dauereffekt (von classFx.cfxAmbient aufgerufen) ----------

/** Aufbau-Zustand der Kuppel: baut sich neu auf, wenn sich die Schildträger ändern oder sie zwischendurch aus war. */
export function stepDome(c, key, dt, active) {
  const d = (c.dome ??= { key: '', age: 0, build: 0, off: 9, hits: [] });
  if (!active) {
    d.off += dt;
    if (d.off > 0.4) { d.build = 0; d.key = ''; d.hits = []; }
    return d;
  }
  d.off = 0;
  if (d.key !== key) { d.key = key; d.age = 0; d.build = 0; }
  d.age += dt;
  d.build = clamp((d.age - 0.35) / 1.0);
  d.hits = d.hits.map((h) => ({ ...h, p: h.p + dt / 0.55 })).filter((h) => h.p < 1);
  return d;
}

/** Einschlag auf der Kuppel (Gegnertreffer): Richtung zum Gegner. */
export function domeHit(c, fromX, fromY, cx, cy) {
  const d = c.dome;
  if (!d || d.build < 1) return;
  let ang = Math.atan2(fromY - cy, fromX - cx);
  ang = clamp(ang, -Math.PI + 0.1, -0.1); // nur obere Hälfte
  d.hits.push({ ang, p: 0 });
  d.flash = 0.35;
}

/**
 * Kuppel über dem Trupp oder persönliches Feld um einen einzelnen Schildträger.
 * carriers: [{ex, ey}] Punkte der Schilde (aus dem Bild), team: [{x, size}], opts: { groundY, color }.
 */
export function drawDome(ctx, c, d, geom, carriers, t, groundY) {
  const flash = Math.max(0, (d.flash = (d.flash ?? 0) - 0.016));
  const s = { cx: geom.cx, cy: groundY, rx: geom.rx, ry: geom.ry, build: d.build, hits: d.hits, flash };
  // Aufbau: von jedem Schild steigt ein Strahl zur Kuppel auf (läuft in den ersten Sekunden), danach ein dünner Faden
  const buildA = d.age < 0.35 ? d.age / 0.35 : 1;
  for (const e of carriers) {
    const tx = clamp(e.ex, geom.cx - geom.rx * 0.85, geom.cx + geom.rx * 0.85);
    const ty = groundY - geom.ry * Math.sqrt(Math.max(0.04, 1 - ((tx - geom.cx) / geom.rx) ** 2));
    const prog = d.build >= 1 ? 1 : ease(d.age / 0.5);
    const px = e.ex + (tx - e.ex) * prog, py = e.ey + (ty - e.ey) * prog;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(SHIELD_COLOR, d.build >= 1 ? 0.22 : 0.7);
    ctx.lineWidth = d.build >= 1 ? 0.5 : 1.3;
    ctx.beginPath(); ctx.moveTo(e.ex, e.ey); ctx.lineTo(px, py); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', d.build >= 1 ? 0.35 : 0.9);
    ctx.lineWidth = 0.4;
    ctx.stroke();
    // Impulse laufen vom Schild zur Kuppel
    const q = (t * 1.4 + e.ex * 0.07) % 1;
    const gx = e.ex + (px - e.ex) * q, gy = e.ey + (py - e.ey) * q;
    const gl = ctx.createRadialGradient(gx, gy, 0, gx, gy, 3.2);
    gl.addColorStop(0, rgba('#ffffff', 0.9 * buildA));
    gl.addColorStop(1, rgba(SHIELD_COLOR, 0));
    ctx.fillStyle = gl;
    ctx.fillRect(gx - 3.2, gy - 3.2, 6.4, 6.4);
    // Quelle am Schild leuchtet
    const gs = ctx.createRadialGradient(e.ex, e.ey, 0, e.ex, e.ey, 6);
    gs.addColorStop(0, rgba('#ffffff', 0.55 + 0.3 * Math.sin(t * 6 + e.ex)));
    gs.addColorStop(1, rgba(SHIELD_COLOR, 0));
    ctx.fillStyle = gs;
    ctx.fillRect(e.ex - 6, e.ey - 6, 12, 12);
    ctx.restore();
  }
  // Bodenring während des Aufbaus: das Feld "wird gesetzt"
  if (d.build < 1) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(geom.cx, groundY + 0.5, geom.rx * ease(d.age / 0.5), 2 + geom.rx * 0.05, 0, 0, TAU);
    ctx.strokeStyle = rgba(RIM, 0.7 * (1 - d.build));
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  }
  drawShieldShape(ctx, s, t, { k: geom.k ?? 1 });
}
