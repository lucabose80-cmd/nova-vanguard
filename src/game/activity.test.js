import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import { mapActivity, activityBySystem } from './activity.js';
import { SECTOR, HOME_SYSTEM } from './warData.js';

describe('Kartenaktivität', () => {
  const base = () => { const s = G.newGame(); return { ...s, war: { ...W.getWar(s), joined: true } }; };
  it('ist leer ohne Krieg oder Einsätze', () => {
    expect(mapActivity(G.newGame())).toEqual([]);
    expect(mapActivity(base())).toEqual([]);
  });
  it('zeigt Truppenangriff mit Fortschritt', () => {
    const s = base();
    const p = SECTOR.planets[0];
    const st = { ...s, war: { ...s.war, op: { planet: p.id, idx: 0, left: 30, total: 120 } } };
    const [a] = mapActivity(st);
    expect(a.kind).toBe('ground');
    expect(a.to).toBe(p.system);
    expect(a.from).toBe(HOME_SYSTEM);
    expect(a.progress).toBeCloseTo(0.75);
  });
  it('zeigt Feindanflug mit Restzeit', () => {
    const s = base();
    const p = SECTOR.planets[0];
    const st = { ...s, war: { ...s.war, time: 100, incoming: [{ id: 1, pid: p.id, idx: 0, faction: 'purge', arrive: 160 }] } };
    const [a] = mapActivity(st);
    expect(a.kind).toBe('incoming');
    expect(a.left).toBe(60);
    expect(activityBySystem([a])[p.system]).toHaveLength(1);
  });
});
