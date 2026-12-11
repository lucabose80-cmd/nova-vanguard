// Prozedurale Planetenoberflächen (wie ein Erdglobus): Textur je Planetentyp aus 3D-Rauschen auf der Kugel
// (keine Naht, keine Polverzerrung), dann Kugel-Rendering mit Licht, Schatten und Atmosphärensaum.
// Rein deterministisch (Seed), Ergebnis wird zwischengespeichert. Nutzung: Globus (Canvas), Systemkarte (Bild).

const TW = 512;
const TH = 256;
const D2R = Math.PI / 180;

// ---------- Rauschen ----------
const hash3 = (x, y, z, s) => {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const sm = (t) => t * t * (3 - 2 * t);
function vnoise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = sm(x - xi), fy = sm(y - yi), fz = sm(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz, s);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), fx), l(c(0, 1, 0), c(1, 1, 0), fx), fy),
    l(l(c(0, 0, 1), c(1, 0, 1), fx), l(c(0, 1, 1), c(1, 1, 1), fx), fy),
    fz,
  );
}
function fbm(x, y, z, s, oct = 5) {
  let a = 0.5, f = 1, sum = 0;
  for (let i = 0; i < oct; i++) {
    sum += a * vnoise(x * f, y * f, z * f, s + i * 17);
    f *= 2.03;
    a *= 0.5;
  }
  return sum / (1 - 0.5 ** oct); // 0..1
}
// Zellrauschen (Krater, Kristallfacetten): Abstand zum nächsten Punkt und dessen Zufallswert
function cell(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let d1 = 9, id = 0;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
    const cx = xi + dx, cy = yi + dy, cz = zi + dz;
    const px = cx + hash3(cx, cy, cz, s), py = cy + hash3(cx, cy, cz, s + 1), pz = cz + hash3(cx, cy, cz, s + 2);
    const d = Math.hypot(x - px, y - py, z - pz);
    if (d < d1) { d1 = d; id = hash3(cx, cy, cz, s + 3); }
  }
  return [d1, id];
}

// ---------- Farben ----------
export function parseColor(c) {
  if (Array.isArray(c)) return c;
  if (typeof c === 'string' && c[0] === '#') {
    const h = c.length === 4 ? c.slice(1).replace(/./g, (x) => x + x) : c.slice(1, 7);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const m = /hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/.exec(c ?? '');
  if (m) {
    const h = +m[1], s = +m[2] / 100, l = +m[3] / 100;
    const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
    return [f(0), f(8), f(4)];
  }
  return [120, 120, 130];
}
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ramp = (stops, t) => {
  t = clamp01(t);
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mixc(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0] || 1));
  return stops[stops.length - 1][1];
};
const seedNum = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 997; };

