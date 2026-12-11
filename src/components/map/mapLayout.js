// Feste, berechnete Anordnung für die drei Karten (Sterne, Planet, Gebiet).
// Alles ist deterministisch: dieselben Daten ergeben immer dieselbe Karte.
// Reine Funktionen ohne React, damit sie testbar sind.

import { ZONES_PER_REGION, ZONES_PER_SECTION } from '../../game/data.js';
import { hash } from '../../pixel/biomes.js';
import { MOONS } from '../../game/planetData.js';
import { GEN_MAPS } from '../../game/galaxyGen.js';
import { onGalaxyApplied } from '../../game/world.js';
import { onStartApplied } from '../../game/startWorld.js';

const MOON_PARENT = Object.fromEntries(MOONS.map((m) => [m.id, m.moonOf]));

const seedOf = (str) => {
  let h = 7;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 100003;
  return h;
};
export const rnd = (key, n = 0) => hash(seedOf(key) * 0.137 + n * 1.731);

// ---------- Gebietskarte: Zonen ----------
/**
 * Position der 20 Zonen eines Gebiets. Die Zonen schlängeln sich in vier Abschnitten
 * (Bändern) vom Landeplatz zur Boss-Festung. Hochkant geht es von unten nach oben,
 * quer von links nach rechts.
 * @returns {{index:number, section:number, x:number, y:number}[]}
 */
export function zoneLayout(regionKey, w, h, landscape) {
  const sections = ZONES_PER_REGION / ZONES_PER_SECTION;
  const pad = 0.09;
  const nodes = [];
  for (let i = 0; i < ZONES_PER_REGION; i++) {
    const s = Math.floor(i / ZONES_PER_SECTION);
    const j = i % ZONES_PER_SECTION;
    const last = i === ZONES_PER_REGION - 1;
    // v: quer zur Marschrichtung (Schlangenlinie), u: Fortschritt
    // Im letzten Band teilen sich nur 4 Zonen die Breite, die Boss-Festung liegt dahinter.
    const lastBand = s === sections - 1;
    const t = lastBand ? [0, 0.27, 0.73, 1][j] ?? 1 : j / (ZONES_PER_SECTION - 1);
    let v = s % 2 === 0 ? 0.14 + 0.72 * t : 0.86 - 0.72 * t;
    let u = (s + (lastBand ? 0.3 : 0.5)) / sections;
    // Bogen: Mitte des Bands leicht vor, Enden zurück, dazu etwas Zufall
    u += (Math.sin(t * Math.PI) - 0.5) * (lastBand ? 0 : 0.07) + (rnd(regionKey, i) - 0.5) * 0.05;
    v += (rnd(regionKey, i + 50) - 0.5) * 0.06;
    if (last) {
      v = 0.5;
      u = (sections - 0.08) / sections;
    }
    u = pad + u * (1 - 2 * pad);
    v = 0.06 + v * 0.88;
    const x = landscape ? u * w : v * w;
    const y = landscape ? v * h : (1 - u) * h;
    nodes.push({ index: i + 1, section: s, x, y, u, v });
  }
  return nodes;
}

/** Grenzen zwischen den Abschnitten (für gestrichelte Frontlinien) und Mittelpunkte für Beschriftungen. */
export function sectionBands(w, h, landscape) {
  const n = ZONES_PER_REGION / ZONES_PER_SECTION;
  const pad = 0.09;
  return Array.from({ length: n }, (_, s) => {
    const a = pad + (s / n) * (1 - 2 * pad);
    const b = pad + ((s + 1) / n) * (1 - 2 * pad);
    const from = s === 0 ? 0 : a;
    const to = s === n - 1 ? 1 : b;
    return landscape
      ? { s, x: from * w, y: 0, w: (to - from) * w, h, line: s > 0 ? { x1: a * w, y1: 0, x2: a * w, y2: h } : null }
      : { s, x: 0, y: (1 - to) * h, w, h: (to - from) * h, line: s > 0 ? { x1: 0, y1: (1 - a) * h, x2: w, y2: (1 - a) * h } : null };
  });
}

