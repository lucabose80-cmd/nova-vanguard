import { describe, it, expect } from 'vitest';
import { newWar } from './war.js';
import { simulateBattle, battleChance, fleetLevel, counters, pvpFleet } from './spaceBattle.js';
import { FLEET, SHIP_CLASSES } from './shipData.js';
import {
  escortsOf, buildEscort, upgradeEscort, upgradeCruiser, escortSlots, guardFleet, factionFleet, spaceAssault,
  orbitFree, interceptIncoming, mapFleets, fleetsBySystem, repairAll, repairAllCost, cruiserFleet, escortBuildCost,
} from './flotilla.js';

const base = (extra = {}) => ({
  credits: 1e9, roster: [], team: [], zones: {},
  war: { ...newWar(), joined: true, time: 1000 },
  fleet: { station: { system: 's2', level: 1 }, cruisers: [{ id: 'c1', crew: [], op: null }] },
  ...extra,
});

describe('Raumschlacht', () => {
  it('gleicher Seed, gleicher Ablauf', () => {
    const a = factionFleet('rust', 2);
    const b = factionFleet('iron', 2);
    expect(simulateBattle(a, b, 42)).toEqual(simulateBattle(a, b, 42));
  });
  it('Konterring ist geschlossen und jede Klasse wird gekontert', () => {
    for (const id of Object.keys(SHIP_CLASSES)) {
      expect(Object.keys(SHIP_CLASSES).some((o) => counters(o, id))).toBe(true);
    }
    expect(counters('bomber', 'capital')).toBe(true);
  });
  it('Konter schlägt gleich starke Flotte ohne Konter', () => {
    const fighters = { capital: { level: 3 }, ships: Array(4).fill({ cls: 'fighter', level: 3 }) };
    const flak = { capital: { level: 3 }, ships: Array(4).fill({ cls: 'frigate', level: 3 }) };
    expect(battleChance(flak, fighters)).toBeGreaterThan(0.7);
  });
  it('höhere Stufe gewinnt meist', () => {
    expect(battleChance(factionFleet('rust', 3), factionFleet('rust', 1))).toBeGreaterThan(0.9);
  });
  it('Flottenstufe ist mittlere Schiffsstufe', () => {
    expect(fleetLevel({ capital: { level: 4 }, ships: [{ cls: 'fighter', level: 2 }] })).toBe(3);
  });
  it('PvP-Deckel: hohe Stufen zählen halb', () => {
    const f = pvpFleet({ capital: { level: 12 }, ships: [{ cls: 'bomber', level: 4 }] });
    expect(f.capital.level).toBe(FLEET.pvpLevelCap + 2);
    expect(f.ships[0].level).toBe(4);
  });
});

describe('Kreuzerflotte', () => {
  it('neuer Kreuzer hat Startbesatzung, Plätze wachsen mit der Stufe', () => {
    const s = base();
    expect(escortsOf(s.fleet.cruisers[0])).toHaveLength(FLEET.starter.length);
    expect(escortSlots(s.fleet.cruisers[0])).toBe(3);
    const s2 = upgradeCruiser(s, 'c1');
    expect(escortSlots(s2.fleet.cruisers[0])).toBe(4);
    expect(s2.credits).toBeLessThan(s.credits);
  });
  it('bauen bis die Plätze voll sind, aufrüsten kostet', () => {
    let s = buildEscort(base(), 'c1', 'bomber');
    expect(escortsOf(s.fleet.cruisers[0])).toHaveLength(3);
    const full = buildEscort(s, 'c1', 'destroyer');
    expect(full).toBe(s);
    s = upgradeEscort(s, 'c1', 2);
    expect(escortsOf(s.fleet.cruisers[0])[2]).toMatchObject({ cls: 'bomber', level: 2 });
  });
  it('ohne Credits kein Bau', () => {
    const s = base({ credits: 0 });
    expect(buildEscort(s, 'c1', 'bomber')).toBe(s);
    expect(escortBuildCost(s)).toBeGreaterThan(0);
  });
});

