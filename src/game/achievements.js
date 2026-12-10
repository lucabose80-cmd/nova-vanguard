// Erfolge: werden aus den Spielzählern abgeleitet (kein eigener Zustand). Jeder erreichte Erfolg
// gibt +0,1 % Credits, höchstens +4 %. Reine Funktionen ohne Import der Engine (keine Zyklen).
const T = (stat, label, icon, tiers) => tiers.map((n) => ({ id: `${stat}-${n}`, icon, label: `${label} ${n.toLocaleString('de-DE')}`, stat, goal: n }));

export const ACHIEVEMENTS = [
  ...T('kills', 'Gegner besiegen:', '🔫', [100, 1000, 10000, 100000]),
  ...T('bossKills', 'Bosse besiegen:', '💀', [1, 5, 20]),
  ...T('zones', 'Zonen erobern:', '🚩', [5, 20, 50]),
  ...T('levels', 'Level kaufen:', '⬆️', [100, 1000, 5000]),
  ...T('rallies', 'Sturmbefehle:', '⚡', [10, 100]),
  ...T('drops', 'Abwürfe geborgen:', '📦', [10, 100]),
  ...T('hired', 'Rekruten angeworben:', '🪖', [5, 25]),
  ...T('daily', 'Tagesaufträge erledigt:', '📅', [10, 50]),
];
export const ACH_BONUS = 0.001;
export const ACH_CAP = 0.04;

const value = (state, stat) => (stat === 'daily' ? state.daily?.done ?? 0 : state.stats?.[stat] ?? 0);

export function achievementList(state) {
  return ACHIEVEMENTS.map((a) => {
    const v = value(state, a.stat);
    return { ...a, value: Math.min(v, a.goal), done: v >= a.goal };
  });
}

export const achievementBonus = (state) => Math.min(ACH_CAP, ACH_BONUS * achievementList(state).filter((a) => a.done).length);