// ---------- Typen: Farbe an einem Punkt der Einheitskugel ----------
// p = [x,y,z] auf der Kugel, lat in Grad. col = Palette [hell, mittel, dunkel] des Typs (bereits mit Farbton des Planeten).
const SURF = {
  // Erdähnlich: Ozeane, Kontinente, Eiskappen, Wolken
  ocean(p, lat, s, col, land = false) {
    const [x, y, z] = p;
    const h = fbm(x * 2.2, y * 2.2, z * 2.2, s, 6);
    const sea = land ? 0.4 : 0.58;
    let c;
    if (h < sea) c = mixc(parseColor('#06193a'), col[1], clamp01((h / sea) ** 1.6 + 0.15));
    else {
      const e = (h - sea) / (1 - sea);
      c = ramp([[0, [214, 204, 150]], [0.12, [96, 150, 70]], [0.45, [52, 112, 54]], [0.75, [122, 104, 80]], [1, [235, 235, 238]]], e);
      if (!land) c = mixc(c, col[0], 0.18);
    }
    const ice = clamp01((Math.abs(lat) - 66 + (fbm(x * 5, y * 5, z * 5, s + 5) - 0.5) * 18) / 6);
    c = mixc(c, [240, 246, 252], ice);
    const cl = clamp01((fbm(x * 3.4 + 9, y * 5.5, z * 3.4, s + 9, 5) - 0.5) * 3.2);
    return mixc(c, [255, 255, 255], cl * 0.8);
  },
  jungle(p, lat, s, col) {
    const [x, y, z] = p;
    const h = fbm(x * 2.4, y * 2.4, z * 2.4, s, 6);
    const forest = fbm(x * 7, y * 7, z * 7, s + 3, 4);
    let c = h < 0.33 ? mixc(parseColor('#0b3a52'), [40, 130, 150], clamp01(h * 3)) : mixc(col[2], col[1], 0.4 + forest * 0.9);
    if (h >= 0.33) c = mixc(c, col[0], clamp01((forest - 0.55) * 1.5) * 0.5);
    const cl = clamp01((fbm(x * 3.6 + 4, y * 6, z * 3.6, s + 9, 5) - 0.52) * 3.4);
    return mixc(c, [255, 255, 255], cl * 0.75);
  },
  desert(p, lat, s, col) {
    const [x, y, z] = p;
    const w = fbm(x * 2, y * 2, z * 2, s, 4);
    const dune = fbm(x * 3 + w * 2, y * 14 + w, z * 3 + w * 2, s + 2, 4);
    let c = ramp([[0, col[2]], [0.35, col[1]], [0.75, col[0]], [1, mixc(col[0], [255, 245, 220], 0.4)]], dune * 1.15);
    const rock = clamp01((fbm(x * 5, y * 5, z * 5, s + 7, 4) - 0.6) * 4);
    c = mixc(c, mixc(col[2], [60, 40, 30], 0.5), rock * 0.6);
    const ice = clamp01((Math.abs(lat) - 74) / 6);
    return mixc(c, [245, 238, 225], ice * 0.7);
  },
  lava(p, lat, s, col, glow) {
    const [x, y, z] = p;
    const n = fbm(x * 3, y * 3, z * 3, s, 5);
    const ridge = 1 - Math.abs(fbm(x * 4.5 + n, y * 4.5, z * 4.5 - n, s + 4, 5) * 2 - 1);
    const crack = clamp01((ridge - 0.9) * 14);
    const crust = mixc([18, 10, 10], mixc(col[2], [70, 40, 30], 0.5), n);
    const lav = mixc(col[1], [255, 220, 120], clamp01(crack * 1.2));
    const pool = clamp01((fbm(x * 2.2, y * 2.2, z * 2.2, s + 8, 4) - 0.68) * 6);
    return mixc(crust, lav, clamp01(crack + pool));
  },
  ice(p, lat, s, col) {
    const [x, y, z] = p;
    const n = fbm(x * 2.5, y * 2.5, z * 2.5, s, 5);
    let c = mixc(col[1], col[0], clamp01(n * 1.4));
    const ridge = 1 - Math.abs(fbm(x * 6 + n, y * 6, z * 6, s + 4, 4) * 2 - 1);
    c = mixc(c, [255, 255, 255], clamp01((ridge - 0.8) * 5) * 0.8);
    const dark = clamp01((fbm(x * 3, y * 3, z * 3, s + 6, 4) - 0.62) * 4);
    return mixc(c, [70, 110, 150], dark * 0.55);
  },
  rock(p, lat, s, col) {
    const [x, y, z] = p;
    const n = fbm(x * 3, y * 3, z * 3, s, 6);
    let c = ramp([[0, col[2]], [0.45, col[1]], [1, col[0]]], n * 1.2);
    const [d, id] = cell(x * 5, y * 5, z * 5, s + 11);
    const r = 0.22 + id * 0.12;
    if (d < r) c = mixc(c, col[2], clamp01((r - d) / r) * 0.35); // Kraterboden
    if (d > r && d < r + 0.05) c = mixc(c, col[0], 0.35); // Kraterrand
    return c;
  },
  gas(p, lat, s, col, glow, bands) {
    const [x, y, z] = p;
    const t = fbm(x * 2, y * 6, z * 2, s, 5);
    const warp = (t - 0.5) * 0.35;
    const u = clamp01((y + 1) / 2 + warp * 0.35);
    const bs = bands?.length ? bands.map(parseColor) : [col[0], col[1], col[0], col[2], col[0], col[1]];
    const k = u * (bs.length - 1);
    const i = Math.min(bs.length - 2, Math.floor(k));
    let c = mixc(bs[i], bs[i + 1], sm(k - i));
    c = mixc(c, mixc(c, [255, 255, 255], 0.35), clamp01((fbm(x * 6, y * 22, z * 6, s + 2, 3) - 0.55) * 2.5) * 0.5);
    // Sturmauge
    const d = Math.hypot((x - 0.55) * 1.3, (y + 0.28) * 2.6, z - 0.7);
    if (d < 0.2) c = mixc(c, [200, 90, 60], clamp01(1 - d / 0.2) * 0.8);
    return c;
  },
  machine(p, lat, s, col) {
    const [x, y, z] = p;
    const g = 14;
    const [d, id] = cell(x * g, y * g, z * g, s + 3);
    const panel = fbm(x * 4, y * 4, z * 4, s, 4);
    let c = mixc(col[2], col[1], 0.3 + panel * 0.6);
    c = mixc(c, col[0], id > 0.72 ? 0.35 : 0);
    if (d > 0.82) c = mixc(c, [10, 12, 20], 0.65); // Fugen
    if (id > 0.9 && d < 0.18) c = [255, 214, 120]; // Stadtlichter
    return c;
  },
  crystal(p, lat, s, col) {
    const [x, y, z] = p;
    const [d, id] = cell(x * 4.5, y * 4.5, z * 4.5, s + 1);
    let c = mixc(col[2], mixc(col[1], col[0], id), 0.55 + id * 0.45);
    c = mixc(c, [255, 255, 255], clamp01((d - 0.78) * 5) * 0.8);
    return mixc(c, col[0], clamp01((fbm(x * 3, y * 3, z * 3, s + 6, 3) - 0.55) * 2) * 0.4);
  },
  core(p, lat, s, col, glow) {
    const [x, y, z] = p;
    const n = fbm(x * 2.5, y * 2.5, z * 2.5, s, 5);
    const sw = fbm(x * 3 + n * 3, y * 3, z * 3 - n * 3, s + 4, 5);
    const g = parseColor(glow ?? '#b63cff');
    return mixc(mixc(col[2], col[1], sw), g, clamp01((sw - 0.62) * 4) * 0.8);
  },
};
SURF.moon = SURF.rock;
SURF.debris = SURF.rock;

