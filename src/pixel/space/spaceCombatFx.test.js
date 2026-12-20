import { describe, it, expect } from 'vitest';
import { bez, stationFor, stationsOf, STATIONS } from './spaceCombatFx.js';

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
  it('Stationen folgen den Begleitern und dem Reparaturdeck der Flotte', () => {
    const g = { flagship: { escorts: [{ type: 'fighter' }, { type: 'fighter' }, { type: 'bomber' }] } };
    expect(stationsOf(g, 0)).toEqual(['guns', 'fighter', 'bomber']);
    expect(stationsOf(g, 1)).toContain('repair');
    expect(stationsOf({}, 0)).toEqual(['guns']);
  });
});
