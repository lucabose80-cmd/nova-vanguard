// Reine Hilfen für die Raumkampf-Szene: Bahnen und Station-Effekte je Klasse. Keine Spiellogik.
export const bez = (a, c, b, p) => [(1 - p) ** 2 * a[0] + 2 * (1 - p) * p * c[0] + p * p * b[0], (1 - p) ** 2 * a[1] + 2 * (1 - p) * p * c[1] + p * p * b[1]];

/** Jede Klasse hat an Bord genau eine sichtbare Station (rein optisch in Etappe 1). */
export const STATIONS = {
  guardian: { name: 'Schildstoß', fx: 'pulse', cd: 7 },
  sniper: { name: 'Railgun', fx: 'rail', cd: 6 },
  engineer: { name: 'Salve', fx: 'salvo', cd: 8 },
  soldier: { name: 'Feuerstoß', fx: 'burst', cd: 5 },
  hunter: { name: 'Jäger', fx: 'fighters', cd: 9 },
  medic: { name: 'Reparatur', fx: 'repair', cd: 8 },
};
export const stationFor = (classId) => STATIONS[classId] ?? STATIONS.soldier;
