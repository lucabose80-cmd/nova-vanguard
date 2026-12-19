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
    return { ...G.newCrewGame(0), roster, team: roster.map((c) => c.id) };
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

describe('Gilde, Miliz, Syndikat (0.9.150)', () => {
  const team = (origin, n) => {
    const roster = Array.from({ length: 5 }, (_, i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'engineer'][i], 'common', 'X', { origin: i < n ? origin : 'terran', traits: ['tough'] }), level: 30 }));
    return { ...G.newCrewGame(0), roster, team: roster.map((c) => c.id) };
  };
  const run = (s, sec) => { const ev = {}; for (let t = 0; t < sec; t += 0.1) { const r = G.tick(s, 0.1); s = r.state; for (const [k, v] of Object.entries(r.events)) if (typeof v === 'number') ev[k] = (ev[k] ?? 0) + v; } return { s, ev }; };

  it('Handelsbund stapelt Schaden je Abschuss und zeigt den Stapel', () => {
    const s0 = team('guild', 4);
    expect(G.teamStats(s0).dividend).toBeCloseTo(0.045);
    const { s } = run(s0, 60);
    expect(s.battle.dividend).toBeGreaterThan(0);
    expect(s.battle.dividend).toBeLessThanOrEqual(G.DIVIDEND.max);
  });
  it('Schanzwerk baut Schutz über die Zeit auf', () => {
    const s0 = team('militia', 3);
    expect(G.teamStats(s0).entrench).toBeCloseTo(0.25);
    const { s } = run(s0, 25);
    expect(s.battle.entrenchT).toBeGreaterThan(0);
  });
  it('Nervengift zieht Leben unabhängig vom Schaden ab', () => {
    const s0 = team('syndicate', 2);
    expect(G.teamStats(s0).venom).toBeCloseTo(0.008);
    const { ev } = run(s0, 20);
    expect(ev.venom).toBeGreaterThan(0);
    expect(G.teamStats(team('terran', 2)).venom).toBe(0);
  });
});
