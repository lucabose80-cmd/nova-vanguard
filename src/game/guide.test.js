import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { pendingGuide, markGuideSeen, skipAllGuides, enableGuides, unlockedGuides, GUIDES } from './guide.js';

describe('Einführungen Flotte & Krieg', () => {
  it('erscheint erst nach Freischaltung und nur einmal', () => {
    let s = G.newGame(1);
    expect(pendingGuide(s)).toBe(null);
    s = { ...s, war: { ...(s.war ?? {}), joined: true } };
    // Kriegsbeitritt zählt als Schiff: erst Schiff, dann Krieg
    expect(pendingGuide(s).id).toBe('ship');
    s = markGuideSeen(s, 'ship');
    expect(pendingGuide(s).id).toBe('war');
    s = markGuideSeen(s, 'war');
    expect(pendingGuide(s)).toBe(null);
    expect(unlockedGuides(s).map((g) => g.id)).toContain('war');
  });
  it('Kreuzer und Stationsangriff lösen eigene Themen aus; Überspringen aller und Wiedereinschalten', () => {
    let s = { ...G.newGame(1), fleet: { cruisers: [{ id: 'c1' }] }, siege: { rivals: { r1: {} }, wins: 0 } };
    expect(pendingGuide(s).id).toBe('cruiser');
    s = markGuideSeen(s, 'cruiser');
    expect(pendingGuide(s).id).toBe('siege');
    s = skipAllGuides(s);
    expect(pendingGuide(s)).toBe(null);
    expect(pendingGuide(enableGuides(s)).id).toBe('siege');
  });
  it('jedes Thema hat wenige kurze Schritte', () => {
    for (const g of GUIDES) {
      expect(g.steps.length).toBeLessThanOrEqual(3);
      for (const st of g.steps) expect(st.text.length).toBeLessThan(150);
    }
  });
});