describe('Orbit und Abfangen', () => {
  it('KI-Planeten haben eine Orbitalwache, eigene nicht', () => {
    const s = base();
    expect(guardFleet(s, 'w1')).toBeTruthy();
    const mine = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1: { ...s.war.sector.w1, hq: 'me', owners: ['me', 'me', 'me'] } } } };
    expect(guardFleet(mine, 'w1')).toBeNull();
  });
  it('Sieg räumt den Orbit, Niederlage schickt Schiffe in die Reparatur', () => {
    let s = base();
    s = upgradeCruiser(upgradeCruiser(s, 'c1'), 'c1');
    for (const cls of ['bomber', 'destroyer', 'fighter']) s = buildEscort(s, 'c1', cls);
    for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) s = upgradeEscort(s, 'c1', i);
    const r = spaceAssault(s, 'c1', 'w1', 5);
    expect(r.won).toBe(true);
    expect(r.support).toBeGreaterThan(1);
    expect(orbitFree(r.state, 'w1')).toBe(true);
    expect(guardFleet(r.state, 'w1')).toBeNull();
    expect(r.state.war.spaceLog[0]).toMatchObject({ kind: 'assault', pid: 'w1', won: true });

    const weak = spaceAssault(base(), 'c1', 'w8', 5); // Stufe 5, chancenlos
    expect(weak.won).toBe(false);
    const c = weak.state.fleet.cruisers[0];
    expect(c.repair).toBeGreaterThan(1000);
    expect(cruiserFleet(weak.state, c).ships.length).toBeLessThan(FLEET.starter.length + 1);
    expect(repairAllCost(weak.state, 'c1')).toBeGreaterThan(0);
    const fixed = repairAll(weak.state, 'c1');
    expect(repairAllCost(fixed, 'c1')).toBe(0);
  });
  it('freier Kreuzer im Stationssystem fängt Angriffe ab', () => {
    let s = base();
    for (let i = 0; i < 2; i++) for (let k = 0; k < 6; k++) s = upgradeEscort(s, 'c1', i);
    s = upgradeCruiser(s, 'c1');
    const inc = { id: 'x1', pid: 'w1', faction: 'rust', arrive: 1300 };
    const r = interceptIncoming(s, inc, 's2', 3);
    expect(r.inc.intercepted).toBe(true);
    // nur einmal pro Anflug
    expect(interceptIncoming(r.state, r.inc, 's2', 3).inc).toBe(r.inc);
    // nicht im Stationssystem: nichts passiert
    expect(interceptIncoming(s, inc, 's3', 3).inc).toBe(inc);
  });
  it('Karte zeigt eigene Flotte, Wachen und Anflüge mit Stufe', () => {
    const s = base();
    s.war.incoming = [{ id: 'i1', pid: 'w2', faction: 'rust', arrive: 1200 }];
    const m = mapFleets(s);
    expect(m.find((x) => x.kind === 'own')).toMatchObject({ system: 's2', level: 1, ships: 3 });
    expect(m.some((x) => x.kind === 'guard' && x.pid === 'w8' && x.level > 1)).toBe(true);
    expect(m.some((x) => x.kind === 'incoming' && x.pid === 'w2')).toBe(true);
    expect(fleetsBySystem(s).s2.own).toBeTruthy();
  });
  it('Karte markiert eigene Flotte im Anflug (flying, eta) und danach im Orbit', () => {
    const s = base();
    s.fleet.cruisers[0].op = { planet: 'w2', total: 1000, left: 900, travel: 300 };
    expect(mapFleets(s).find((x) => x.kind === 'own')).toMatchObject({ flying: true, eta: 200, pid: 'w2' });
    s.fleet.cruisers[0].op.left = 600;
    expect(mapFleets(s).find((x) => x.kind === 'own').flying).toBeUndefined();
  });
});

describe('Kreuzertypen und Stations-Ausrichtungen', () => {
  const mk = (type) => ({ ...base(), fleet: { station: { system: 's2', level: 3 }, cruisers: [{ id: 'c1', crew: ['x'], op: null, ...(type ? { type } : {}) }] } });
  it('Typ ändert Begleitplätze und Werte, Linienkreuzer bleibt Standard', async () => {
    const { cruiserType, escortSlots, cruiserFleet } = await import('./flotilla.js');
    const line = mk(null).fleet.cruisers[0];
    expect(cruiserType(line)).toBe('line');
    expect(escortSlots(mk('carrier').fleet.cruisers[0])).toBe(escortSlots(line) + 2);
    expect(escortSlots(mk('battle').fleet.cruisers[0])).toBe(escortSlots(line) - 1);
    expect(cruiserFleet(mk(null), line).capital.hpMult).toBeUndefined();
    expect(cruiserFleet(mk('battle'), mk('battle').fleet.cruisers[0]).capital.dpsMult).toBeGreaterThan(1.3);
  });
  it('Belagerer stark im Angriff, Wache stark in der Verteidigung', async () => {
    const { cruiserFleet } = await import('./flotilla.js');
    const g = (t, ctx) => cruiserFleet(mk(t), mk(t).fleet.cruisers[0], ctx).capital;
    expect(g('siege', 'assault').dpsMult).toBeGreaterThan(g('line', 'assault').dpsMult ?? 1);
    expect(g('siege', 'defend').dpsMult).toBeLessThan(1);
    expect(g('guard', 'defend').hpMult).toBeGreaterThan(1.3);
    expect(g('guard', 'assault').dpsMult).toBeLessThan(1);
  });
  it('Typen verändern den Schlachtausgang in der Erwartung', async () => {
    const { cruiserFleet, factionFleet } = await import('./flotilla.js');
    const foe = factionFleet('rust', 3);
    const ch = (t) => battleChance(cruiserFleet(mk(t), mk(t).fleet.cruisers[0], 'assault'), foe);
    expect(ch('siege')).toBeGreaterThanOrEqual(ch('guard'));
  });
  it('Teamfarben unterscheiden gleiche Flotten in der Szene-Aufstellung', () => {
    const a = factionFleet('rust', 2);
    const r = simulateBattle(a, a, 5);
    expect(r.a[0].id).not.toBe(r.b[0].id);
  });
});
