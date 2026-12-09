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
