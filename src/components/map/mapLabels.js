// Beschriftungen ohne Überlappung (Systemkarte): Planeten werden bei Bedarf auseinandergeschoben,
// jedes Etikett bekommt die erste freie Lage (unten, oben, rechts, links). Passt nichts, entfällt es
// (Tippen zeigt die Infos im Kartenfenster). Rein rechnerisch, ohne DOM, damit testbar.

export const NAME_CHAR = 7.6; // 10 px, Laufweite 0.14em
export const SUB_CHAR = 4.7; // 8 px

/** Schiebt überlappende Körper ({x,y,rad}) auseinander (kleine Korrektur, max. maxShift px). */
export function separate(bodies, { gap = 4, maxShift = 14, passes = 6, bounds } = {}) {
  const orig = bodies.map((b) => ({ x: b.x, y: b.y }));
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.fixed && b.fixed) continue;
        const need = a.rad + b.rad + gap;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= need) continue;
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        const push = (need - d) / (a.fixed || b.fixed ? 1 : 2);
        const ux = dx / d;
        const uy = dy / d;
        if (!a.fixed) { a.x -= ux * push; a.y -= uy * push; }
        if (!b.fixed) { b.x += ux * push; b.y += uy * push; }
      }
    }
  }
  bodies.forEach((b, i) => {
    const sx = b.x - orig[i].x;
    const sy = b.y - orig[i].y;
    const s = Math.hypot(sx, sy);
    if (s > maxShift) { b.x = orig[i].x + (sx / s) * maxShift; b.y = orig[i].y + (sy / s) * maxShift; }
    if (bounds) {
      b.x = Math.max(bounds.x0 + b.rad, Math.min(bounds.x1 - b.rad, b.x));
      b.y = Math.max(bounds.y0 + b.rad, Math.min(bounds.y1 - b.rad, b.y));
    }
  });
  return bodies;
}

const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const hitCircle = (r, c) => {
  const nx = Math.max(r.x0, Math.min(c.x, r.x1));
  const ny = Math.max(r.y0, Math.min(c.y, r.y1));
  return (nx - c.x) ** 2 + (ny - c.y) ** 2 < c.rad ** 2;
};

/**
 * items: [{ key, x, y, rad, name, sub?, prio }] (prio höher = zuerst). obstacles: [{ x, y, rad }] oder Rechtecke { x0,y0,x1,y1 }.
 * Ergebnis: { [key]: { name: {x,y,anchor}, sub: {x,y,anchor}|null } } (Grundlinien-Koordinaten) – fehlt ein Key, ist kein Platz.
 */
export function placeLabels(items, { obstacles = [], bounds, subFor } = {}) {
  const placed = [];
  const out = {};
  const circles = [...items.map((i) => ({ x: i.x, y: i.y, rad: i.rad + 2, key: i.key })), ...obstacles.filter((o) => o.rad != null)];
  const rects = obstacles.filter((o) => o.x0 != null);
  const order = [...items].sort((a, b) => b.prio - a.prio);
  for (const it of order) {
    const wName = it.name.length * (it.char ?? NAME_CHAR);
    const wSub = it.sub ? it.sub.length * (SUB_CHAR + 0.5) : 0;
    const wantSub = it.sub && (!subFor || subFor(it));
    const variants = wantSub ? [true, false] : [false];
    let done = false;
    for (const withSub of variants) {
      const w = Math.max(wName, withSub ? wSub : 0);
      const h = withSub ? 22 : 11;
      const gap = 4;
      const cands = [
        { cx: it.x, top: it.y + it.rad + gap + 1, anchor: 'middle' },
        { cx: it.x, top: it.y - it.rad - gap - h - 1, anchor: 'middle' },
        { cx: it.x + it.rad + gap + w / 2, top: it.y - h / 2, anchor: 'middle' },
        { cx: it.x - it.rad - gap - w / 2, top: it.y - h / 2, anchor: 'middle' },
      ];
      for (const c of cands) {
        const box = { x0: c.cx - w / 2 - 1, x1: c.cx + w / 2 + 1, y0: c.top - 1, y1: c.top + h + 1 };
        if (bounds && (box.x0 < bounds.x0 || box.x1 > bounds.x1 || box.y0 < bounds.y0 || box.y1 > bounds.y1)) continue;
        if (placed.some((p) => hit(p, box)) || rects.some((r) => hit(r, box))) continue;
        if (circles.some((ci) => ci.key !== it.key && hitCircle(box, ci))) continue;
        if (circles.some((ci) => ci.key === it.key && hitCircle(box, { ...ci, rad: it.rad }))) continue;
        placed.push(box);
        out[it.key] = {
          name: { x: c.cx, y: c.top + 8.5, anchor: c.anchor, w: wName, box },
          sub: withSub ? { x: c.cx, y: c.top + 19.5, anchor: c.anchor } : null,
        };
        done = true;
        break;
      }
      if (done) break;
    }
  }
  return out;
}
