// Ort der Zwischensequenzen: Wo steht die Kompanie gerade? Eine Zeile ("Kepler-7 · Rostwüste", "Bastion · Nova-System")
// plus Planet für das kleine Planetenbild. Reine Lesefunktion über dem Spielstand.
import { WORLD, findRegion } from './data.js';
import { withHome } from './startWorld.js';
import { stationSystem, STATION_NAME } from './fleet.js';
import { SYSTEMS, HOME_SYSTEM } from './warData.js';
import { lookOf, typeInfo } from './world.js';
import * as W from './war.js';

// Szenen im Orbit: der Ort ist dann die Station (falls vorhanden) statt des Bodengebiets
const SPACE_THEMES = new Set(['ship', 'station', 'launch', 'shipyard', 'repair', 'cruiser', 'station-won', 'station-lost', 'galaxy-grow', 'galaxy-shrink']);

/** { pid, text, look, type }: pid = Planet für das Bild, text = Ortszeile. pid kann ein Kriegsplanet sein (opts.pid). */
export function placeNow(state, { theme = null, pid = null, regionName = null } = {}) {
  const loc = state?.location ?? {};
  const camp = findRegion(loc.planet ?? 'p1', loc.region ?? 'r1');
  const sys = stationSystem(state);
  let id = pid ?? camp.planet?.id ?? WORLD[0].id;
  let text;
  if (pid) {
    const wp = W.planetDef(pid);
    text = withHome(`${wp?.name ?? pid}${regionName ? ` · ${regionName}` : ''}`);
  } else if (theme && SPACE_THEMES.has(theme) && sys) {
    text = `${STATION_NAME} · ${withHome(SYSTEMS[sys]?.name ?? 'Heimatsystem')}`;
  } else if (theme && SPACE_THEMES.has(theme)) {
    text = withHome(`Umlaufbahn von ${camp.planet?.name ?? WORLD[0].name}`);
  } else {
    const planet = camp.planet ?? WORLD[0];
    text = withHome(`${planet.name}${camp.region ? ` · ${camp.region.name}` : ''}`);
  }
  return { pid: id, text, look: lookOf(id) ?? typeInfo(id).look, type: typeInfo(id).name, home: HOME_SYSTEM };
}

/** Name des Planeten, auf dem die Kompanie gerade kämpft (für Szenentexte). */
export const planetNameNow = (state) => placeNow(state).text.split(' · ')[0];

/** Namen der Planeten, die dir gehören (HQ besetzt). */
export const heldPlanetNames = (state) => Object.entries(state?.war?.sector ?? {}).filter(([, v]) => v.claimed && v.hq === W.PLAYER_ID).map(([k]) => withHome(W.planetDef(k)?.name ?? k));
