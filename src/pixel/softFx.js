// Weiche Zeichenhilfen für Bonus-Effekte.
// Die Szene läuft in logischen Pixeln (setTransform px), die Leinwand hat aber volle
// Geräteauflösung. Pfade, Bögen und Verläufe werden deshalb glatt und kantengeglättet
// gezeichnet, während Figuren und Gelände bewusst pixelig bleiben.

const rgbCache = new Map();
export function rgb(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, v);
  }
  return v;
}

export function rgba(hex, a) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
}

/** Runder Leuchtfleck (additiv). */
export function glow(ctx, x, y, r, color, a = 1) {
  if (a <= 0.01 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.35, rgba(color, a * 0.45));
  g.addColorStop(1, rgba(color, 0));
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = op;
}

/** Elliptischer, weicher Fleck (z. B. Bodenglühen). */
export function softEllipse(ctx, x, y, rx, ry, color, a = 1, additive = true) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.5, rgba(color, a * 0.4));
  g.addColorStop(1, rgba(color, 0));
  if (additive) ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

/** Linie mit weichem Schein: breite, blasse Spur plus dünner heller Kern. */
export function glowLine(ctx, pts, color, a = 1, w = 0.8, core = '#ffffff') {
  if (a <= 0.01 || pts.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(color, a * 0.22);
  ctx.lineWidth = w * 3.5;
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(color, a * 0.9);
  ctx.lineWidth = w;
  ctx.stroke();
  if (core) {
    ctx.strokeStyle = rgba(core, a * 0.6);
    ctx.lineWidth = w * 0.4;
    ctx.stroke();
  }
  ctx.restore();
}

/** Einfache, glatte Linie. */
export function strokePath(ctx, pts, color, a = 1, w = 0.6) {
  if (a <= 0.01 || pts.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(color, a);
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.restore();
}

/** Ellipsenbogen als Linie mit Schein. */
export function glowArc(ctx, x, y, rx, ry, from, to, color, a = 1, w = 0.7) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, from, to);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(color, a * 0.25);
  ctx.lineWidth = w * 3;
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(color, a);
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.restore();
}

/** Abgerundetes Rechteck füllen. */
export function roundRect(ctx, x, y, w, h, r, fill, a = 1) {
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = fill;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.restore();
}

/** Zitternder Blitz als Punktliste. */
export function boltPts(x0, y0, x1, y1, n = 5, j = 5) {
  const pts = [[x0, y0]];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    pts.push([x0 + (x1 - x0) * t + (Math.random() - 0.5) * j, y0 + (y1 - y0) * t + (Math.random() - 0.5) * j]);
  }
  pts.push([x1, y1]);
  return pts;
}
