// Reine Hilfen für die Raumkampf-Szene: Bahnen und Station-Effekte je Klasse. Keine Spiellogik.
export const bez = (a, c, b, p) => [(1 - p) ** 2 * a[0] + 2 * (1 - p) * p * c[0] + p * p * b[0], (1 - p) ** 2 * a[1] + 2 * (1 - p) * p * c[1] + p * p * b[1]];

/**
 * Sichtbare Bordwirkungen der Flotte (rein optisch): jedes Begleitschiff-Typ löst seinen eigenen Effekt aus,
 * das Reparaturdeck stellt Rumpf wieder her. Je Typ mehrere Schiffe = nur ein Effekt (kein Dauerfeuer).
 */
export const STATIONS = {
  frigate: { name: 'Schildstoß', fx: 'pulse', cd: 7 },
  bomber: { name: 'Railgun', fx: 'rail', cd: 6 },
  destroyer: { name: 'Salve', fx: 'salvo', cd: 8 },
  fighter: { name: 'Jäger', fx: 'fighters', cd: 9 },
  repair: { name: 'Reparatur', fx: 'repair', cd: 8 },
  guns: { name: 'Feuerstoß', fx: 'burst', cd: 5 },
};
export const stationFor = (id) => STATIONS[id] ?? STATIONS.guns;

/** Welche Stationen die Flotte gerade hat: Geschütze immer, dazu je Begleitertyp und ein Reparaturdeck. */
export function stationsOf(state, repairStage = 0) {
  const ids = ['guns'];
  for (const e of state?.flagship?.escorts ?? []) if (STATIONS[e.type] && !ids.includes(e.type)) ids.push(e.type);
  if (repairStage > 0) ids.push('repair');
  return ids;
}
