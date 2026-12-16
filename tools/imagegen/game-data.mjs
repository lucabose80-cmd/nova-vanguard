// Liest die Mengen direkt aus den Spieldaten, damit die Schätzung mit dem Spiel mitwächst.
import { SUBCLASSES, ORIGINS, ENEMY_TYPES, VEHICLES, WORLD } from '../../src/game/data.js';
import { PLANET_TYPES } from '../../src/game/planetData.js';
import { SHIP_CLASSES, CRUISER_TYPES, STATION_FOCI, FACTION_FLEETS } from '../../src/game/shipData.js';
import { THEMES_FOR_TEST } from '../../src/game/cutscenes.js';

export function gameData() {
  const regions = WORLD.flatMap((p) => p.regions.map((r) => ({ id: `${p.id}-${r.id}`, sections: r.sections.length })));
  const bosses = WORLD.flatMap((p) => p.regions.map((r) => `${p.id}-${r.id}`));
  const ships = [
    ...Object.keys(SHIP_CLASSES).map((k) => `schiff-${k}`),
    ...Object.keys(CRUISER_TYPES).map((k) => `kreuzer-${k}`),
    ...Object.keys(STATION_FOCI).map((k) => `station-${k}`),
    ...Object.keys(FACTION_FLEETS).map((k) => `flotte-${k}`),
  ];
  return {
    subclasses: SUBCLASSES, origins: ORIGINS, enemies: ENEMY_TYPES, bosses, vehicles: VEHICLES,
    ships, regions, planetTypes: PLANET_TYPES, themes: [...new Set(THEMES_FOR_TEST)],
  };
}
