import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { syncDaily, dailyList, claimDaily, DAILY_COUNT, dayOf } from './daily.js';

const T0 = Date.UTC(2026, 11, 10, 12);

describe('Tagesaufträge', () => {
  it('stellt pro Tag drei verschiedene Aufträge', () => {
    const s = syncDaily(G.newGame(T0), T0);
    const l = dailyList(s);
    expect(l).toHaveLength(DAILY_COUNT);
    expect(new Set(l.map((q) => q.id)).size).toBe(DAILY_COUNT);
    expect(syncDaily(s, T0 + 3600e3)).toBe(s); // gleicher Tag: unverändert
  });
  it('neuer Tag würfelt neu, Dauerbonus bleibt', () => {
    let s = syncDaily(G.newGame(T0), T0);
    s = { ...s, daily: { ...s.daily, done: 10 } };
    const n = syncDaily(s, T0 + 86400e3);
    expect(n.daily.day).toBe(dayOf(T0) + 1);
    expect(n.daily.done).toBe(10);
  });
  it('Einlösen erst bei erreichtem Ziel, nur einmal, gibt Credits und Bonus', () => {
    let s = syncDaily(G.newGame(T0), T0);
    const q = dailyList(s)[0];
    expect(claimDaily(s, 0)).toBe(s);
    s = { ...s, stats: { ...s.stats, [q.stat]: (s.stats[q.stat] ?? 0) + q.goal } };
    expect(dailyList(s)[0].ready).toBe(true);
    const c = claimDaily(s, 0);
    expect(c.credits).toBe(s.credits + q.credits);
    expect(c.daily.done).toBe(1);
    expect(claimDaily(c, 0)).toBe(c);
    expect(G.dailyBonus(c)).toBeCloseTo(0.005);
  });
  it('Dauerbonus ist auf 20 % gedeckelt', () => {
    expect(G.dailyBonus({ daily: { done: 9999 } })).toBe(0.2);
  });
});
