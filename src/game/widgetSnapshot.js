// Kompakte, rein lesende Zusammenfassung des Spielstands für Homescreen-Widgets (und Teilen).
// Bewusst klein und flach: Das Android-Widget zeigt nur Zahlen/Kurztexte, keine Spiellogik.
import { zoneInfo, teamMembers } from './engine.js';
import { CLASSES } from './data.js';
import { ZONES_PER_REGION } from './data.js';
import { heldPlanets, warUnlocked, getWar, playerRegions, overextension } from './war.js';
import { SECTOR } from './warData.js';

/** Version des Snapshot-Formats; das native Widget prüft sie. */
export const SNAPSHOT_VERSION = 1;

export function widgetSnapshot(state, now = Date.now()) {
  const loc = state.location;
  let zone = null;
  try { zone = zoneInfo(loc.planet, loc.region, loc.zoneIndex); } catch { /* Ort ungültig */ }
  const crew = teamMembers(state).map((m) => ({ icon: CLASSES[m.classId]?.icon ?? '🪖', level: m.level }));
  const snap = {
    v: SNAPSHOT_VERSION,
    t: now,
    run: {
      planet: zone?.planet?.name ?? loc.planet,
      region: zone?.region?.name ?? loc.region,
      zone: loc.zoneIndex,
      zones: ZONES_PER_REGION,
      boss: !!state.battle?.boss,
      crew,
    },
    war: null,
  };
  if (warUnlocked(state)) {
    const war = getWar(state);
    const planets = SECTOR.planets.length;
    const regions = SECTOR.planets.reduce((n, p) => n + p.regions.length, 0);
    const mine = SECTOR.planets.reduce((n, p) => n + playerRegions(war, p.id), 0);
    snap.war = { held: heldPlanets(state).length, planets, regions: mine, regionsTotal: regions, overextended: overextension(state) > 0 };
  }
  return snap;
}
