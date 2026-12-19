// Aufstellung der eigenen Schiffe in der Raumkampf-Szene (reine Geometrie, getestet).
// Ein Verband = ein Hauptschiff mit eigenen Begleitern. Mehrere Verbände (Angriff mit mehreren Hauptschiffen)
// werden untereinander gestaffelt und verkleinert; die kurze Variante (normale Quest) zeigt nur das Hauptschiff.
export const ZONE_H = 320; // logische Höhe der Kampfzone
export const MIN_W = 360; // logische Mindestbreite der Szene
const SCALE = { 1: 1, 2: 0.72, 3: 0.56 };
const GUNS = [[0.12, -0.33], [0.42, -0.22], [0.55, -0.05]];

/** @param {number} W sichtbare logische Breite (>= MIN_W) @param {{fleets?:number, escorts?:number, short?:boolean}} o */
export function layoutFleets(W, { fleets = 1, escorts = 2, short = false } = {}) {
  const n = Math.max(1, Math.min(3, Math.round(fleets)));
  const k = SCALE[n];
  const usable = ZONE_H - 20; // unten etwas Luft
  const ships = [];
  for (let i = 0; i < n; i++) {
    const yc = short ? ZONE_H * 0.5 : (usable * (i + 0.5)) / n + 6;
    const w = 170 * k;
    const xF = Math.max(0.28 * Math.min(W, 420), 14 + w / 2); // Hauptschiff nie über den linken Rand
    ships.push({ img: 'kreuzer', fleet: i, x: xF, y: yc, w, ph: i * 2.3, guns: GUNS });
    if (short) continue;
    const ne = Math.min(2, escorts);
    for (let j = 0; j < ne; j++) {
      const up = j === 0;
      ships.push({ img: 'eskorte', fleet: i, x: xF - 22 * k, y: yc + (n === 1 ? (up ? -92 : 78) : (up ? -66 : 62)) * k, w: (up ? 74 : 66) * k, ph: 1.7 + j * 1.4 + i, guns: [[0.3, -0.05]], msl: 1 });
    }
  }
  return ships;
}
