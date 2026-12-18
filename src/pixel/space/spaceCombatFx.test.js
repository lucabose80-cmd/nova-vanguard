import { describe, it, expect } from 'vitest';
import { bez, stationFor, STATIONS } from './spaceCombatFx.js';
import { spaceCombatEnabled, setSpaceCombatEnabled, onSpaceCombatSetting } from './spaceCombatSetting.js';

describe('Raumkampf-Szene', () => {
  it('Bahn läuft von Start zu Ziel', () => {
    expect(bez([0, 0], [5, 9], [10, 0], 0)).toEqual([0, 0]);
    expect(bez([0, 0], [5, 9], [10, 0], 1)).toEqual([10, 0]);
  });
  it('jede Station hat eine eigene Mechanik', () => {
    const fx = Object.values(STATIONS).map((s) => s.fx);
    expect(new Set(fx).size).toBe(fx.length);
    expect(stationFor('unbekannt').fx).toBe('burst');
  });
  it('Schalter ist standardmäßig aus und meldet Änderungen', () => {
    expect(spaceCombatEnabled()).toBe(false);
    let got = null;
    const off = onSpaceCombatSetting((v) => { got = v; });
    setSpaceCombatEnabled(true);
    expect(got).toBe(true);
    expect(spaceCombatEnabled()).toBe(true);
    setSpaceCombatEnabled(false);
    off();
  });
});
