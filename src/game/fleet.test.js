import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import * as F from './fleet.js';
import * as S from './season.js';
import * as FL from './flotilla.js';
import { WORLD } from './data.js';
import { JUMPS, HOME_SYSTEM, PLAYER } from './warData.js';

function kepler(level = 200) {
  const s = G.newCrewGame();
  const zones = {};
  for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
  const roster = Array.from({ length: 10 }, (_, i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'hunter'][i % 5], 'rare'), level }));
  return { ...s, zones, roster, team: roster.slice(0, 4).map((c) => c.id), credits: 1e15 };
}
const claim = (s, pid) => {
  const sp = s.war.sector[pid];
  return { ...s, war: { ...s.war, sector: { ...s.war.sector, [pid]: { ...sp, owners: sp.owners.map(() => PLAYER), hq: PLAYER, claimed: true } } } };
};
const withFleet = () => {
  let s = F.buildShip(kepler());
  s = W.joinWar(s);
  s = claim(s, 'h1');
  return F.buildStation(s);
};

describe('Raumschiff', () => {
  it('erst nach ganz Kepler-7, ohne Schiff kein Hyperion und kein Krieg', () => {
    expect(F.canBuildShip({ ...G.newCrewGame(), credits: 1e15 })).toBe(false);
    const s = kepler();
    expect(G.regionLock(s, 'p2', 'r1')).toMatch(/Raumschiff|Sprungantrieb/);
    expect(W.joinWar(s).war?.joined).toBeFalsy();
    const t = F.buildShip(s);
    expect(t.credits).toBe(s.credits - F.shipCost(s));
    expect(G.regionLock(t, 'p2', 'r1')).toBeNull();
    expect(W.joinWar(t).war.joined).toBe(true);
  });
  it('Weiter-Knopf nach Kepler-7: erst Schiff, dann Flug nach Hyperion', () => {
    let s = kepler();
    s = { ...s, location: { planet: 'p1', region: 'r5', zone: 'z20', zoneIndex: 20 } };
    expect(G.nextRegionStep(s).kind).toBe('ship');
    s = F.buildShip(s);
    const step = G.nextRegionStep(s);
    expect(step.kind).toBe('travel');
    expect(step.planet).toBe('p2');
    expect(G.advanceRegion(s).location.planet).toBe('p2');
  });
  it('Preis wächst mit dem Fortschritt', () => {
    const s = kepler();
    const far = { ...s, zones: { ...s.zones, [G.zoneKey('p2', 'r3', 20)]: { kills: 1, cleared: true } } };
    expect(F.shipCost(far)).toBeGreaterThan(F.shipCost(s));
  });
});

