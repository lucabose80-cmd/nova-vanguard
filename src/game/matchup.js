// Gefechtsvorteile im Team-gegen-Team-Kampf (Galaxiekrieg, später PvP).
// Schere-Stein-Papier auf zwei Achsen: Fraktion gegen Fraktion und Klasse gegen Klasse.
// Wirkt NICHT in PvE (Gebiete/Bosse), dort zählen die Angriffs-Konter aus engine.js.
//
// Ergebnis ist ein Faktor auf die Kampfkraft des Angreifers im Verhältnis zum Verteidiger:
// matchupFactor(A, B) * matchupFactor(B, A) === 1 (symmetrisch, kein Gesamtvorteil aus dem Nichts).
import { ORIGINS, CLASSES } from './data.js';

// Fraktionsring: jede schlägt die nächste, wird von der vorigen geschlagen.
// Legion (Flammenwerfer, Drill) > Xeno (überrennen teure Elite) > Helix (Hacker übernehmen Maschinen)
// > Androiden (Kriegsmaschinen gegen Arbeitsgerät) > Grenzsiedler-Miliz (verteidigt Höfe gegen Plünderer)
// > Piraten (plündern Handelskonvois) > Freihändler-Gilde (kauft Informanten und Verräter auf)
// > Schattensyndikat (Gift und Täuschung gegen den Ehrenkodex) > Aschenorden (Glutklingen zerschneiden starre Linien) > Legion.
export const ORIGIN_RING = ['terran', 'xeno', 'helix', 'android', 'militia', 'pirate', 'guild', 'syndicate', 'order'];
export const ORIGIN_EDGE = 0.2; // bis ±20 % bei kompletter Fraktions-Überlegenheit

// Klassen-Konter: CLASS_EDGE[a][d] = Vorteil von Klasse a gegen Klasse d (−1 bis +1).
// Jede Klasse kontert etwas und wird von etwas gekontert, keine Monokultur ist sicher.
// Kriegsdoktrin: gleicht im Team-gegen-Team-Kampf aus, dass manche Fraktionen ihre Boni in Beute statt
// Kampfkraft bekommen (Piraten: Beuterecht). Ohne das gewinnen Piraten im Krieg kaum (Bot-Scan 0.9.9: 22 %).
export const ORIGIN_DOCTRINE = { terran: 1, xeno: 1.06, android: 1.11, pirate: 1.28, order: 0.87, helix: 1.07, guild: 1.19, militia: 1.03, syndicate: 1.08 };

export const CLASS_EDGE = {
  // Bollwerk blockt direktes Feuer von Sturmsoldaten und Kopfgeldjägern
  guardian: { soldier: 1, hunter: 0.5, sniper: -3, engineer: -1 },
  // Scharfschützen durchschlagen Bollwerke, liegen aber offen gegen Sturmtrupps und Jäger
  sniper: { guardian: 3, medic: 0.5, soldier: -1, hunter: -1 },
  // Sturmsoldaten überrennen die hintere Reihe (Scharfschützen, Sanitäter), prallen am Bollwerk ab
  soldier: { sniper: 1, medic: 0.5, guardian: -1, engineer: -1 },
  // Techniker sabotieren Schildwälle und Lazarette, Geschütztürme stoppen Sturmangriffe, sind leichte Beute für Jäger
  engineer: { guardian: 1, medic: 1, soldier: 1, hunter: -1 },
  // Kopfgeldjäger jagen wertvolle Ziele (Techniker, Scharfschützen), Bollwerke halten sie auf
  hunter: { engineer: 1, sniper: 1, guardian: -0.5, medic: -0.5 },
  // Sanitäter halten Jäger-Hinterhalte aus, sind aber Ziel für Sturm und Scharfschützen
  medic: { hunter: 0.5, sniper: -0.5, soldier: -0.5, engineer: -0.5 },
};
/** Gemischter Trupp: bis +9 % gegenüber einer Monokultur (je Klasse mehr 2,25 %, ab 5 Klassen voll). Ausgleich, weil 5× Techniker/Scharfschütze/Sturm roh stärker sind. */
export const MIX_BONUS = 0.09;
export const CLASS_EDGE_SCALE = 0.35; // bis ±35 % bei kompletter Klassen-Überlegenheit

