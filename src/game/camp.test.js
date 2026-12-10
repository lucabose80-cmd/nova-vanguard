import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { CAMP_STAGES, CAMP_BUILDINGS, campStage, campNextHint } from './camp.js';
import { tabBadges } from './badges.js';

describe('Lager-Tab', () => {
  it('startet im Feldlager und kennt Raumschiff und Station als gesperrte Vorschau', () => {
    const s = G.newGame(1);
    expect(campStage(s)).toBe(0);
    expect(CAMP_STAGES.slice(3).every((x) => !x.open)).toBe(true);
    expect(campNextHint(s)).toBeTruthy();
  });
  it('hat fünf Gebäude mit eindeutigen Ids', () => {
    expect(new Set(CAMP_BUILDINGS.map((b) => b.id)).size).toBe(5);
  });
  it('Tab-Punkt Lager nur bei zurückgekehrter Mission', () => {
    expect(tabBadges(G.newGame(1)).camp).toBe(false);
  });
});
