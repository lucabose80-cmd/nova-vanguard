// Verbände für die Raumkampf-Szene aus dem Spielstand: jeder eigene Kreuzer mit seinem Typ und seinen echten Begleitschiffen.
// Ohne Kreuzer (früh im Spiel) zeigt die Szene einen Linienkreuzer mit der Startbesatzung.
import { getFleet } from '../../game/fleet.js';
import { escortsOf } from '../../game/flotilla.js';
import { MAX_FLEETS } from './spaceLayout.js';

export function fleetFromGame(state) {
  const cruisers = getFleet(state).cruisers;
  if (!cruisers.length) return [{ type: 'line' }];
  return cruisers.slice(0, MAX_FLEETS).map((c) => ({ type: c.type ?? 'line', escorts: escortsOf(c).map((e) => e.cls).slice(0, 4) }));
}
