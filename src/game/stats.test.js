import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { statsGroups } from './stats.js';

const find = (groups, label) => groups.flatMap((g) => g.items).find((i) => i.label === label);

describe('Statistik', () => {
  it('liest vorhandene Zähler und zeigt 0 für fehlende (alte Stände)', () => {
    const s = { ...G.newGame(1), stats: { kills: 42, bossKills: 2 } };
    delete s.war;
    const g = statsGroups(s);
    expect(find(g, 'Gegner').value).toBe(42);
    expect(find(g, 'Bosse').value).toBe(2);
    expect(find(g, 'Veteranen').value).toBe(0);
    expect(find(g, 'Spielzeit').value).toBe(0);
  });

  it('zählt Veteranen im Ruhestand und Erfolge', () => {
    const s = G.newGame(1);
    const t = { ...s, war: { ...s.war, retired: ['a', 'b'] }, stats: { ...s.stats, kills: 1000 } };
    const g = statsGroups(t);
    expect(find(g, 'Veteranen').value).toBe(2);
    expect(find(g, 'Erfolge').value).toMatch(/^\d+\/\d+$/);
  });

  it('Spielzeit zählt nur aktive Zeit, nicht Offline-Fortschritt', () => {
    let s = G.newGame(1);
    s = G.tick(s, 10).state;
    expect(s.stats.seconds).toBeCloseTo(10);
    const off = G.simulateOffline(s, 600).state;
    expect(off.stats.seconds).toBeCloseTo(10);
  });

  it('merkt sich die meisten gleichzeitigen Credits', () => {
    let s = G.newGame(1);
    s = { ...s, credits: 5000 };
    s = G.tick(s, 1).state;
    s = { ...s, credits: 100 };
    s = G.tick(s, 1).state;
    expect(s.stats.maxCredits).toBeGreaterThanOrEqual(5000);
  });
});
