import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { CAMP_STAGES, CAMP_BUILDINGS, campStage, campNextHint } from './camp.js';
import { tabBadges } from './badges.js';

describe('Lager-Tab', () => {
  it('startet im Feldlager, Raumschiff und Station folgen der Flotte', () => {
    const s = G.newGame(1);
    expect(campStage(s)).toBe(0);
    expect(campStage({ ...s, fleet: { ship: true } })).toBe(3);
    expect(campStage({ ...s, fleet: { ship: true, station: { system: 's1', level: 1 } } })).toBe(4);
    expect(campNextHint(s)).toBeTruthy();
  });
  it('hat fünf Gebäude mit eindeutigen Ids', () => {
    expect(new Set(CAMP_BUILDINGS.map((b) => b.id)).size).toBe(5);
  });
  it('Tab-Punkt Lager nur bei zurückgekehrter Mission', () => {
    expect(tabBadges(G.newGame(1)).camp).toBe(false);
  });
});
