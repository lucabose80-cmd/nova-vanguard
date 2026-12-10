import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { achievementList, achievementBonus, ACHIEVEMENTS, ACH_CAP } from './achievements.js';

describe('Erfolge', () => {
  it('werden aus den Zählern abgeleitet und geben Credits-Bonus', () => {
    const s = G.newGame(1);
    expect(achievementBonus(s)).toBe(0);
    const t = { ...s, stats: { ...s.stats, kills: 1200, bossKills: 1 }, daily: { done: 10 } };
    expect(achievementList(t).filter((a) => a.done).length).toBe(4);
    expect(achievementBonus(t)).toBeCloseTo(0.004);
    expect(G.teamStats(t).creditMult).toBeGreaterThan(G.teamStats(s).creditMult);
  });
  it('Gesamtbonus ist gedeckelt', () => {
    const all = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.stat, a.goal]));
    expect(achievementBonus({ stats: all, daily: { done: 999 } })).toBeLessThanOrEqual(ACH_CAP);
  });
});
