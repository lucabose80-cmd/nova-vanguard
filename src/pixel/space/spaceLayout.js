// Aufstellung der eigenen Schiffe in der Raumkampf-Szene (reine Geometrie, getestet).
// Ein Verband = ein Hauptschiff (Kreuzertyp aus shipData CRUISER_TYPES) mit passenden Begleitschiffen, die aus dem
// Hauptschiff starten und zurückkehren. Mehrere Verbände (Angriffe) stehen gestaffelt, bis zu sechs in zwei Spalten.
// Die kurze Variante (normale Quest) zeigt nur ein Hauptschiff ohne Begleiter.
import { CRUISER_TYPE_IDS, ALL_LOOKS } from '../../game/shipData.js';

export const ZONE_H = 320; // logische Höhe der Kampfzone
export const MIN_W = 360; // logische Mindestbreite der Szene
export const MAX_FLEETS = 6;

/** bildschlüssel -> Datei raumschiff-<schlüssel>.webp (Linienkreuzer = vorhandener Kreuzer) */
/** Fraktions-Look der Flotte (Schiffsbilder je Fraktion). 'terran' = die Legion-Bilder ohne Vorsilbe. */
const pre = (look) => (look && look !== 'terran' && ALL_LOOKS.includes(look) ? `${look}-` : '');
export const cruiserImg = (type, look) => pre(look) + (type && type !== 'line' ? `kreuzer-${type}` : 'kreuzer');
export const escortImg = (cls, look) => `${pre(look)}schiff-${cls}`;
/** Fehlt das Bild einer Fraktion, zeigt die Szene das Legion-Bild gleicher Rolle. */
export const terranImg = (k) => k.replace(/^(android|xeno|pirate|order|helix)-/, '');
/** Gegnerschiffe: Familie je Gebiet (Plünderer, Kristall, Brut, Asche, Fabrik), Größe nach Abschnitt, Boss eigenes Schiff. Bilder zeigen nach rechts. */
const FOE_FAMILY = {
  rust: ['scrapbot', 'scrapGunner', 'raiderGrunt', 'raiderHeavy', 'raider'],
  crystal: ['shardling', 'shardSpitter', 'crystalBrute', 'prismGuard', 'crystalTyrant'],
  brood: ['bogCrawler', 'acidSpitter', 'bogMutant', 'hiveGuard', 'hiveQueen'],
  ash: ['ashCultist', 'flamer', 'magmaBrute', 'ashPriest', 'emberLord'],
  factory: ['sentryBot', 'assaultBot', 'heavyMech', 'eliteDroid', 'warforge'],
};
export const FOE_FAMILIES = Object.keys(FOE_FAMILY);
export const FOE_W = { small: 112, large: 140, boss: 190 };
/** Bildschlüssel des Gegnerschiffs: gegner-<familie>-<small|large|boss>. Unbekannte Gegner fliegen als Plünderer. */
export function foeImg(sprite, boss = false) {
  const fam = FOE_FAMILIES.find((f) => FOE_FAMILY[f].includes(sprite)) ?? 'rust';
  const i = FOE_FAMILY[fam].indexOf(sprite);
  return `gegner-${fam}-${boss ? 'boss' : i >= 2 ? 'large' : 'small'}`;
}
export const FOE_IMAGES = FOE_FAMILIES.flatMap((f) => ['small', 'large', 'boss'].map((r) => `gegner-${f}-${r}`));
export const SHIP_IMAGES = ['bg', 'kreuzer', ...CRUISER_TYPE_IDS.filter((t) => t !== 'line').map((t) => `kreuzer-${t}`), ...['fighter', 'bomber', 'destroyer', 'frigate'].map(escortImg)];

