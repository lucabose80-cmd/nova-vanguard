// Detailstufe 2: automatische Licht- und Schattenkanten sowie farbige Umrisse.
// Licht kommt von links oben.

const cache = new Map();

function parse(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

/** amt > 0 aufhellen (Richtung warmes Licht), amt < 0 abdunkeln (Richtung kühles Violett). */
export function tint(hex, amt) {
  const key = hex + amt;
  if (cache.has(key)) return cache.get(key);
  const c = parse(hex);
  const target = amt > 0 ? [255, 244, 214] : [26, 16, 40];
  const a = Math.abs(amt);
  const out = toHex(c.map((v, i) => v + (target[i] - v) * a));
  cache.set(key, out);
  return out;
}

/** Schattiert eine Ebene anhand ihrer eigenen Kanten (Volumen-Effekt). */
export function shadeLayer(bm, strength = 1) {
  const src = bm.px.slice();
  const at = (x, y) => (x < 0 || y < 0 || x >= bm.w || y >= bm.h ? null : src[y * bm.w + x]);
  for (let y = 0; y < bm.h; y++) {
    for (let x = 0; x < bm.w; x++) {
      const c = at(x, y);
      if (!c) continue;
      let amt = 0;
      if (!at(x, y - 1)) amt += 0.22;
      if (!at(x - 1, y)) amt += 0.1;
      if (!at(x, y + 1)) amt -= 0.22;
      if (!at(x + 1, y)) amt -= 0.12;
      if (amt !== 0) bm.px[y * bm.w + x] = tint(c, amt * strength);
    }
  }
}

/** Farbige Umrisse: dunkle Version der Nachbarfarbe statt reinem Schwarz. */
export function selOutline(bm, base = '#1a1028') {
  const src = bm.px.slice();
  const at = (x, y) => (x < 0 || y < 0 || x >= bm.w || y >= bm.h ? null : src[y * bm.w + x]);
  for (let y = 0; y < bm.h; y++) {
    for (let x = 0; x < bm.w; x++) {
      if (at(x, y)) continue;
      const n = at(x, y - 1) || at(x - 1, y) || at(x + 1, y) || at(x, y + 1);
      if (!n) continue;
      // unten und rechts dunkler (Schattenseite)
      const shadowSide = at(x, y - 1) || at(x - 1, y);
      bm.px[y * bm.w + x] = shadowSide ? tint(n, -0.78) : tint(n, -0.62);
    }
  }
  // fast schwarze Grundlinie bleibt gut lesbar
  void base;
}
