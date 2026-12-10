// Tagesaufträge: pro Tag (UTC) drei Aufträge aus einem Pool. Fortschritt wird aus den Zählern in
// state.stats abgeleitet (Basiswert beim Tagesstart). Belohnung: Credits (skaliert mit frontierReward)
// plus Dauerbonus (+0,5 % Credits je abgeschlossenem Auftrag, siehe engine.dailyBonus).
import { frontierReward } from './engine.js';

export const DAILY_POOL = [
  { id: 'kills', icon: '🔫', label: 'Gegner besiegen', stat: 'kills', goal: 150, reward: 60 },
  { id: 'zones', icon: '🚩', label: 'Zonen erobern', stat: 'zones', goal: 3, reward: 80 },
  { id: 'boss', icon: '💀', label: 'Boss besiegen', stat: 'bossKills', goal: 1, reward: 90 },
  { id: 'levels', icon: '⬆️', label: 'Level kaufen', stat: 'levels', goal: 15, reward: 60 },
  { id: 'rally', icon: '⚡', label: 'Sturmbefehl einsetzen', stat: 'rallies', goal: 2, reward: 50 },
  { id: 'hire', icon: '🪖', label: 'Rekruten anwerben', stat: 'hired', goal: 1, reward: 50 },
];
export const DAILY_COUNT = 3;

export const dayOf = (ms) => Math.floor(ms / 86400000);

function pick(day) {
  // Deterministisch pro Tag: drei verschiedene Aufträge
  const idx = [];
  let h = (day * 2654435761) >>> 0;
  while (idx.length < DAILY_COUNT) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const i = (h >>> 8) % DAILY_POOL.length;
    if (!idx.includes(i)) idx.push(i);
  }
  return idx.map((i) => DAILY_POOL[i]);
}

/** Stellt sicher, dass die Aufträge zum heutigen Tag gehören (Basiswerte aus den Zählern). */
export function syncDaily(state, now = state.lastTick ?? Date.now()) {
  const day = dayOf(now);
  if (state.daily?.day === day) return state;
  const quests = pick(day).map((q) => ({ id: q.id, base: state.stats?.[q.stat] ?? 0, claimed: false }));
  return { ...state, daily: { day, quests, done: state.daily?.done ?? 0 } };
}

export function dailyList(state) {
  const d = state.daily;
  if (!d) return [];
  return d.quests.map((q, i) => {
    const def = DAILY_POOL.find((x) => x.id === q.id);
    const progress = Math.min(def.goal, Math.max(0, (state.stats?.[def.stat] ?? 0) - q.base));
    return { ...def, index: i, progress, ready: progress >= def.goal && !q.claimed, claimed: q.claimed, credits: Math.ceil(def.reward * frontierReward(state)) };
  });
}

export function claimDaily(state, index) {
  const q = dailyList(state)[index];
  if (!q || !q.ready) return state;
  const quests = state.daily.quests.map((x, i) => (i === index ? { ...x, claimed: true } : x));
  return { ...state, credits: state.credits + q.credits, daily: { ...state.daily, quests, done: state.daily.done + 1 } };
}
