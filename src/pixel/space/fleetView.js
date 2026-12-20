// Verbände für die Raumkampf-Szene aus dem Spielstand: jeder eigene Kreuzer mit seinem Typ und seinen echten Begleitschiffen.
// Ohne Kreuzer (früh im Spiel) zeigt die Szene einen Linienkreuzer mit der Startbesatzung.
import { flagshipLook } from '../../game/flagship.js';
import { getFleet } from '../../game/fleet.js';
import { escortsOf } from '../../game/flotilla.js';
import { MAX_FLEETS } from './spaceLayout.js';

export function fleetFromGame(state) {
  const cruisers = getFleet(state).cruisers;
  // Flottenkern (0.9.173): Der Outlander führt den ersten Verband an, mit seinen echten Begleitern.
  const look = flagshipLook(state);
  const lead = state.flagship
    ? [{ look, type: state.flagship.type ?? 'line', escorts: (state.flagship.escorts ?? []).map((e) => e.type).slice(0, 4) }]
    : [];
  if (!cruisers.length) return lead.length ? lead : [{ type: 'line', look }];
  const rest = cruisers.map((c) => ({ look, type: c.type ?? 'line', escorts: escortsOf(c).map((e) => e.cls).slice(0, 4) }));
  return [...lead, ...rest].slice(0, MAX_FLEETS);
}
