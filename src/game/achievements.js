// Erfolge: werden aus den Spielzählern abgeleitet (kein eigener Zustand). Jeder erreichte Erfolg
// gibt +0,1 % Credits, höchstens +4 %. Reine Funktionen ohne Import der Engine (keine Zyklen).
const T = (stat, label, icon, tiers) => tiers.map((n) => ({ id: `${stat}-${n}`, icon, label: `${label} ${n.toLocaleString('de-DE')}`, stat, goal: n }));

export const ACHIEVEMENTS = [
  ...T('kills', 'Gegner besiegen:', '🔫', [100, 1000, 10000, 100000, 1000000]),
  ...T('bossKills', 'Bosse besiegen:', '💀', [1, 5, 20, 50]),
  ...T('zones', 'Zonen erobern:', '🚩', [5, 20, 50, 100]),
  ...T('levels', 'Level kaufen:', '⬆️', [100, 1000, 5000, 20000]),
  ...T('rallies', 'Sturmbefehle:', '⚡', [10, 100, 500]),
  ...T('drops', 'Abwürfe geborgen:', '📦', [10, 100, 500]),
  ...T('hired', 'Rekruten angeworben:', '🪖', [5, 25, 100]),
  ...T('daily', 'Tagesaufträge erledigt:', '📅', [10, 50, 150]),
  ...T('relics', 'Relikte gefunden:', '🏺', [1, 5, 10, 16]),
  ...T('research', 'Forschungsstufen:', '🔬', [1, 5, 15, 30]),
];
// Jeder Erfolg: +0,1 % Credits (höchstens +5 %) und +0,05 % Schaden (höchstens +2,5 %); dazu 2 Forschungsdaten (meta.js)
export const ACH_BONUS = 0.001;
export const ACH_CAP = 0.05;
export const ACH_ATK = 0.0005;
export const ACH_ATK_CAP = 0.025;

const value = (state, stat) => {
  if (stat === 'daily') return state.daily?.done ?? 0;
  if (stat === 'relics') return Object.keys(state.relics?.owned ?? {}).length;
  if (stat === 'research') return Object.values(state.research?.levels ?? {}).reduce((s, n) => s + n, 0);
  return state.stats?.[stat] ?? 0;
};

export function achievementList(state) {
  return ACHIEVEMENTS.map((a) => {
    const v = value(state, a.stat);
    return { ...a, value: Math.min(v, a.goal), done: v >= a.goal };
  });
}

const doneCount = (state) => achievementList(state).filter((a) => a.done).length;
export const achievementBonus = (state) => Math.min(ACH_CAP, ACH_BONUS * doneCount(state));
export const achievementAtk = (state) => Math.min(ACH_ATK_CAP, ACH_ATK * doneCount(state));