describe('Raumstation und Kreuzer', () => {
  it('Station erst mit einem ganz besetzten Planeten, deutlich teurer als das Schiff', () => {
    let s = W.joinWar(F.buildShip(kepler()));
    expect(F.canBuildStation(s)).toBe(false);
    s = claim(s, 'h1');
    expect(F.stationCost(s)).toBeGreaterThan(F.shipCost(s) * 5);
    s = F.buildStation(s);
    expect(F.stationSystem(s)).toBe(HOME_SYSTEM);
    expect(F.cruiserSlots(s)).toBe(1);
  });
  it('jeder Kreuzer bringt Quartiere für seine Crew', () => {
    const s = withFleet();
    expect(G.CRUISER_QUARTERS).toBe(F.FLEET.crew);
    expect(G.rosterCapacity(F.buildCruiser(s))).toBe(G.rosterCapacity(s) + F.FLEET.crew);
  });
  it('Ausbau bringt mehr Dockplätze', () => {
    let s = withFleet();
    s = F.buildCruiser(s);
    expect(F.canBuildCruiser(s)).toBe(false);
    s = F.upgradeStation(s);
    expect(F.cruiserSlots(s)).toBe(2);
    s = F.upgradeStation(F.buildCruiser(s));
    expect(F.cruiserSlots(s)).toBe(3);
    expect(F.getFleet(s).cruisers).toHaveLength(2);
    expect(F.canUpgradeStation(s)).toBe(false);
  });
  it('Kreuzer-Crew ist nicht frei für Team/Garnison und fliegt parallel zum Flaggschiff', () => {
    let s = F.buildCruiser(withFleet());
    const k = F.getFleet(s).cruisers[0];
    const free = F.crewCandidates(s).slice(0, 3).map((c) => c.id);
    for (const id of free) s = F.toggleCrew(s, k.id, id);
    expect(F.getFleet(s).cruisers[0].crew).toEqual(free);
    expect(G.isAway(s, free[0])).toBe(true);
    // Flaggschiff greift h2 an, der Kreuzer parallel ein anderes Gebiet
    s = W.startOperation(s, 'h2', 0);
    expect(s.war.op).toBeTruthy();
    expect(F.canCruiserAttack(s, k.id, 'h2', 0)).toBe(false); // gleiches Ziel
    expect(F.canCruiserAttack(s, k.id, 'h2', 1)).toBe(true);
    s = F.startCruiserOp(s, k.id, 'h2', 1);
    expect(F.getFleet(s).cruisers[0].op).toBeTruthy();
    expect(F.toggleCrew(s, k.id, free[0])).toBe(s); // Crew im Einsatz gesperrt
    const r = W.advanceWar(s, 3600, () => 0.0001);
    expect(r.state.fleet.cruisers[0].op).toBeNull();
    expect(r.state.war.sector.h2.owners[1]).toBe(PLAYER);
  });
  it('Crew-Training bringt die Crew auf 90 % des Team-Levels', () => {
    let s = F.buildCruiser(withFleet());
    const k = F.getFleet(s).cruisers[0];
    const id = F.crewCandidates(s)[0].id;
    s = F.toggleCrew({ ...s, roster: s.roster.map((c) => (c.id === id ? { ...c, level: 1 } : c)) }, k.id, id);
    expect(F.trainCost(s, k.id)).toBeGreaterThan(0);
    s = F.trainCrew(s, k.id);
    expect(s.roster.find((c) => c.id === id).level).toBe(F.trainLevel(s));
    expect(F.trainCost(s, k.id)).toBe(0);
  });
  it('Reichweite: Stationssystem und Systeme hinter offenen Sprungpunkten', () => {
    let s = F.buildCruiser(withFleet());
    expect(F.stationRange(s)).toEqual([HOME_SYSTEM]);
    s = { ...s, war: { ...s.war, jumps: { j1: { kind: 'gate', owner: PLAYER } } } };
    expect(F.stationRange(s)).toContain(W.systemOf(JUMPS.j1.to));
  });
  it('Station verlegen: sehr teuer, dauert, danach im neuen System', () => {
    let s = withFleet();
    s = { ...s, war: { ...s.war, jumps: { j1: { kind: 'gate', owner: PLAYER } } } };
    s = claim(s, 'w1');
    const to = W.systemOf('w1');
    expect(F.moveTargets(s)).toContain(to);
    expect(F.moveCost(s)).toBeGreaterThan(F.stationCost(s) * 2);
    const before = s.credits;
    s = F.moveStation(s, to);
    expect(s.credits).toBe(before - F.moveCost(withFleet()));
    expect(F.stationSystem(s)).toBeNull(); // unterwegs
    s = W.advanceWar(s, F.FLEET.move.time + 1, () => 0.99).state;
    expect(F.stationSystem(s)).toBe(to);
  });
  it('Station im System stärkt Garnisonen', () => {
    const s = withFleet();
    expect(F.stationDefMult(s, 'h1')).toBeGreaterThan(1);
    expect(F.stationDefMult(s, 'w1')).toBe(1);
  });
});

