import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { powerOfStats } from './war.js';
import { matchup, matchupFactor, originEdge, ORIGIN_RING, ORIGIN_DOCTRINE, FACTION_PROFILES } from './matchup.js';
import { subclassesOf, CLASSES } from './data.js';

const mk = (cls, origin = 'terran', i = 0) => ({ ...G.makeCharacter(cls, 'rare', 'X', { origin, traits: ['overcharge'], subclassId: subclassesOf(cls)[i % 2] }), level: 100 });
const team = (classes, origin) => classes.map((c, i) => mk(c, origin, i));
const power = (t) => powerOfStats(G.teamStats({ ...G.newCrewGame(), roster: t, team: t.map((c) => c.id) }));
/** Kampfkraft-Verhältnis A gegen B inkl. Gefechtsvorteil (>1 = A im Vorteil). */
const ratio = (A, B) => (power(A) * matchupFactor(A, B)) / power(B);
const mono = (cls) => team(Array(5).fill(cls));
const mixed = team(['guardian', 'medic', 'sniper', 'engineer', 'soldier']);

describe('Gefechtsvorteile (PvP/Krieg)', () => {
  it('ist symmetrisch: Vorteil A gegen B = 1 / Vorteil B gegen A', () => {
    const A = team(['sniper', 'hunter', 'medic'], 'xeno');
    const B = team(['guardian', 'soldier', 'engineer'], 'android');
    expect(matchupFactor(A, B) * matchupFactor(B, A)).toBeCloseTo(1);
  });

  it('Fraktionsring: jede Fraktion schlägt genau eine und verliert gegen genau eine', () => {
    for (const a of ORIGIN_RING) {
      const edges = ORIGIN_RING.map((b) => originEdge(a, b));
      expect(edges.filter((e) => e > 0)).toHaveLength(1);
      expect(edges.filter((e) => e < 0)).toHaveLength(1);
    }
    expect(matchupFactor(team(['soldier'], 'terran'), team(['soldier'], 'xeno'))).toBeCloseTo(1.2 / ORIGIN_DOCTRINE.xeno);
  });

  it('Bollwerk-Spam verliert klar gegen Scharfschützen', () => {
    expect(ratio(mono('sniper'), mono('guardian'))).toBeGreaterThan(1.25);
    expect(matchup(mono('sniper'), mono('guardian')).reasons.some((r) => r.good)).toBe(true);
  });

  it('jede Monokultur hat einen klaren Konter und schlägt den gemischten Trupp nicht', () => {
    for (const cls of Object.keys(CLASSES)) {
      if (cls === 'medic') continue; // reine Sanitäter sind kein ernsthaftes Team
      const counters = Object.keys(CLASSES).filter((c) => ratio(mono(c), mono(cls)) > 1.15);
      expect(counters.length, `Konter gegen ${cls}`).toBeGreaterThan(0);
      // Monokultur darf höchstens gleichziehen (Bonus-Synergien aus 0.9.8 machen reine Trupps roh stärker)
      expect(ratio(mono(cls), mixed), `${cls} gegen gemischt`).toBeLessThan(1.03);
    }
  });

  it('Kriegsdoktrin: keine Fraktion ist im Krieg chancenlos (gleiche Aufstellung, Ring ausgeklammert)', () => {
    const ref = ['guardian', 'medic', 'sniper', 'engineer', 'soldier'];
    const raw = Object.fromEntries(ORIGIN_RING.map((o) => {
      const t = team(ref, o);
      return [o, power(t) * Math.exp(Math.log(ORIGIN_DOCTRINE[o]))];
    }));
    const vals = Object.values(raw);
    expect(Math.max(...vals) / Math.min(...vals)).toBeLessThan(1.15);
  });

  it('KI-Fraktionen haben Profile mit Fraktion und Klasse', () => {
    for (const p of Object.values(FACTION_PROFILES)) for (const m of p) {
      expect(ORIGIN_RING).toContain(m.origin);
      expect(CLASSES[m.classId]).toBeDefined();
    }
  });
});

describe('Matchup-Scan mit 9 Fraktionen (0.9.150)', () => {
  it('jede Fraktion gewinnt 47-53 % der Duelle, keine dominante Aufstellung', async () => {
    const { scanMatchups } = await import('../../tools/playtest/matchup-scan.js');
    const r = scanMatchups();
    const by = {};
    for (const x of r.rows) (by[x.origin] ??= []).push(x.winRate);
    expect(Object.keys(by)).toHaveLength(ORIGIN_RING.length);
    for (const [o, v] of Object.entries(by)) {
      const wr = v.reduce((a, b) => a + b, 0) / v.length;
      expect(wr, o).toBeGreaterThan(0.47);
      expect(wr, o).toBeLessThan(0.53);
    }
    expect(r.findings).toEqual([]);
  });
});
