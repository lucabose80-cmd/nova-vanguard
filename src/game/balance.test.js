// Leitplanken für die Zielkurve (siehe scripts/balance-sim.mjs für den ausführlichen Bericht).
import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { simulateRun } from './balance.js';

const min = 60;
const h = 3600;

describe('Balancing Kepler-7', () => {
  const run = simulateRun({ every: 10, seed: 1, maxTime: 20 * h });
  const dur = run.regions.map((r, i) => r.clearedAt - (run.regions[i - 1]?.clearedAt ?? 0));

  it('aktiver Spieler schafft ganz Kepler-7 in etwa 7-15 Stunden', () => {
    console.log('Gebiete (Min.):', dur.map((d) => Math.round(d / min)).join(' / '), 'gesamt', (run.time / h).toFixed(1), 'h');
    expect(run.done).toBe(true);
    expect(run.time).toBeGreaterThan(7 * h);
    expect(run.time).toBeLessThan(15 * h);
  });

  it('erste Sitzung: Gebiet 1 in 15-35 Minuten', () => {
    expect(dur[0]).toBeGreaterThan(15 * min);
    expect(dur[0]).toBeLessThan(35 * min);
  });

  it('Gebiete werden länger, aber ohne Wand (höchstens 3,5x so lang wie das vorige)', () => {
    for (let i = 1; i < dur.length; i++) {
      expect(dur[i]).toBeGreaterThan(dur[i - 1] * 0.9);
      expect(dur[i]).toBeLessThan(dur[i - 1] * 3.5);
    }
  });

  it('Bosse sind Taktik-Prüfungen: mit Umstellen höchstens 3 Versuche', () => {
    for (const r of run.regions) expect(r.bossTries).toBeLessThanOrEqual(3);
  });

  it('Anwerbung und Fahrzeuge werden mit dem Fortschritt teurer', () => {
    const early = G.newGame();
    const late = { ...early, zones: { [G.zoneKey('p1', 'r4', 20)]: { kills: 15, cleared: true } } };
    const offer = early.market.offers[0];
    expect(G.offerPrice(late, offer)).toBeGreaterThan(G.offerPrice(early, offer) * 100);
    expect(G.frontierReward(late)).toBeGreaterThan(G.frontierReward(early));
  });
});

describe('Aktiv gegen Idle', () => {
  it('Sturmbefehl: +Schaden/+Credits nur gegen normale Gegner, danach Abklingzeit, nicht in teamStats', () => {
    let s = G.newGame();
    const atk = G.teamStats(s).atk;
    s = G.startRally(s);
    expect(G.rallyStatus(s).phase).toBe('active');
    expect(G.teamStats(s).atk).toBe(atk); // Galaxiekrieg/PvP rechnen mit teamStats
    expect(G.startRally(s)).toBe(s);
    s = G.tick(s, G.RALLY.duration + 1).state;
    expect(G.rallyStatus(s).phase).toBe('cooldown');
    s = G.tick(s, G.RALLY.cooldown).state;
    expect(G.rallyStatus(s).phase).toBe('ready');
  });

  it('Sturmbefehl bringt mehr Credits pro Kill', () => {
    const s0 = { ...G.newGame(), market: null };
    const earn = (s) => { let c = 0; for (let i = 0; i < 300; i++) { const r = G.tick(s, 0.2, () => 0.5); s = r.state; c += r.events.credits; } return c; };
    expect(earn(G.startRally(s0))).toBeGreaterThan(earn(s0) * 1.4);
  });

  it('offline gibt es OFFLINE_RATE der Credits, ein laufender Sturmbefehl endet', () => {
    const s0 = { ...G.newGame(), market: null };
    const off = G.simulateOffline(G.startRally(s0), 600, () => 0.5);
    let on = s0; let c = 0;
    for (let i = 0; i < 600; i++) { const r = G.tick(on, 1, () => 0.5); on = r.state; c += r.events.credits; }
    expect(off.summary.credits).toBeCloseTo(c * G.OFFLINE_RATE, 0);
    expect(off.state.offline).toBeUndefined();
  });

  it('gelegentlicher Spieler (alle 30 Min., dazwischen offline) kommt durch, braucht aber deutlich länger', () => {
    const casual = simulateRun({ every: 1800, seed: 1, maxTime: 60 * h });
    const active = simulateRun({ every: 10, seed: 1, maxTime: 20 * h });
    expect(casual.done).toBe(true);
    expect(casual.time).toBeGreaterThan(active.time * 1.5);
  }, 60000);
});
