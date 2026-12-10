// Expeditionen: Figuren auf der Bank (nicht im Trupp, nicht in einer Garnison) gehen auf eine
// zeitbasierte Mission und bringen Credits. Läuft in Echtzeit, auch offline. Bewusst klein gehalten:
// zwei Plätze, drei Dauern, Ertrag bleibt deutlich unter dem Idle-Einkommen des Trupps.
import { frontierReward, isAway } from './engine.js';
import { isGarrisoned } from './war.js';

export const EXP_SLOTS = 2;
// Längere Missionen zahlen pro Stunde etwas besser, damit Idle-Spieler (selten online) nicht benachteiligt sind.
export const EXP_OPTIONS = [
  { hours: 1, mult: 1, label: '1 Std.' },
  { hours: 4, mult: 1.15, label: '4 Std.' },
  { hours: 8, mult: 1.3, label: '8 Std.' },
];
// x frontierReward. Playtest Runde 5: bei 90 und ungedeckeltem Level brachte eine Bank-Figur auf Level 158
// ~73 % des Offline-Kampfeinkommens des Trupps. Jetzt höchstens ~1/3 (Expeditionen sind Zusatz, kein Ersatz).
const BASE_PER_HOUR = 45;
export const EXP_LEVEL_CAP = 100; // darüber bringt mehr Level keinen Mehrertrag

export const expList = (state) => state.expeditions ?? [];

export function expReward(state, charId, hours) {
  const c = state.roster.find((x) => x.id === charId);
  const opt = EXP_OPTIONS.find((o) => o.hours === hours);
  if (!c || !opt) return 0;
  return Math.ceil(BASE_PER_HOUR * hours * opt.mult * (1 + Math.min(c.level, EXP_LEVEL_CAP) / 100) * frontierReward(state));
}

export function canSendExpedition(state, charId) {
  return (
    state.roster.some((c) => c.id === charId) &&
    !state.team.includes(charId) &&
    !isGarrisoned(state, charId) &&
    !isAway(state, charId) &&
    expList(state).length < EXP_SLOTS
  );
}

export function sendExpedition(state, charId, hours, now = state.lastTick ?? Date.now()) {
  if (!canSendExpedition(state, charId) || !EXP_OPTIONS.some((o) => o.hours === hours)) return state;
  return { ...state, expeditions: [...expList(state), { charId, start: now, hours, reward: expReward(state, charId, hours) }] };
}

export function expStatus(state, now = state.lastTick ?? Date.now()) {
  return expList(state).map((e, index) => {
    const c = state.roster.find((x) => x.id === e.charId);
    const total = e.hours * 3600e3;
    // Geräteuhr zurückgestellt: nie länger als die Dauer, nie negativer Fortschritt
    const left = Math.min(total, Math.max(0, e.start + total - now));
    return { ...e, index, char: c, left: left / 1000, progress: Math.max(0, Math.min(1, 1 - left / total)), ready: left <= 0 };
  });
}

export function claimExpedition(state, index, now = state.lastTick ?? Date.now()) {
  const e = expStatus(state, now)[index];
  if (!e || !e.ready) return state;
  return {
    ...state,
    credits: state.credits + e.reward,
    expeditions: expList(state).filter((_, i) => i !== index),
    stats: { ...state.stats, expeditions: (state.stats?.expeditions ?? 0) + 1 },
  };
}