/** Höhenlinien: unregelmäßige, geschlossene Kurven um zufällige Hügel. */
export function contours(regionKey, w, h, count = 7) {
  const out = [];
  for (let k = 0; k < count; k++) {
    const cx = rnd(regionKey, 200 + k) * w;
    const cy = rnd(regionKey, 300 + k) * h;
    const base = 18 + rnd(regionKey, 400 + k) * Math.min(w, h) * 0.16;
    const rings = 2 + Math.floor(rnd(regionKey, 500 + k) * 3);
    for (let r = 0; r < rings; r++) {
      const rad = base * (1 - r * 0.28);
      const pts = [];
      const steps = 18;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const wob = 1 + (rnd(regionKey, 600 + k * 40 + i) - 0.5) * 0.45;
        pts.push([cx + Math.cos(a) * rad * wob * 1.3, cy + Math.sin(a) * rad * wob]);
      }
      out.push({ d: smoothClosed(pts), level: r });
    }
  }
  return out;
}

/** Geschlossene, weiche Kurve durch Punkte (Catmull-Rom als Bezier). */
export function smoothClosed(pts) {
  const n = pts.length;
  const p = (i) => pts[(i + n) % n];
  let d = `M${p(0)[0].toFixed(1)},${p(0)[1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

/** Weicher Weg durch die Zonen (offen). */
export function routePath(points) {
  if (points.length < 2) return '';
  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    d += `Q${a.x.toFixed(1)},${a.y.toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
    if (i === points.length - 1) d += `T${b.x.toFixed(1)},${b.y.toFixed(1)}`;
  }
  return d;
}

// ---------- Weltkarte: Planet aus Sechsecken ----------
const SQ3 = Math.sqrt(3);
const HEX_DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
// Ecken (Indizes aus hexCorners), die die Kante zum Nachbarn in HEX_DIRS[k] bilden
const HEX_EDGES = [[0, 1], [5, 0], [4, 5], [3, 4], [2, 3], [1, 2]];

/** Ecken eines spitzen Sechsecks (Punkt oben). */
export function hexCorners(x, y, size) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return [x + size * Math.cos(a), y + size * Math.sin(a)];
  });
}

/**
 * Teilt eine Planetenscheibe in Sechsecke und ordnet jedes einem Gebiet zu
 * (nächster Gebietskern mit etwas Rauschen, damit die Grenzen natürlich aussehen).
 * Pro Gebiet sind die Felder nach Entfernung vom Einmarschpunkt sortiert, so kann
 * die Befreiung als Frontlinie über das Gebiet wandern.
 */