/** Welche Oberfläche zu welchem Planetentyp passt (Typ-Schlüssel aus planetData.js). */
export const surfaceKindOf = (typeKey) => (SURF[typeKey] ? typeKey : 'rock');

const texCache = new Map();
/** Equirektangulare Textur (RGB) für Typ + Palette + Seed. */
export function surfaceTexture(kind, colors, seed = 'x', extra = {}) {
  const key = `${kind}|${(colors ?? []).join()}|${seed}|${extra.glow ?? ''}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const col = (colors?.length ? colors : ['#cccccc', '#777777', '#111111']).map(parseColor);
  const fn = SURF[surfaceKindOf(kind)];
  const s = seedNum(seed);
  const data = new Uint8ClampedArray(TW * TH * 3);
  for (let j = 0; j < TH; j++) {
    const lat = 90 - ((j + 0.5) / TH) * 180;
    const cl = Math.cos(lat * D2R), sl = Math.sin(lat * D2R);
    for (let i = 0; i < TW; i++) {
      const lon = ((i + 0.5) / TW) * 360 - 180;
      const p = [cl * Math.sin(lon * D2R), sl, cl * Math.cos(lon * D2R)];
      const c = fn(p, lat, s, col, extra.glow, extra.bands);
      const o = (j * TW + i) * 3;
      data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2];
    }
  }
  const tex = { data };
  if (texCache.size > 40) texCache.delete(texCache.keys().next().value);
  texCache.set(key, tex);
  return tex;
}

/**
 * Zeichnet die beleuchtete Kugel in ein ImageData (size x size), Mittelpunkt (cx,cy), Radius R (Pixel).
 * yaw/tilt wie globeProject. Licht kommt von oben links vorn; Nachtseite bleibt lesbar (ambient).
 */
export function renderSphere(img, size, tex, { yaw = 0, tilt = 0, R, cx = size / 2, cy = size / 2, rim = [90, 190, 255], rimAmt = 0.5 }) {
  const out = img.data;
  out.fill(0);
  const t = tilt * D2R, ct = Math.cos(t), st = Math.sin(t);
  const L = [-0.55, 0.5, 0.67];
  const ll = Math.hypot(...L);
  L[0] /= ll; L[1] /= ll; L[2] /= ll;
  const x0 = Math.max(0, Math.floor(cx - R - 2)), x1 = Math.min(size - 1, Math.ceil(cx + R + 2));
  const y0 = Math.max(0, Math.floor(cy - R - 2)), y1 = Math.min(size - 1, Math.ceil(cy + R + 2));
  const td = tex.data;
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const sx = (px + 0.5 - cx) / R, sy = -(py + 0.5 - cy) / R;
      const r2 = sx * sx + sy * sy;
      if (r2 >= 1.0) continue;
      const sz = Math.sqrt(1 - r2);
      // zurück in Planetenkoordinaten
      const vy = sy * ct + sz * st;
      const vz = -sy * st + sz * ct;
      const lat = Math.asin(vy);
      let lon = Math.atan2(sx, vz) - yaw * D2R;
      lon = ((lon + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const u = (lon / (Math.PI * 2) + 0.5) * TW, v = (0.5 - lat / Math.PI) * TH;
      const ti = ((Math.floor(v) < 0 ? 0 : Math.min(TH - 1, Math.floor(v))) * TW + (Math.floor(u) % TW)) * 3;
      const lam = Math.max(0, sx * L[0] + sy * L[1] + sz * L[2]);
      const shade = 0.22 + 0.9 * lam;
      const limb = Math.pow(1 - sz, 3); // Atmosphärensaum
      const edge = Math.min(1, (1 - Math.sqrt(r2)) * R); // weicher Rand (Antialiasing)
      const o = (py * size + px) * 4;
      out[o] = Math.min(255, td[ti] * shade + rim[0] * limb * rimAmt * (0.4 + lam));
      out[o + 1] = Math.min(255, td[ti + 1] * shade + rim[1] * limb * rimAmt * (0.4 + lam));
      out[o + 2] = Math.min(255, td[ti + 2] * shade + rim[2] * limb * rimAmt * (0.4 + lam));
      out[o + 3] = 255 * edge;
    }
  }
}

const urlCache = new Map();
/** Kleines statisches Planetenbild (PNG-Data-URL) für Karten. */
export function planetImageUrl(kind, colors, seed, { size = 96, yaw = 0, tilt = 18, glow, bands } = {}) {
  const key = `${kind}|${(colors ?? []).join()}|${seed}|${size}|${yaw}`;
  const hit = urlCache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return '';
  const tex = surfaceTexture(kind, colors, seed, { glow, bands });
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  renderSphere(img, size, tex, { yaw: yaw + seedNum(seed) * 7, tilt, R: size / 2 - 1, rimAmt: kind === 'ocean' || kind === 'jungle' ? 0.55 : 0.3 });
  g.putImageData(img, 0, 0);
  const url = c.toDataURL('image/png');
  urlCache.set(key, url);
  return url;
}
