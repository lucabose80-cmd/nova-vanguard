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
