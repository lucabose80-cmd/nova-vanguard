// Kleiner Pixel-Puffer: Farben als Strings, null = transparent.
export class Bitmap {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
  }

  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.px[y * this.w + x];
  }

  set(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (!c || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y * this.w + x] = c;
  }

  /** Raster (Textzeilen) mit Palette zeichnen. (x,y) = Position des Ankers. */
  blit(grid, pal, x, y, anchor = [0, 0]) {
    const ox = Math.round(x - anchor[0]);
    const oy = Math.round(y - anchor[1]);
    grid.forEach((row, gy) => {
      for (let gx = 0; gx < row.length; gx++) {
        const ch = row[gx];
        if (ch === '.' || ch === ' ') continue;
        this.set(ox + gx, oy + gy, pal[ch]);
      }
    });
  }

  /** Dicke Pixellinie, Farbe abhängig von der Position t (0..1) entlang der Linie. */
  line(x0, y0, x1, y1, thick, colorAt) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      const c = colorAt(t);
      const r0 = -Math.floor((thick - 1) / 2);
      for (let dx = r0; dx < r0 + thick; dx++) {
        for (let dy = r0; dy < r0 + thick; dy++) this.set(Math.round(x) + dx, Math.round(y) + dy, c);
      }
    }
  }

  /** Umriss um alle sichtbaren Pixel. */
  outline(color) {
    const out = this.px.slice();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) out[y * this.w + x] = color;
      }
    }
    this.px = out;
    return this;
  }

  /** Um 90° drehen (für liegende Figuren). dir = 1 im Uhrzeigersinn, -1 dagegen. */
  rotate90(dir = -1) {
    const b = new Bitmap(this.h, this.w);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.get(x, y);
        if (!c) continue;
        if (dir === 1) b.set(this.h - 1 - y, x, c);
        else b.set(y, this.w - 1 - x, c);
      }
    }
    return b;
  }

  toCanvas() {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d');
    for (let i = 0; i < this.px.length; i++) {
      const c = this.px[i];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(i % this.w, Math.floor(i / this.w), 1, 1);
    }
    return cv;
  }

  toWhiteCanvas() {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < this.px.length; i++) if (this.px[i]) ctx.fillRect(i % this.w, Math.floor(i / this.w), 1, 1);
    return cv;
  }
}

/** Raster um seinen Griffpunkt drehen (Nearest Neighbour, pixelgenau). */
export function rotateGrid(grid, pal, angleDeg, pivot) {
  const a = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const pts = [];
  const h = grid.length;
  const w = Math.max(...grid.map((r) => r.length));
  // Zielbereich großzügig abtasten und rückwärts abbilden
  const R = Math.ceil(Math.hypot(w, h)) + 1;
  for (let ty = -R; ty <= R; ty++) {
    for (let tx = -R; tx <= R; tx++) {
      const sx = Math.round(cos * tx + sin * ty + pivot[0]);
      const sy = Math.round(-sin * tx + cos * ty + pivot[1]);
      if (sy < 0 || sy >= h || sx < 0 || sx >= grid[sy].length) continue;
      const ch = grid[sy][sx];
      if (ch === '.' || ch === ' ' || !pal[ch]) continue;
      pts.push([tx, ty, pal[ch]]);
    }
  }
  return pts;
}

export function rotatePoint(p, pivot, angleDeg) {
  const a = (angleDeg * Math.PI) / 180;
  const dx = p[0] - pivot[0];
  const dy = p[1] - pivot[1];
  return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
}