export function planetHexes(planetId, regionIds, size = 360, hex = 13) {
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.44;
  const n = regionIds.length;
  // Gebietskerne: Ring um die Mitte, erstes Gebiet unten links, dann im Uhrzeigersinn
  const seeds = regionIds.map((id, i) => {
    const a = Math.PI * 0.75 + (i / n) * Math.PI * 2 + (rnd(planetId, i) - 0.5) * 0.4;
    const r = R * (0.5 + rnd(planetId, i + 20) * 0.12);
    return { id, x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
  const cells = [];
  const byKey = new Map();
  const range = Math.ceil(R / hex) + 2;
  for (let q = -range; q <= range; q++) {
    for (let r = -range; r <= range; r++) {
      const x = cx + hex * SQ3 * (q + r / 2);
      const y = cy + hex * 1.5 * r;
      if (Math.hypot(x - cx, y - cy) > R - hex * 0.3) continue;
      let best = 0;
      let bestD = Infinity;
      seeds.forEach((s, i) => {
        const noise = (hash(q * 12.9 + r * 78.2 + i * 3.1 + seedOf(planetId)) - 0.5) * hex * 2.2;
        const d = Math.hypot(x - s.x, y - s.y) + noise;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      const cell = { q, r, x, y, region: regionIds[best], ri: best };
      cells.push(cell);
      byKey.set(`${q},${r}`, cell);
    }
  }
  // Grenzkanten: zwischen Feldern verschiedener Gebiete oder am Rand
  const borders = [];
  for (const c of cells) {
    const corners = hexCorners(c.x, c.y, hex);
    HEX_DIRS.forEach(([dq, dr], k) => {
      const nb = byKey.get(`${c.q + dq},${c.r + dr}`);
      if (nb && (nb.region === c.region || nb.ri < c.ri)) return; // jede Kante nur einmal
      const [a, b] = HEX_EDGES[k].map((i) => corners[i]);
      borders.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], outer: !nb });
    });
  }
  // Einmarschpunkt je Gebiet: Richtung des vorherigen Gebiets (erstes: vom Rand her)
  const regions = seeds.map((s, i) => {
    const own = cells.filter((c) => c.ri === i);
    const entry = i === 0 ? { x: cx - R, y: cy + R } : seeds[i - 1];
    own.sort((a, b) => Math.hypot(a.x - entry.x, a.y - entry.y) - Math.hypot(b.x - entry.x, b.y - entry.y));
    own.forEach((c, k) => (c.order = k / Math.max(1, own.length - 1)));
    const lx = own.reduce((t, c) => t + c.x, 0) / Math.max(1, own.length);
    const ly = own.reduce((t, c) => t + c.y, 0) / Math.max(1, own.length);
    return { id: s.id, index: i, x: lx, y: ly, cells: own.length };
  });
  return { cells, borders, regions, cx, cy, R, hex };
}

// ---------- Sternenkarte ----------
/** Positionen der Planeten auf einer Hyperraum-Route von links unten nach rechts oben. */
export function starLayout(planetIds, w, h) {
  const n = planetIds.length;
  return planetIds.map((id, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = w * (0.2 + t * 0.6) + (rnd(id, 1) - 0.5) * w * 0.08;
    const y = h * (0.66 - t * 0.34) + (rnd(id, 2) - 0.5) * h * 0.12;
    return { id, x, y };
  });
}

/** Hintergrundsterne. */
export function starfield(key, w, h, count = 90) {
  return Array.from({ length: count }, (_, i) => ({
    x: rnd(key, i) * w,
    y: rnd(key, i + 1000) * h,
    r: 0.3 + rnd(key, i + 2000) ** 3 * 1.4,
    o: 0.25 + rnd(key, i + 3000) * 0.75,
  }));
}

// ---------- Fortschritt ----------
/** Befreiung eines Gebiets 0..1: eroberte Zonen voll, angefangene anteilig nach Wellen. */
export function liberation(zoneProgress, waves) {
  let sum = 0;
  for (let i = 1; i <= ZONES_PER_REGION; i++) {
    const p = zoneProgress(i);
    sum += p.cleared ? 1 : Math.min(1, (p.kills ?? 0) / waves) * 0.95;
  }
  return sum / ZONES_PER_REGION;
}

/** Rasterbeschriftung wie auf Einsatzkarten: Spalten A, B, C … und Zeilen 1, 2, 3 … */
export const gridLabel = (col, row) => `${String.fromCharCode(65 + col)}${row + 1}`;

// ---------- Galaxien und Sonnensysteme (nur Darstellung) ----------
// Die Spiellogik kennt bisher nur die Planeten in WORLD. Hier wird festgelegt, wie sie
// auf der Karte erscheinen: in welchem System, auf welcher Umlaufbahn. Weitere Galaxien
// und unerforschte Planeten sind Platzhalter für später.
// Umlaufbahnen von innen nach außen. planet: ID aus WORLD (PvE), war: umkämpfter Planet aus warData,
// unknown: Platzhalter, belt: Asteroidengürtel. pos: Lage des Systems auf der Galaxiekarte (0-1).
export const SYSTEM_MAPS = [
  {
    id: 's1',
    name: 'Nova-System',
    pos: { x: 0.12, y: 0.7 },
    star: { name: 'Nova Prime', colors: ['#fff6d8', '#ffcf5c', '#ff9f3d'] },
    orbits: [
      { planet: 'p1', angle: 2.4, size: 15 },
      { war: 'h1', angle: 5.1, size: 10 },
      { planet: 'p2', angle: 0.6, size: 13 },
      { belt: 'Trümmergürtel' },
      { war: 'h2', angle: 4.4, size: 11 },
    ],
  },
  {
    id: 's2',
    name: 'Vesta-Grenzsystem',
    pos: { x: 0.36, y: 0.4 },
    star: { name: 'Vesta', colors: ['#ffe9e0', '#ff8a5c', '#d0402a'] },
    orbits: [
      { war: 'w1', angle: 1.2, size: 13 },
      { war: 'w2', angle: 4.0, size: 11 },
      { belt: 'Schrottring' },
      { war: 'w4', angle: 2.6, size: 14 },
      { war: 'n1', angle: 5.6, size: 12, dormant: true },
    ],
  },
  {
    id: 's3',
    name: 'Thal-System',
    pos: { x: 0.74, y: 0.08 },
    star: { name: 'Thal', colors: ['#eaffe0', '#8bc34a', '#2e6b1e'] },
    orbits: [
      { war: 'w3', angle: 0.4, size: 13 },
      { war: 'w5', angle: 3.3, size: 16 },
      { war: 'n2', angle: 1.9, size: 14, dormant: true },
    ],
  },
  {
    id: 's4',
    name: 'Ferron-Kern',
    pos: { x: 0.82, y: 0.66 },
    star: { name: 'Ferron', colors: ['#e8f0ff', '#7f9cc4', '#2a3a5a'] },
    orbits: [
      { war: 'w6', angle: 2.0, size: 12 },
      { war: 'w7', angle: 5.4, size: 13 },
      { belt: 'Minenfeld' },
      { war: 'w8', angle: 0.9, size: 17 },
      { war: 'n3', angle: 3.8, size: 18, dormant: true },
    ],
  },
  // Erzeugte Rand- und Kernsysteme (galaxyGen.js)
  ...GEN_MAPS,
];

// Das Heimatsystem folgt dem Startplaneten des Spielers (startWorld.js)
onStartApplied((w) => { Object.assign(SYSTEM_MAPS[0], { name: w.system, pos: w.pos }); SYSTEM_MAPS[0].star.name = w.star; });

// Randsysteme kommen und gehen mit der Spielerzahl (galaxySize.js): SYSTEM_MAPS zeigt nur die vorhandenen
const ALL_SYSTEM_MAPS = [...SYSTEM_MAPS];
onGalaxyApplied((active) => {
  SYSTEM_MAPS.length = 0;
  SYSTEM_MAPS.push(...ALL_SYSTEM_MAPS.filter((s) => active(s.id)));
});

export const GALAXIES = [
  { id: 'g1', name: 'Nova-Galaxie', color: '#9fb8ff', core: '#ffe6b0', systems: SYSTEM_MAPS, system: SYSTEM_MAPS[0] },
  { id: 'g2', name: 'Andraste-Nebel', color: '#ff9fd0', core: '#ffd6f0', locked: true },
  { id: 'g3', name: 'Kharon-Spirale', color: '#9fffd8', core: '#e6fff4', locked: true },
];

/** System, in dem ein Planet (PvE oder umkämpft) liegt. */
export function systemOfBody(id) {
  const body = MOON_PARENT[id] ?? id; // Monde liegen im System ihres Mutterplaneten
  return SYSTEM_MAPS.find((s) => s.orbits.some((o) => o.planet === body || o.war === body)) ?? SYSTEM_MAPS[0];
}

/** Galaxie, zu der ein Planet gehört (Standard: erste Galaxie). */
export function galaxyOfPlanet(planetId) {
  const sys = systemOfBody(planetId);
  return GALAXIES.find((g) => g.systems?.includes(sys)) ?? GALAXIES[0];
}

/** Punkte einer Spiralgalaxie (Arme mit Streuung). */
export function spiralPoints(key, count = 260, arms = 2) {
  return Array.from({ length: count }, (_, i) => {
    const arm = i % arms;
    const t = rnd(key, i) ** 0.8; // 0 = Kern, 1 = Rand
    const a = t * Math.PI * 3.2 + (arm / arms) * Math.PI * 2;
    const spread = (rnd(key, i + 500) - 0.5) * (0.12 + t * 0.25);
    const r = t + spread * 0.4;
    return {
      x: Math.cos(a + spread) * r,
      y: Math.sin(a + spread) * r,
      s: 0.4 + rnd(key, i + 900) * 1.2,
      o: 0.3 + (1 - t) * 0.6 * rnd(key, i + 1300) + 0.1,
    };
  });
}

/** Position auf einer gekippten Umlaufbahn (Ellipse). */
export function orbitPoint(cx, cy, rx, ry, angle) {
  return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry };
}

// ---------- Globus ----------
const D2R = Math.PI / 180;
const unit = (lat, lon) => [Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R), Math.cos(lat * D2R) * Math.cos(lon * D2R)];

