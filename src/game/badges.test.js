import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { tabBadges } from './badges.js';

describe('Tab-Hinweispunkte', () => {
  it('zeigt Markt-Punkt nur bei kaufbarem Angebot und freiem Platz', () => {
    const s = G.newGame(1);
    expect(tabBadges(s).market).toBe(false); // kein Geld
    expect(tabBadges({ ...s, credits: 1e9 }).market).toBe(true);
    expect(tabBadges(s).crew).toBe(false);
  });
});