describe('Purge', () => {
  it('Schiffe und Station zerstört: Neubau günstiger und nur bis zur alten Stufe', () => {
    let s = F.buildCruiser(F.upgradeStation(withFleet()));
    const fullStation = F.stationFullCost(s);
    const fullShip = F.shipCost({ ...s, fleet: { ...s.fleet, ship: false, plans: {} }, war: { ...s.war, joined: false } });
    const p = S.purgeTransition(s, { toId: 2, now: Date.now() });
    expect(G.hasShip(p)).toBe(false);
    expect(p.fleet.cruisers).toEqual([]);
    expect(p.fleet.station).toBeNull();
    expect(F.hasStation(p)).toBe(false);
    expect(F.stationSystem(p)).toBeNull();
    expect(F.canBuildCruiser({ ...p, credits: 1e15 })).toBe(false);
    // Neubau nach Bauplan: Schiff halber Preis, Station 60 %
    let back = { ...p, zones: s.zones, credits: 1e15 };
    expect(F.shipCost(back)).toBe(Math.round(fullShip * F.FLEET.rebuild));
    expect(F.stationCost(back)).toBe(Math.round(fullStation * F.FLEET.rebuildStation));
    back = claim(W.joinWar(F.buildShip(back)), 'h1');
    expect(F.canBuildStation(back)).toBe(true);
    back = F.buildStation(back);
    // Ausbau auf die alte Stufe 2 zum halben Preis, Stufe 3 (über dem Bauplan) zum vollen Preis
    expect(F.upgradeCost(back)).toBe(Math.round(F.stationFullCost(back) * F.FLEET.upgrade[0] * F.FLEET.rebuildUpgrade));
    back = F.upgradeStation(back);
    expect(F.cruiserSlots(back)).toBe(2);
    expect(F.upgradeCost(back)).toBe(Math.round(F.stationFullCost(back) * F.FLEET.upgrade[1]));
    expect(F.fleetCutscene(back, () => false)?.id).toMatch(/station-up-2|station-rebuilt-1/);
  });
  it('Altspielstand mit beschädigter Station zählt als zerstört (Neubau nach Bauplan)', () => {
    const s = withFleet();
    const old = { ...s, fleet: { ...s.fleet, station: { ...s.fleet.station, level: 2, damaged: true } } };
    expect(F.hasStation(old)).toBe(false);
    expect(F.stationPlan(old)).toBe(2);
    expect(F.canBuildStation(old)).toBe(true);
  });
});

describe('Verteidigungsflotte', () => {
  it('Kreuzer auf besetztem Planeten stationieren: nicht mehr für Angriffe frei, Garnison +10 %', () => {
    let s = F.buildCruiser(withFleet());
    const k = s.fleet.cruisers[0];
    expect(FL.canPost(s, k.id, 'w1')).toBe(false); // nicht besetzt
    expect(FL.canPost(s, k.id, 'h1')).toBe(true);
    const before = F.stationDefMult(s, 'h1');
    s = FL.postCruiser(s, k.id, 'h1');
    expect(FL.cruiserPost(s, s.fleet.cruisers[0])).toBe('h1');
    expect(FL.defenseFleet(s, 'h1')).not.toBeNull();
    expect(F.stationDefMult(s, 'h1')).toBeCloseTo(before * F.FLEET.postGarrison);
    expect(F.canCruiserAttack(s, k.id, 'w1', 0)).toBe(false);
    s = FL.recallCruiser(s, k.id);
    expect(FL.defenseFleet(s, 'h1')).toBeNull();
  });
  it('Verlorener Planet: Stationierung verfällt', () => {
    let s = F.buildCruiser(withFleet());
    s = FL.postCruiser(s, s.fleet.cruisers[0].id, 'h1');
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, claimed: false } } } };
    expect(FL.cruiserPost(s, s.fleet.cruisers[0])).toBeNull();
    expect(FL.defenseFleet(s, 'h1')).toBeNull();
  });
  it('Angreifer werden im Orbit gestellt und kommen schwächer an', () => {
    let s = F.buildCruiser(withFleet());
    s = FL.postCruiser(s, s.fleet.cruisers[0].id, 'h1');
    const r = FL.interceptIncoming(s, { id: 1, pid: 'h1', faction: 'rust', idx: 0 }, 'andere-system', 5);
    expect(r.inc.intercepted).toBeDefined();
    if (r.inc.intercepted) expect(r.inc.defended).toBe(true);
    expect(r.state.war.spaceLog[0].kind).toBe('intercept');
  });
});

