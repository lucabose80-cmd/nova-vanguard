// Fraktionsfarbe für Schilde, Barrieren und Kuppeln: blaue Grundfarben werden auf die Farbe der Crew gedreht.
export const FACTION_HUE = { terran: 355, android: 210, helix: 140, pirate: 28, order: 48, xeno: 190, guild: 70, militia: 95, syndicate: 315, colonist: 28 };
let hue = null;

export function setTheme(origin) { hue = origin && FACTION_HUE[origin] != null ? FACTION_HUE[origin] : null; }
export function themeHue() { return hue; }

function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function hsl2rgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
const cache = new Map();
function shift(r, g, b) {
  if (hue == null) return [r, g, b];
  const [h, s, l] = rgb2hsl(r, g, b);
  if (s < 0.25 || h < 150 || h > 260) return [r, g, b]; // nur Blau/Cyan umfärben, Weiß/Feuer bleiben
  return hsl2rgb(hue, Math.max(s, 0.8), Math.min(l, 0.72));
}
/** Farbe (#rgb/#rrggbb oder rgba()) in die Fraktionsfarbe drehen. */
export function T(col) {
  if (hue == null) return col;
  const key = hue + col;
  let o = cache.get(key);
  if (o) return o;
  let m;
  if ((m = /^#([0-9a-f]{6})$/i.exec(col))) {
    const n = parseInt(m[1], 16);
    const [r, g, b] = shift(n >> 16, (n >> 8) & 255, n & 255);
    o = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  } else if ((m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(col))) {
    const [r, g, b] = shift(+m[1], +m[2], +m[3]);
    o = `rgba(${r},${g},${b},${m[4]})`;
  } else o = col;
  if (cache.size > 4000) cache.clear();
  cache.set(key, o);
  return o;
}
