import { describe, it, expect } from 'vitest';
import { formation, RANK, VEH_SCALE_S, VEH_FLY_W_S, VEH_LEN_S } from './formation.js';
import { SUBCLASSES } from '../game/data.js';

const S = 40;
const team = (...cls) => cls.map((c) => ({ cls: c }));

describe('Aufstellung (Regelwerk Kampfszene)', () => {
  it('jede Unterklasse hat eine Reihe', () => {
    for (const id of Object.keys(SUBCLASSES)) expect(RANK[id], id).not.toBeUndefined();
  });
  it('Schildträger stehen vorne, Scharfschützen hinten, Jetpacks fliegen', () => {
    const t = team('marksman', 'jetpack', 'shieldbearer', 'fieldmedic', 'vanguard', 'colossus');
    const f = formation(t, { W: 248, groundY: 231, S });
    const x = (c) => f.slots[t.findIndex((m) => m.cls === c)].x;
    expect(x('shieldbearer')).toBeGreaterThan(x('vanguard'));
    expect(x('colossus')).toBeGreaterThan(x('vanguard'));
    expect(x('vanguard')).toBeGreaterThan(x('fieldmedic'));
    expect(x('fieldmedic')).toBeGreaterThan(x('marksman'));
    const jet = f.slots[t.findIndex((m) => m.cls === 'jetpack')];
    expect(jet.fly).toBeGreaterThan(S * 0.5);
    expect(jet.x).toBeLessThan(f.frontX);
  });
  it('Gegner und Kuppel liegen vor der Front, nichts ragt rechts aus dem Bild', () => {
    for (const n of [1, 3, 6, 8]) {
      const t = team(...Array.from({ length: n }, (_, i) => ['shieldbearer', 'vanguard', 'marksman', 'fieldmedic'][i % 4]));
      const f = formation(t, { W: 248, groundY: 231, S, veh: { w: 120 } });
      expect(f.domeX1 - f.frontX).toBeGreaterThanOrEqual(S * 0.9); // Platz für getragenes Schild und Drohnenwand
      expect(f.enemyX).toBeGreaterThan(f.domeX1);
      expect(f.frontX).toBeLessThanOrEqual(248 - S * 1.7 + 0.01);
    }
  });
  it('Bodenfahrzeug steht hinter der Truppe, Fahrzeuge sind größer als Soldaten', () => {
    const f = formation(team('shieldbearer', 'vanguard', 'marksman'), { W: 248, groundY: 231, S, veh: { w: 120 } });
    expect(f.vehX).toBeLessThan(f.slots[2].x);
    for (const [id, k] of Object.entries(VEH_SCALE_S)) expect(k, id).toBeGreaterThanOrEqual(1.3);
    for (const [id, k] of Object.entries(VEH_FLY_W_S)) expect(k, id).toBeGreaterThanOrEqual(2.4);
    for (const [id, k] of Object.entries(VEH_LEN_S)) expect(k, id).toBeGreaterThanOrEqual(2.4); // lange Fahrzeuge: deutlich länger als ein Soldat hoch
  });
});
