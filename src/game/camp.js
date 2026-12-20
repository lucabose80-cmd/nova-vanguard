// Lager-Tab: das Lager wächst sichtbar mit. Die Stufen 0-2 folgen der Basisstufe (base.js),
// danach Raumschiff (Flaggschiff gebaut) und Raumstation (fleet.js).
import { baseLevel, nextTierHint, expStatus } from './base.js';
import { hasShip } from './engine.js';
import { hasStation, stationWreck, getFleet } from './fleet.js';
import { cruiserPost, cruiserReady, cruiserType, escortsOf, getFlagship } from './flotilla.js';

export const CAMP_STAGES = [
  { id: 'camp', name: 'Feldlager', icon: '⛺', env: 'ground', open: true },
  { id: 'outpost', name: 'Außenposten', icon: '🏗️', env: 'ground', open: true },
  { id: 'fortress', name: 'Festung', icon: '🏰', env: 'ground', open: true },
  { id: 'ship', name: 'Raumschiff', icon: '🚀', env: 'space', open: true, hint: 'Ganz Kepler-7 erobern, dann in der Werft das Raumschiff bauen' },
  { id: 'station', name: 'Raumstation', icon: '🛰️', env: 'space', open: true, hint: 'Im Galaxiekrieg einen ganzen Planeten besetzen, dann die Station bauen' },
];

/** Die Gebäude, die man im Lager antippt (Reihenfolge = Reihenfolge der Beschriftung). */
export const CAMP_BUILDINGS = [
  { id: 'hq', icon: '🎖️', name: 'Kommando', sheet: 'missions' },
  { id: 'guard', icon: '🛡️', name: 'Wache', sheet: 'guard' },
  { id: 'hangar', icon: '🎖️', name: 'Kaserne', sheet: 'kaserne' },
  { id: 'lab', icon: '🔬', name: 'Labor', sheet: 'lab' },
  { id: 'board', icon: '📋', name: 'Aufträge', sheet: 'board' },
];

/** Aktuelle Stufe des Lagers (Index in CAMP_STAGES). */
export function campStage(state) {
  if (hasStation(state)) return 4;
  if (hasShip(state)) return 3;
  return Math.min(baseLevel(state), 2);
}

/** Hinweis zur nächsten Stufe (Text) oder null. */
export function campNextHint(state) {
  const idx = campStage(state);
  if (idx < 2 && baseLevel(state) < 2) return nextTierHint(state);
  if (idx === 3 && stationWreck(state)) return 'Die Station ist als Wrack im Orbit: in der Werft neu bauen';
  return CAMP_STAGES[idx + 1]?.hint ?? null;
}

/** Hinweispunkt am Tab: Mission zurück. */
export const campAlert = (state) => expStatus(state).some((e) => e.ready);

/** Zustand der Station für die Lagerszene: Wrack, beschädigt, Anflug (0..1) mit Quelle und Alarm. */
export function campStationView(state, raidApi) {
  const wreck = !!stationWreck(state) && hasShip(state);
  const hurt = hasStation(state) && raidApi.stationHurt(state);
  const inc = hasStation(state) ? raidApi.raidIncoming(state) : null;
  const now = state.war?.time ?? 0;
  return { wreck, hurt, inc: inc ? { p: Math.max(0, Math.min(1, (now - inc.from) / Math.max(1, inc.arrive - inc.from))), src: inc.src, alarm: !!inc.alarm } : null };
}

/**
 * Eigene Schiffe, die an der Station liegen (für die Lager-Szene): Kreuzer ohne Auftrag und ohne Posten auf einem Planeten
 * als { type, level }, dazu deren einsatzbereite Begleitschiffe als { cls, level }.
 */
export function campFleetView(state) {
  if (!hasStation(state)) return { cruisers: [], escorts: [] };
  const home = getFleet(state).cruisers.filter((c) => !c.op && !cruiserPost(state, c) && cruiserReady(state, c));
  return {
    cruisers: home.map((c) => ({ type: cruiserType(c), level: c.level ?? 1 })),
    escorts: home.flatMap((c) => escortsOf(c).filter((e) => !e.repair || e.repair <= (state.war?.time ?? 0)).map((e) => ({ cls: e.cls, level: e.level ?? 1 }))),
  };
}

/** Raumschiff-Stufe: Begleitschiffe von Flaggschiff und Kreuzern patrouillieren im Hintergrund (ohne Station gibt es keine Docks). */
export function campShipFleetView(state) {
  const flag = getFlagship(state);
  const list = [...(flag ? [flag] : []), ...getFleet(state).cruisers.filter((c) => !c.op)];
  return { cruisers: [], escorts: list.flatMap((c) => escortsOf(c).filter((e) => !e.repair || e.repair <= (state.war?.time ?? 0)).map((e) => ({ cls: e.cls, level: e.level ?? 1 }))) };
}
