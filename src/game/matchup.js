// Fraktionsring: jede Fraktion hat Vorteil gegen die nächste und Nachteil gegen die vorige.
// Wirkt bei Fraktions-Kompanien (barracks.js, landing.js), nicht in PvE (Gebiete/Bosse).
//
// Legion (Flammenwerfer, Drill) > Xeno (überrennen teure Elite) > Helix (Hacker übernehmen Maschinen)
// > Androiden (Kriegsmaschinen gegen Arbeitsgerät) > Grenzsiedler-Miliz (verteidigt Höfe gegen Plünderer)
// > Piraten (plündern Handelskonvois) > Freihändler-Gilde (kauft Informanten und Verräter auf)
// > Schattensyndikat (Gift und Täuschung gegen den Ehrenkodex) > Aschenorden (Glutklingen zerschneiden starre Linien) > Legion.
export const ORIGIN_RING = ['terran', 'xeno', 'helix', 'android', 'militia', 'pirate', 'guild', 'syndicate', 'order'];

/** Fraktionsvorteil: +1 (a schlägt d), −1 (d schlägt a) oder 0. */
export function originEdge(a, d) {
  const i = ORIGIN_RING.indexOf(a);
  const j = ORIGIN_RING.indexOf(d);
  if (i < 0 || j < 0 || i === j) return 0;
  if ((i + 1) % ORIGIN_RING.length === j) return 1;
  if ((j + 1) % ORIGIN_RING.length === i) return -1;
  return 0;
}
