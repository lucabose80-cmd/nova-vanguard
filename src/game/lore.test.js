import { describe, it, expect } from 'vitest';
import { ORIGINS } from './data.js';
import { FACTION_LORE, factionName, characterBio, classCounters, subRng } from './lore.js';

describe('Steckbrief-Hintergrund', () => {
  it('jede Fraktion hat Hintergrund und Namen', () => {
    for (const o of Object.keys(ORIGINS)) {
      expect(FACTION_LORE[o], o).toBeTruthy();
      expect(factionName(o, subRng(1)).length).toBeGreaterThan(2);
    }
  });
  it('Lebenslauf bleibt für denselben Charakter gleich', () => {
    const c = { id: 'abc', origin: 'pirate', rarity: 'epic' };
    expect(characterBio(c)).toEqual(characterBio(c));
    expect(characterBio(c).story).not.toMatch(/\{/);
  });
  it('Konter kommen aus der Klassen-Tabelle', () => {
    const s = classCounters('sniper');
    expect(s.beats).toContain('Bollwerk');
    expect(s.fears.length).toBeGreaterThan(0);
  });
});

import * as G from './engine.js';
describe('Neue Fraktionen', () => {
  const team = (origin, n) => {
    const roster = Array.from({ length: n }, (_, i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'engineer'][i], 'common', 'X', { origin, traits: ['tough'] }), level: 10 }));
    return { ...G.newGame(0), roster, team: roster.map((c) => c.id) };
  };
  it('Aschenorden weicht aus und schlägt zurück', () => {
    const ts = G.teamStats(team('order', 4));
    expect(ts.dodge).toBeCloseTo(0.3);
    expect(ts.riposte).toBeGreaterThan(0);
  });
  it('Helix trifft kritisch und durchschlägt Panzerung', () => {
    const base = G.teamStats(team('terran', 1));
    const s = team('helix', 2);
    const ts = G.teamStats(s);
    expect(ts.crit).toBeCloseTo(0.1);
    expect(ts.defense.pierce).toBeGreaterThanOrEqual(0.1);
    expect(base.crit).toBe(0);
  });
});