/** Begleitschiffe je Kreuzertyp (Träger: viele Jäger, Schlacht: Zerstörer, Belagerung: Bomber, Wache: Fregatten). */
export const ESCORTS_BY_TYPE = {
  line: ['fighter', 'frigate'],
  carrier: ['fighter', 'fighter', 'bomber', 'fighter'],
  battle: ['destroyer', 'destroyer'],
  siege: ['bomber', 'bomber', 'destroyer'],
  guard: ['frigate', 'frigate', 'fighter'],
  lander: ['frigate', 'fighter'], // Geleitschutz für den Anflug, die Kompanien selbst bleiben unsichtbar
};
// Breite der Begleiter in logischen Einheiten (bei k = 1)
const ESC_W = { fighter: 50, bomber: 56, destroyer: 70, frigate: 66 };
// Mündungs-/Geschützpunkte (u, v) relativ zur Bildbreite/-höhe, von der Mitte aus
const GUNS = {
  kreuzer: [[0.12, -0.33], [0.42, -0.22], [0.55, -0.05]],
  'kreuzer-carrier': [[0.1, -0.25], [0.4, -0.2]],
  'kreuzer-battle': [[0.0, -0.32], [0.18, -0.3], [0.36, -0.28]],
  'kreuzer-siege': [[0.5, -0.05], [0.3, -0.25]],
  'kreuzer-lander': [[0.2, -0.25], [0.45, -0.1]],
  'kreuzer-guard': [[-0.2, -0.3], [0.1, -0.25], [0.3, -0.2]],
  'schiff-fighter': [[0.45, 0.05]],
  'schiff-bomber': [[0.15, -0.3]],
  'schiff-destroyer': [[0.25, -0.35], [-0.3, -0.3]],
  'schiff-frigate': [[0.1, -0.35], [0.3, -0.3]],
};
export const gunsOf = (img) => GUNS[terranImg(img)] ?? GUNS.kreuzer;
// Plätze der Begleiter relativ zum Hauptschiff (bei k = 1): vorn/hinten, oben/unten
const SLOTS = [[-26, -88], [-26, 76], [56, -96], [66, 84]];
const HANGAR = [0.1, 0.1]; // Startluke (u, v) am Hauptschiff

/** Verbandsliste aus Zahl (Testseite): Typen reihum ab `type`. */
export function makeFleet(n, type = 'line', look = 'terran') {
  const start = Math.max(0, CRUISER_TYPE_IDS.indexOf(type));
  return Array.from({ length: Math.max(1, Math.min(MAX_FLEETS, n)) }, (_, i) => ({ type: CRUISER_TYPE_IDS[(start + i) % CRUISER_TYPE_IDS.length], look }));
}

/** @param {number} W sichtbare logische Breite (>= MIN_W) @param {{type?:string, escorts?:string[]}[]} fleet @param {{short?:boolean}} o */
export function layoutFleets(W, fleet = [{ type: 'line' }], { short = false } = {}) {
  const list = (fleet.length ? fleet : [{ type: 'line' }]).slice(0, MAX_FLEETS);
  const n = short ? 1 : list.length;
  const cols = n > 3 ? 2 : 1;
  const rows = Math.ceil(n / cols);
  const k = n === 1 ? 1 : rows === 2 ? 0.72 : 0.56 - (cols === 2 ? 0.06 : 0);
  const usable = ZONE_H - 20;
  const ships = [];
  for (let i = 0; i < n; i++) {
    const col = cols === 1 ? 0 : i % 2;
    const row = cols === 1 ? i : Math.floor(i / 2);
    const yc = short ? ZONE_H * 0.5 : (usable * (row + 0.5)) / rows + 6 + (cols === 2 && col === 1 ? 16 : 0);
    const w = 170 * k;
    const x0 = Math.max(0.28 * Math.min(W, 420), 14 + w / 2);
    const xF = cols === 1 ? x0 : 14 + w / 2 + 10 + col * 96;
    const spec = list[i];
    const look = spec.look;
    const img = cruiserImg(spec.type, look);
    ships.push({ role: 'flag', img, fleet: i, x: xF, y: yc, w, ph: i * 2.3, guns: gunsOf(img), hangar: HANGAR });
    if (short) continue;
    const esc = (spec.escorts ?? ESCORTS_BY_TYPE[spec.type ?? 'line'] ?? ESCORTS_BY_TYPE.line).slice(0, n > 3 ? 2 : 4);
    esc.forEach((cls, j) => {
      const [dx, dy] = SLOTS[j];
      const eimg = escortImg(cls, look);
      ships.push({ role: 'esc', cls, img: eimg, fleet: i, x: xF + dx * k, y: yc + dy * k, w: ESC_W[cls] * k, sx: dx * k, sy: dy * k, ph: 1.7 + j * 1.4 + i, guns: gunsOf(eimg), hangar: HANGAR, msl: cls === 'bomber' || cls === 'destroyer' });
    });
  }
  return ships;
}
