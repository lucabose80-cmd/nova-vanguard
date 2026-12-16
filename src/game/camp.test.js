import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { CAMP_STAGES, CAMP_BUILDINGS, campStage, campNextHint, campStationView } from './camp.js';
import * as SR from './stationRaid.js';
import * as B from './base.js';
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
  it('zeigt Wrack nach zerstörter Station und Hinweis zum Neubau', () => {
    const s = { ...G.newGame(1), fleet: { ship: true, wreck: { system: 'kepler', level: 2 } } };
    expect(campStage(s)).toBe(3);
    expect(campStationView(s, SR).wreck).toBe(true);
    expect(campNextHint(s)).toMatch(/Wrack/);
    expect(campStationView(G.newGame(1), SR).wreck).toBe(false);
  });
  it('Überfall-Ergebnis trägt eine Zählnummer, damit die Animation jedes Mal startet', () => {
    const s = G.newGame(1);
    const a = B.resolveRaid(s, () => 0.1);
    const b = B.resolveRaid(a.state, () => 0.1);
    expect(b.result.n).toBe(a.result.n + 1);
  });
});

import { campFleetView } from './camp.js';
describe('campFleetView', () => {
  it('ohne Station keine Schiffe', () => {
    expect(campFleetView({ fleet: {}, war: {} })).toEqual({ cruisers: [], escorts: [] });
  });
  it('zeigt nur Kreuzer ohne Auftrag mit ihren einsatzbereiten Begleitern', () => {
    const state = { war: { time: 10 }, fleet: { station: { level: 1, system: 's1' }, cruisers: [
      { id: 'k1', level: 2, escorts: [{ cls: 'fighter', level: 1 }, { cls: 'bomber', level: 1, repair: 99 }] },
      { id: 'k2', level: 1, op: { planet: 'h1' } },
    ] } };
    const v = campFleetView(state);
    expect(v.cruisers).toEqual([{ type: 'line', level: 2 }]);
    expect(v.escorts).toEqual([{ cls: 'fighter', level: 1 }]);
  });
});
