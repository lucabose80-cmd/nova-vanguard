import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { detectMoments } from './moments.js';

const base = () => G.newGame(1);
describe('Erfolgsmomente', () => {
  it('liefert nichts ohne Änderung', () => {
    const s = base();
    expect(detectMoments(s, s)).toEqual([]);
    expect(detectMoments(s, { ...s })).toEqual([]);
  });
  it('meldet neuen Erfolg, Fahrzeug, Gebiet, Überfall, Eroberung genau einmal', () => {
    const a = base();
    const b = { ...a, stats: { ...a.stats, kills: 100 } };
    expect(detectMoments(a, b).some((m) => m.id === 'ach-kills-100')).toBe(true);
    const v = { ...a, vehicles: { ...a.vehicles, owned: { jeep: 1 } } };
    expect(detectMoments(a, v).map((m) => m.title)).toContain('Neues Fahrzeug');
    const r = { ...a, location: { ...a.location, region: 'r2' } };
    expect(detectMoments(a, r).map((m) => m.title)).toContain('Neues Gebiet');
    const raid = { ...a, base: { lastRaid: { n: 1, won: false, lost: 5 } } };
    expect(detectMoments(a, raid)[0]).toMatchObject({ tone: 'bad' });
    const war = { ...a, war: { ...a.war, chronSeq: 1, chronicle: [{ id: 1, wt: 1, kind: 'ground-lost', pid: 1, idx: 0, faction: 'x' }] } };
    expect(detectMoments(a, war).map((m) => m.title)).toContain('Gebiet verloren');
    expect(detectMoments(war, war)).toEqual([]);
  });
});