describe('Hyperion', () => {
  it('Festung auf Kepler-7 bleibt nach dem Flug nach Hyperion (Missionsplätze schrumpfen nicht)', async () => {
    const B = await import('./base.js');
    const s = F.buildShip(kepler());
    const before = B.baseLevel(s);
    const there = { ...s, location: { planet: 'p2', region: 'r1', zone: 'z1', zoneIndex: 1 } };
    expect(B.baseLevel(there)).toBe(before);
  });
  it('Rückzug in Zone 1 führt ins vorige Gebiet statt in eine Endlosschleife', () => {
    expect(G.prevRegionOf('p2', 'r1')).toEqual({ planet: 'p1', region: 'r5' });
    expect(G.prevRegionOf('p1', 'r1')).toBeNull();
    let s = F.buildShip(kepler(1));
    s = G.resetBattle({ ...s, location: { planet: 'p2', region: 'r3', zone: 'z1', zoneIndex: 1 }, zones: { ...s.zones, [G.zoneKey('p2', 'r1', 20)]: { cleared: true, kills: 1 }, [G.zoneKey('p2', 'r2', 20)]: { cleared: true, kills: 1 } } });
    for (let i = 0; i < 4000 && s.location.region === 'r3'; i++) s = G.tick(s, 1, () => 0.5).state;
    expect(s.location).toMatchObject({ planet: 'p2', region: 'r2' });
  });
});

describe('Raumschlacht vor der Landung (flotilla.js)', () => {
  const crewed = () => {
    let s = F.buildCruiser(withFleet());
    const k = F.getFleet(s).cruisers[0];
    for (const c of F.crewCandidates(s).slice(0, 3)) s = F.toggleCrew(s, k.id, c.id);
    return { s, k };
  };
  it('verlorene Orbitschlacht: Landung trotzdem, aber ohne Orbit-Vorteil, Schiffe in Reparatur, kein neuer Start', () => {
    let { s, k } = crewed();
    // Orbitalwache über h2 künstlich stark machen (befestigt)
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, h2: { ...s.war.sector.h2, fort: 3 } } } };
    const t = F.startCruiserOp(s, k.id, 'h2', 0);
    const op = F.getFleet(t).cruisers[0].op;
    expect(op).toMatchObject({ contested: true, support: F.FLEET_CONTESTED });
    expect(t.war.spaceLog[0]).toMatchObject({ won: false, pid: 'h2' });
    expect(F.canCruiserAttack(t, k.id, 'h2', 1)).toBe(false); // Kreuzer unterwegs und in Reparatur
  });
  it('Orbit UND Boden verloren: Rückflug zur Station mit Verlusten, danach wieder frei', () => {
    let { s, k } = crewed();
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, h2: { ...s.war.sector.h2, fort: 3 } } } };
    let t = F.startCruiserOp(s, k.id, 'h2', 0);
    let first = true;
    const rng = () => (first ? ((first = false), 0.999999) : 0); // Landung scheitert, dann treffen alle Verlustwürfe
    const r = W.advanceWar(t, F.getFleet(t).cruisers[0].op.left + 1, rng);
    const c = F.getFleet(r.state).cruisers[0];
    expect(c.op).toMatchObject({ kind: 'retreat', losses: true });
    expect(c.op.lost).toBeGreaterThanOrEqual(0);
    expect(r.state.war.log[0]).toMatch(/Rückzug/);
    expect(F.canCruiserAttack(r.state, k.id, 'h2', 1)).toBe(false);
    const home = W.advanceWar(r.state, c.op.total + 1, () => 0.5).state;
    expect(F.getFleet(home).cruisers[0].op).toBeNull();
  });
  it('Landung nach gewonnenem Orbit scheitert: Rückflug ohne Zusatzverluste', () => {
    const { s, k } = crewed();
    const t = F.startCruiserOp(s, k.id, 'h2', 0);
    const op = F.getFleet(t).cruisers[0].op;
    expect(op.contested).toBe(false);
    const r = W.advanceWar(t, op.left + 1, () => 0.999999);
    expect(F.getFleet(r.state).cruisers[0].op).toMatchObject({ kind: 'retreat', losses: false });
  });
  it('gewonnene Orbitschlacht: Landung mit Feuerunterstützung, Orbit geräumt', () => {
    const { s, k } = crewed();
    const t = F.startCruiserOp(s, k.id, 'h2', 0);
    const op = F.getFleet(t).cruisers[0].op;
    expect(op).toBeTruthy();
    expect(op.support).toBeGreaterThan(1);
    expect(W.attackChance(t, 'h2', 1, op.team)).toBeGreaterThanOrEqual(W.attackChance(s, 'h2', 1, op.team));
  });
});