/** Fraktionsvorteil eines Einzelnen gegen einen Einzelnen: +1, −1 oder 0. */
export function originEdge(a, d) {
  const i = ORIGIN_RING.indexOf(a);
  const j = ORIGIN_RING.indexOf(d);
  if (i < 0 || j < 0 || i === j) return 0;
  if ((i + 1) % ORIGIN_RING.length === j) return 1;
  if ((j + 1) % ORIGIN_RING.length === i) return -1;
  return 0;
}

/** Klassenvorteil a gegen d, symmetrisch gemittelt, damit die Tabelle nicht doppelt zählt. */
export function classEdge(a, d) {
  const fwd = CLASS_EDGE[a]?.[d] ?? 0;
  const back = CLASS_EDGE[d]?.[a] ?? 0;
  return (fwd - back) / 2;
}

const avgPairs = (A, B, fn) => {
  if (!A.length || !B.length) return 0;
  let sum = 0;
  for (const a of A) for (const b of B) sum += fn(a, b);
  return sum / (A.length * B.length);
};

/**
 * Vorteil von Team A gegen Team B. Mitglieder brauchen origin und classId.
 * Liefert Faktor (Multiplikator auf die Kampfkraft von A relativ zu B) plus Aufschlüsselung.
 */
export function matchup(A, B) {
  const o = avgPairs(A, B, (a, b) => originEdge(a.origin, b.origin));
  const c = avgPairs(A, B, (a, b) => classEdge(a.classId, b.classId));
  // exp hält den Faktor symmetrisch: f(A,B) * f(B,A) = 1
  const doc = (T) => T.reduce((sum, x) => sum + Math.log(ORIGIN_DOCTRINE[x.origin] ?? 1), 0) / Math.max(1, T.length);
  const mix = (T) => Math.min(1, (new Set(T.map((x) => x.classId)).size - 1) / 4);
  const factor = Math.exp(Math.log(1 + ORIGIN_EDGE) * o + Math.log(1 + CLASS_EDGE_SCALE) * c + doc(A) - doc(B) + Math.log(1 + MIX_BONUS) * (mix(A) - mix(B)));
  return { factor, origin: o, class: c, reasons: matchupReasons(A, B) };
}

export const matchupFactor = (A, B) => matchup(A, B).factor;

/** Kurze Gründe für die Anzeige („Scharfschützen durchschlagen Bollwerke“). */
export function matchupReasons(A, B) {
  const out = [];
  const count = (T, key, val) => T.filter((x) => x[key] === val).length;
  for (const [a, row] of Object.entries(CLASS_EDGE)) {
    const na = count(A, 'classId', a);
    if (!na) continue;
    for (const [d, v] of Object.entries(row)) {
      const nd = count(B, 'classId', d);
      if (nd && v >= 1) out.push({ good: true, text: `${CLASSES[a].name} kontert ${CLASSES[d].name}` });
      if (nd && v <= -1) out.push({ good: false, text: `Gegner-${CLASSES[d].name} kontert ${CLASSES[a].name}` });
    }
  }
  const oa = new Set(A.map((x) => x.origin));
  const ob = new Set(B.map((x) => x.origin));
  for (const x of oa) for (const y of ob) {
    const e = originEdge(x, y);
    if (e > 0) out.push({ good: true, text: `${ORIGINS[x].short} im Vorteil gegen ${ORIGINS[y].short}` });
    if (e < 0) out.push({ good: false, text: `${ORIGINS[y].short} im Vorteil gegen ${ORIGINS[x].short}` });
  }
  return out;
}

// KI-Fraktionen im Galaxiekrieg als typische Aufstellung (für Fraktions-/Klassenvorteile).
export const FACTION_PROFILES = {
  rust: [
    { origin: 'pirate', classId: 'soldier' }, { origin: 'pirate', classId: 'soldier' },
    { origin: 'pirate', classId: 'hunter' }, { origin: 'pirate', classId: 'hunter' }, { origin: 'pirate', classId: 'engineer' },
  ],
  swarm: [
    { origin: 'xeno', classId: 'soldier' }, { origin: 'xeno', classId: 'soldier' },
    { origin: 'xeno', classId: 'medic' }, { origin: 'xeno', classId: 'hunter' }, { origin: 'xeno', classId: 'guardian' },
  ],
  iron: [
    { origin: 'android', classId: 'guardian' }, { origin: 'android', classId: 'guardian' },
    { origin: 'android', classId: 'engineer' }, { origin: 'android', classId: 'sniper' }, { origin: 'android', classId: 'soldier' },
  ],
};
