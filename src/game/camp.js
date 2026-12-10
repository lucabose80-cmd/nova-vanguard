// Lager-Tab: das Lager wächst sichtbar mit. Die Stufen 0-2 folgen der Basisstufe (base.js),
// Raumschiff und Raumstation sind als spätere Stufen schon vorgesehen (noch gesperrt, nur Vorschau).
import { baseLevel, nextTierHint, expStatus } from './base.js';

export const CAMP_STAGES = [
  { id: 'camp', name: 'Feldlager', icon: '⛺', env: 'ground', open: true },
  { id: 'outpost', name: 'Außenposten', icon: '🏗️', env: 'ground', open: true },
  { id: 'fortress', name: 'Festung', icon: '🏰', env: 'ground', open: true },
  { id: 'ship', name: 'Raumschiff', icon: '🚀', env: 'space', open: false, hint: 'Kommt später: eigenes Schiff nach der Eroberung eines Planeten' },
  { id: 'station', name: 'Raumstation', icon: '🛰️', env: 'space', open: false, hint: 'Kommt später: Station über deinem Sternensystem' },
];

/** Die Gebäude, die man im Lager antippt (Reihenfolge = Reihenfolge der Beschriftung). */
export const CAMP_BUILDINGS = [
  { id: 'hq', icon: '🎖️', name: 'Kommando', sheet: 'missions' },
  { id: 'guard', icon: '🛡️', name: 'Wache', sheet: 'guard' },
  { id: 'hangar', icon: '🚚', name: 'Hangar', sheet: 'hangar' },
  { id: 'lab', icon: '🔬', name: 'Labor', sheet: 'lab' },
  { id: 'board', icon: '📋', name: 'Aufträge', sheet: 'board' },
];

/** Aktuelle Stufe des Lagers (Index in CAMP_STAGES). */
export const campStage = (state) => Math.min(baseLevel(state), CAMP_STAGES.findLastIndex((s) => s.open));

/** Hinweis zur nächsten Stufe (Text) oder null. */
export function campNextHint(state) {
  const idx = campStage(state);
  if (idx < 2) return nextTierHint(state);
  return CAMP_STAGES[idx + 1]?.hint ?? null;
}

/** Hinweispunkt am Tab: Mission zurück. */
export const campAlert = (state) => expStatus(state).some((e) => e.ready);