describe('Umrüsten', () => {
  const mkState = (extra = {}) => ({ credits: 1e12, roster: [], team: [], zones: {}, war: { ...W.newWar(), joined: true, time: 5 }, fleet: { ship: true, station: { system: 's2', level: 3 }, cruisers: [{ id: 'c1', crew: [], op: null, escorts: [{ cls: 'fighter', level: 1 }, { cls: 'frigate', level: 1 }, { cls: 'bomber', level: 1 }] }] }, ...extra });
  it('Kreuzer umrüsten prüft Begleitplätze, kostet Credits und setzt den Typ', () => {
    const s = mkState();
    expect(F.retypeBlock(s, 'c1', 'battle')).toMatch(/Begleitschiffe/); // 3 Begleiter, nur 2 Plätze
    expect(F.retypeBlock(s, 'c1', 'line')).toMatch(/Schon/);
    expect(F.retypeBlock(s, 'c1', 'carrier')).toBeNull();
    const t = F.retypeCruiser(s, 'c1', 'carrier');
    expect(t.fleet.cruisers[0].type).toBe('carrier');
    expect(t.credits).toBe(s.credits - F.retypeCost(s, 'c1'));
    expect(F.retypeCost(s, 'c1')).toBeGreaterThan(0);
    expect(F.retypeCruiser(t, 'c1', 'line').fleet.cruisers[0].type).toBeUndefined();
  });
  it('Station umrüsten: Kommandoposten bringt ein Dock und Reichweite, Rückbau nur ohne Überbelegung', () => {
    const s = mkState();
    const base = F.cruiserSlots(s);
    const c = F.refocusStation(s, 'command');
    expect(F.cruiserSlots(c)).toBe(base + 1);
    expect(F.stationRange(c).length).toBeGreaterThanOrEqual(F.stationRange(s).length);
    expect(c.credits).toBe(s.credits - F.refocusCost(s));
    const full = { ...c, fleet: { ...c.fleet, cruisers: Array.from({ length: base + 1 }, (_, i) => ({ id: `k${i}`, crew: [], op: null })) } };
    expect(F.refocusBlock(full, 'standard')).toMatch(/Docks/);
    expect(F.refocusBlock(c, 'command')).toMatch(/Schon/);
    expect(F.refocusStation(c, 'standard').fleet.station.focus).toBeUndefined();
  });
  it('Alte Spielstände ohne Typ und Ausrichtung laufen als Standard', () => {
    const s = mkState();
    expect(F.stationFocusId(s)).toBe('standard');
    expect(F.stationFocusDef(s).docks).toBe(0);
  });
});
