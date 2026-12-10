import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as M from './meta.js';
import { purgeTransition } from './season.js';
import { prestigeBonus } from './war.js';
import { achievementList } from './achievements.js';
import * as D from './dev.js';

const T0 = Date.UTC(2026, 11, 10, 12);
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

describe('Forschung', () => {
  it('Daten kommen aus Erfolgen, Bossen und Aufträgen; Projekt kostet, dauert und wirkt', () => {
    let s = G.newGame(T0);
    expect(M.dataFree(s)).toBe(0);
    expect(M.startResearch(s, 'ballistics', T0)).toBe(s);
    s = { ...s, stats: { ...s.stats, bossKills: 5 } }; // Erfolg "Bosse 1" und "5" = 4 Daten + 5
    expect(M.dataFree(s)).toBe(9);
    const base = G.teamStats(s).atk;
    s = M.startResearch(s, 'ballistics', T0);
    expect(M.dataFree(s)).toBe(7);
    expect(M.startResearch(s, 'plating', T0)).toBe(s); // nur ein Projekt
    expect(M.syncResearch(s, T0 + 60e3)).toBe(s);
    s = M.syncResearch(s, T0 + 3600e3);
    expect(M.researchLevel(s, 'ballistics')).toBe(1);
    expect(G.teamStats(s).atk).toBeGreaterThan(base);
  });
  it('Kampfboni laufen über prestigeBonus und bleiben unter dem Deckel', () => {
    let s = G.newGame(T0);
    s = { ...s, research: { ...M.newResearch(), levels: Object.fromEntries(M.RESEARCH.map((n) => [n.id, n.max])) } };
    expect(prestigeBonus(s).atk).toBeCloseTo(0.1, 1);
    expect(prestigeBonus(s).atk).toBeLessThan(0.13);
    expect(M.metaBonus(s).credits).toBeCloseTo(0.1, 5);
  });
  it('überlebt den Purge', () => {
    let s = G.newGame(T0);
    s = { ...s, research: { ...M.newResearch(), levels: { ballistics: 4 } }, relics: { ...M.newRelics(), owned: { 'xeno-fang': 2 } } };
    const p = purgeTransition(s, { now: T0 });
    expect(p.research.levels.ballistics).toBe(4);
    expect(M.relicLevel(p, 'xeno-fang')).toBe(2);
  });
});

describe('Relikte', () => {
  it('erster Boss gibt sicher ein Relikt, Garantie nach 3 Fehlschlägen', () => {
    let s = G.newGame(T0);
    let r = M.rollRelic(s, seq(0.99, 0.1));
    expect(r.found).toBeTruthy();
    s = r.state;
    expect(M.relicsFound(s)).toBe(1);
    for (let i = 0; i < 3; i++) { r = M.rollRelic(s, seq(0.999, 0.5)); expect(r.found).toBeNull(); s = r.state; }
    r = M.rollRelic(s, seq(0.999, 0.5));
    expect(r.found).toBeTruthy();
  });
  it('Doppelfunde steigern die Stufe bis 3, danach gibt es Daten', () => {
    let s = { ...G.newGame(T0), relics: { ...M.newRelics(), owned: { 'scrap-tag': 3 }, pity: 3 } };
    const first = M.RELICS[0];
    const r = M.rollRelic(s, seq(0, 0)); // erstes Relikt der Liste
    expect(r.found.relic.id).toBe(first.id);
    expect(r.found.data).toBe(true);
    expect(M.dataEarned(r.state)).toBe(M.dataEarned(s) + 1);
    expect(M.relicLevel(r.state, first.id)).toBe(3);
  });
  it('Bossabschuss im Spiel würfelt ein Relikt', () => {
    let s = G.newGame(T0);
    s = D.jumpTo(s, 'p1', 'r1', 20);
    s = D.spawnBoss(s);
    s = D.weakenEnemy(s);
    for (let i = 0; i < 200 && !M.relicsFound(s); i++) s = G.tick(s, 0.5, () => 0.5).state;
    expect(M.relicsFound(s)).toBeGreaterThan(0);
  });
  it('Fund-Boni wirken (Credits) und Sammelbuch füllt sich per Dev-Cheat', () => {
    const s = G.newGame(T0);
    const t = D.grantRelics(s, 3);
    expect(G.teamStats(t).creditMult).toBeGreaterThan(G.teamStats(s).creditMult);
    expect(M.relicsFound(t)).toBe(M.RELICS.length);
    expect(achievementList(t).find((a) => a.id === 'relics-16').done).toBe(true);
  });
});
