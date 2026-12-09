import { describe, it, expect } from 'vitest';
import * as G from './engine.js';

const run = (s, seconds, dt = 0.1) => {
  for (let t = 0; t < seconds; t += dt) s = G.tick(s, dt).state;
  return s;
};

describe('engine', () => {
  it('startet mit einem Soldaten im Team', () => {
    const s = G.newGame();
    expect(s.roster).toHaveLength(1);
    expect(s.team).toEqual([s.roster[0].id]);
    expect(s.credits).toBe(0);
  });

  it('besiegt Gegner und verdient Credits', () => {
    const s = run(G.newGame(), 30);
    expect(s.stats.kills).toBeGreaterThan(0);
    expect(s.credits).toBeGreaterThan(0);
  });

  it('rekrutiert nur mit genug Credits und fügt dem Team hinzu', () => {
    let s = G.newGame();
    expect(G.recruit(s)).toBe(s);
    s = { ...s, credits: 1000 };
    s = G.recruit(s, () => 0);
    expect(s.roster).toHaveLength(2);
    expect(s.team).toHaveLength(2);
    expect(s.credits).toBe(1000 - 40);
  });

  it('upgradet Charaktere', () => {
    let s = { ...G.newGame(), credits: 100 };
    const id = s.roster[0].id;
    s = G.upgrade(s, id);
    expect(s.roster[0].level).toBe(2);
    expect(s.credits).toBe(88);
  });

  it('lässt das letzte Teammitglied nicht entfernen', () => {
    const s = G.newGame();
    expect(G.toggleTeam(s, s.roster[0].id)).toBe(s);
  });

  it('Boss erst nach allen Wellen, Sieg erobert die Zone', () => {
    let s = G.newGame();
    expect(G.canChallengeBoss(s)).toBe(false);
    s = { ...s, zones: { z1: { kills: 15, cleared: false } } };
    s = G.challengeBoss(s);
    expect(s.battle.enemy.boss).toBe(true);
    s = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, hp: 0.01 } } };
    s = G.tick(s, 0.1).state;
    expect(G.zoneProgress(s).cleared).toBe(true);
  });

  it('Offline-Fortschritt ist begrenzt und bringt Credits', () => {
    const s = G.newGame();
    const { summary } = G.simulateOffline(s, 100 * 3600);
    expect(summary.seconds).toBe(G.OFFLINE_CAP);
    expect(summary.credits).toBeGreaterThan(0);
  });

  it('Speichern und Laden ergibt denselben Zustand', () => {
    const s = run(G.newGame(), 5);
    expect(G.deserialize(G.serialize(s))).toEqual(s);
    expect(G.deserialize('kaputt')).toBeNull();
  });
});

// Grobe Balancing-Simulation: ein "gieriger" Spieler bis zum Zonen-Boss
describe('balancing', () => {
  it('Zone 1 ist in vernünftiger Zeit schaffbar', () => {
    let s = G.newGame();
    let t = 0;
    const dt = 0.5;
    while (t < 3 * 3600 && !G.zoneProgress(s).cleared) {
      s = G.tick(s, dt).state;
      t += dt;
      if (s.roster.length < 4 && s.credits >= G.recruitCost(s)) s = G.recruit(s);
      const cheapest = [...s.roster].sort((a, b) => G.upgradeCost(a) - G.upgradeCost(b))[0];
      if (s.roster.length >= 4 && s.credits >= G.upgradeCost(cheapest)) s = G.upgrade(s, cheapest.id);
      const ts = G.teamStats(s);
      const survive = ts.hp / Math.max(0.01, 35 - ts.heal);
      if (G.canChallengeBoss(s) && s.battle.teamHp >= ts.hp * 0.9 && ts.atk * survive > 6000 * 1.1) s = G.challengeBoss(s);
    }
    console.log(`Zone 1 erobert nach ${Math.round(t / 60)} Min., Crew ${s.roster.length}, Level ${s.roster.map((c) => c.level).join('/')}`);
    expect(G.zoneProgress(s).cleared).toBe(true);
    expect(t).toBeGreaterThan(5 * 60);
    expect(t).toBeLessThan(60 * 60);
  });
});
