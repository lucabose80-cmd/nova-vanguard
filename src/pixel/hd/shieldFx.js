// Einheitliche Schildsprache der neuen Grafik: Energiefeld mit Wabengitter, hellem Rand, Lichtwelle, Einschlagwellen.
// Alle Schilde (Kuppel über dem Trupp, persönliches Feld, Barriere-Blasen, Drohnenwand) nutzen dieselben Bausteine
// und dieselbe Farbfamilie, damit man sie sofort als "Schild" erkennt. Reiner Code, keine Spiellogik.
// Koordinaten: Szenenpixel. Die Teamkuppel samt Aufbau (Bodenring, Strahlen aus den Schilden) steckt in classFx.js
// (cfxBack/cfxAmbient); hier liegen Blase, Feld-Form und Wand für Barriere und Drohnenschild.

import { T } from './theme.js';

const TAU = Math.PI * 2;
export const SHIELD_COLOR = '#7fe8ff';
const RIM = '#dff9ff';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const rgba = (hex, a) => {
  const n = parseInt(T(hex).slice(1), 16); // Fraktionsfarbe (Blau -> Hue der Crew)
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