/** Gebietskerne auf der Kugel (Breite/Länge in Grad): abwechselnd nördlich/südlich, gleichmäßig um die Achse verteilt. */
export function globeSeeds(planetId, n) {
  return Array.from({ length: n }, (_, i) => ({
    lat: (i % 2 ? 1 : -1) * (14 + rnd(planetId, i + 5) * 22),
    lon: ((i / n) * 360 + (rnd(planetId, i) - 0.5) * 24 + 360) % 360 - 180 + 20,
  }));
}

/**
 * Felder auf der Kugel: Breitenbänder, je Band so viele Felder wie der Umfang hergibt.
 * Jedes Feld gehört zum nächsten Gebietskern (mit Rauschen); `order` sortiert pro Gebiet von der Einmarschseite
 * aus, damit die Befreiung als Front wandert. `edge[k]` markiert Kanten zu fremden Gebieten (oben, unten, links, rechts).
 */
export function globeCells(planetId, regionIds, step = 12) {
  const n = regionIds.length;
  const seeds = globeSeeds(planetId, n);
  const sv = seeds.map((s) => unit(s.lat, s.lon));
  const bands = Math.round(180 / step);
  const cells = [];
  const grid = [];
  for (let b = 0; b < bands; b++) {
    const lat0 = -90 + b * step;
    const latc = lat0 + step / 2;
    const count = Math.max(3, Math.round((360 / step) * Math.cos(latc * D2R)));
    grid.push([]);
    for (let i = 0; i < count; i++) {
      const lon0 = -180 + (i * 360) / count;
      const lonc = lon0 + 180 / count;
      const v = unit(latc, lonc);
      let best = 0;
      let bestD = Infinity;
      sv.forEach((s, k) => {
        const d = Math.acos(Math.max(-1, Math.min(1, v[0] * s[0] + v[1] * s[1] + v[2] * s[2]))) + (hash(b * 12.9 + i * 78.2 + k * 3.1 + seedOf(planetId)) - 0.5) * 0.35;
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      });
      const c = { b, i, count, lat0, lat1: lat0 + step, lon0, lon1: lon0 + 360 / count, latc, lonc, region: regionIds[best], ri: best, order: 0, edge: [false, false, false, false] };
      cells.push(c);
      grid[b].push(c);
    }
  }
  const at = (b, lonc) => {
    if (b < 0 || b >= bands) return null;
    const row = grid[b];
    return row[Math.min(row.length - 1, Math.floor(((((lonc + 180) % 360) + 360) % 360 / 360) * row.length))];
  };
  for (const c of cells) {
    const w = 360 / c.count;
    const nb = [at(c.b + 1, c.lonc), at(c.b - 1, c.lonc), at(c.b, c.lonc - w), at(c.b, c.lonc + w)];
    c.edge = nb.map((o) => !o || o.region !== c.region);
  }
  const regions = seeds.map((s, k) => {
    const own = cells.filter((c) => c.ri === k);
    const from = unit(...(k === 0 ? [s.lat - 25, s.lon - 40] : [seeds[k - 1].lat, seeds[k - 1].lon]));
    const dist = (c) => { const v = unit(c.latc, c.lonc); return v[0] * from[0] + v[1] * from[1] + v[2] * from[2]; };
    own.sort((a, b) => dist(b) - dist(a)); // nah an der Einmarschseite zuerst
    own.forEach((c, j) => (c.order = j / Math.max(1, own.length - 1)));
    // Schwerpunkt als Vektor, zurück in Breite/Länge
    const sum = own.reduce((t, c) => { const v = unit(c.latc, c.lonc); return [t[0] + v[0], t[1] + v[1], t[2] + v[2]]; }, [0, 0, 0]);
    const len = Math.hypot(...sum) || 1;
    const lat = Math.asin(sum[1] / len) / D2R;
    const lon = Math.atan2(sum[0], sum[2]) / D2R;
    return { id: regionIds[k], index: k, lat, lon, cells: own.length };
  });
  return { cells, regions, step };
}

/** Orthografische Projektion: Drehung um die Achse (yaw, Grad) und Neigung (tilt, Grad). z > 0 = Vorderseite. */
export function globeProject(lat, lon, yaw, tilt, R, cx, cy) {
  const v = unit(lat, lon + yaw);
  const t = tilt * D2R;
  const y = v[1] * Math.cos(t) - v[2] * Math.sin(t);
  const z = v[1] * Math.sin(t) + v[2] * Math.cos(t);
  return { x: cx + v[0] * R, y: cy - y * R, z };
}
