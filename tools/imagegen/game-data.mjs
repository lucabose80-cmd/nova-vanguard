// Liest die Mengen direkt aus den Spieldaten, damit die Schätzung mit dem Spiel mitwächst.
import { SUBCLASSES, ORIGINS, ENEMY_TYPES, VEHICLES, WORLD } from '../../src/game/data.js';
import { PLANET_TYPES } from '../../src/game/planetData.js';
import { SHIP_CLASSES, CRUISER_TYPES, STATION_FOCI, FACTION_FLEETS } from '../../src/game/shipData.js';
import { THEMES_FOR_TEST } from '../../src/game/cutscenes.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FACTION_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'factions');
export const loadFactions = () => fs.readdirSync(FACTION_DIR).filter((f) => f.endsWith('.json')).sort()
  .map((f) => JSON.parse(fs.readFileSync(path.join(FACTION_DIR, f), 'utf8')));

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
    ships, regions, planetTypes: PLANET_TYPES, factions: loadFactions(), themes: [...new Set(THEMES_FOR_TEST)],
  };
}
