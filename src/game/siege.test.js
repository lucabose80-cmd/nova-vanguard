import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import * as F from './fleet.js';
import * as FL from './flotilla.js';
import * as S from './season.js';
import * as X from './siege.js';
import { WORLD } from './data.js';
import { PLAYER } from './warData.js';

function kepler(level = 200) {
  const s = G.newGame();
  const zones = {};
  for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
  const roster = Array.from({ length: 12 }, (_, i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'hunter'][i % 5], 'rare'), level }));
  return { ...s, zones, roster, team: roster.slice(0, 4).map((c) => c.id), credits: 1e15 };
}
const claim = (s, pid) => {
  const sp = s.war.sector[pid];
  return { ...s, war: { ...s.war, sector: { ...s.war.sector, [pid]: { ...sp, owners: sp.owners.map(() => PLAYER), hq: PLAYER, claimed: true } } } };
};
/** Station Stufe 3 mit drei Kreuzern, alle mit Crew, Sprungpunkt nach Vesta offen, Spielerkämpfe offen. */
function fleet3() {
  let s = W.joinWar(F.buildShip(kepler()));
  s = claim(s, 'h1');
  s = F.buildStation(s);
  s = F.upgradeStation(F.upgradeStation(s));
  s = { ...s, war: { ...s.war, jumps: { j1: { kind: 'gate', owner: PLAYER } } } };
  for (let i = 0; i < 3; i++) s = F.buildCruiser(s);
  const cands = F.crewCandidates(s);
  F.getFleet(s).cruisers.forEach((k, i) => { cands.slice(i * 3, i * 3 + 3).forEach((c) => { s = F.toggleCrew(s, k.id, c.id); }); });
  // Funkstille vorbei: Spielerkämpfe offen
  while (!S.pvpOpen(s)) s = S.devNextPhase(s);
  return s;
}
const ids = (s) => F.getFleet(s).cruisers.map((c) => c.id);

describe('Wrack der Station', () => {
  it('Purge lässt ein Wrack an der alten Position, Neubau räumt es weg', () => {
    let s = fleet3();
    s = { ...s, fleet: { ...s.fleet, station: { ...s.fleet.station, system: 's2' } } };
    const purged = { ...s, fleet: F.purgeFleet(s) };
    expect(F.hasStation(purged)).toBe(false);
    expect(F.stationWreck(purged)).toMatchObject({ system: 's2', level: 3 });
    const m = X.markersBySystem(purged);
    expect(m.s2.wreck).toBeTruthy();
    // Neubau: s2 gehört nichts mehr, also im Heimatsystem; das Wrack ist weg
    const t = F.buildStation({ ...purged, credits: 1e15, war: W.getWar(claim(purged, 'h1')) });
    expect(F.hasStation(t)).toBe(true);
    expect(F.stationWreck(t)).toBeNull();
    expect(X.markersBySystem(t).s2?.wreck ?? null).toBeNull();
  });
  it('Neubau am Wrack, wenn dort noch ein Planet dir gehört', () => {
    let s = fleet3();
    s = claim(s, 'w1');
    s = { ...s, fleet: { ...s.fleet, station: { ...s.fleet.station, system: 's2' } } };
    const purged = { ...s, fleet: F.purgeFleet(s) };
    expect(F.rebuildSystem(purged)).toBe('s2');
  });
});

describe('Karte zeigt Stationen und Flotten vorab', () => {
  it('eigene Station, stationierter Kreuzer und Rivalen-Stationen sind als Marker da', () => {
    let s = fleet3();
    s = claim(s, 'h1');
    s = FL.postCruiser(s, ids(s)[0], 'h1');
    const m = X.markersBySystem(s);
    expect(m.s1.station).toMatchObject({ kind: 'station', level: 3 });
    expect(m.s1.own).toBeTruthy();
    expect(Object.values(m).reduce((n, x) => n + x.rivals.length, 0)).toBe(X.RIVALS.length);
    expect(X.markersByPlanet(s).h1.some((x) => x.posted)).toBe(true);
    expect(X.markersByPlanet(s).w2.find((m) => m.kind === 'rival')).toMatchObject({ kind: 'rival', icon: '🦅' });
  });
});

describe('Koordinierte Flottenangriffe auf Rivalen-Stationen', () => {
  it('braucht zwei Kreuzer, Reichweite, offene Spielerkämpfe', () => {
    const s = fleet3();
    const [a, b] = ids(s);
    expect(X.siegePreview(s, 'r1', [a]).reason).toMatch(/Mindestens 2/);
    expect(X.siegePreview(s, 'r3', [a, b]).reason).toMatch(/reichweite/i);
    const calm = { ...s, season: { ...s.season, skew: -3 * 864e5 } };
    if (!S.pvpOpen(calm)) expect(X.siegePreview(calm, 'r1', [a, b]).reason).toMatch(/ruhen/);
    expect(X.siegePreview(s, 'r1', [a, b]).reason).toBeNull();
  });
  it('Boni und Mali sind sichtbar: Koordination, Mischverband, Fernflug, Stationsabwehr', () => {
    const s = fleet3();
    const p3 = X.siegePreview(s, 'r1', ids(s)).mods.list.map((m) => m.id);
    expect(p3).toEqual(expect.arrayContaining(['coord', 'supply', 'far', 'towers']));
    const two = X.siegeMods(s, 'r1', ids(s).slice(0, 2));
    const three = X.siegeMods(s, 'r1', ids(s));
    expect(three.atk).toBeGreaterThanOrEqual(two.atk);
    expect(three.list.some((m) => m.good)).toBe(true);
    expect(three.list.some((m) => !m.good)).toBe(true);
  });
  it('Angriff: Kreuzer fliegen gemeinsam an, Auflösung nach Anflug, Beute oder Rückzug', () => {
    const s = fleet3();
    const cids = ids(s);
    expect(X.canSiege(s, 'r1', cids)).toBe(true);
    const t = X.startSiege(s, 'r1', cids);
    expect(F.getFleet(t).cruisers.every((c) => c.op?.kind === 'siege')).toBe(true);
    const mid = W.advanceWar(t, 60, () => 0.5).state;
    expect(F.getFleet(mid).cruisers.every((c) => c.op?.kind === 'siege')).toBe(true);
    const r = W.advanceWar(mid, X.siegeTravel(s, 'r1'), () => 0.5);
    expect(r.state.war.spaceLog[0].kind).toBe('siege');
    const sg = r.state.siege;
    expect(sg.rivals.r1.alert).toBeGreaterThan(r.state.war.time);
    if (sg.rivals.r1.down) {
      expect(r.state.credits).toBeGreaterThan(mid.credits);
      expect(X.rivalDown(r.state, 'r1')).toBe(true);
      expect(X.mapMarkers(r.state).find((m) => m.rid === 'r1').kind).toBe('rivalwreck');
      expect(X.siegePreview(r.state, 'r1', cids).reason).toMatch(/Wrack/);
      expect(X.morale(r.state)).toBe(1);
    } else {
      expect(F.getFleet(r.state).cruisers.some((c) => c.op?.kind === 'retreat')).toBe(true);
      expect(X.morale(r.state)).toBe(-1);
    }
  });
  it('Niederlage: alle Kreuzer fliegen zurück, danach wieder einsatzbereit', () => {
    let s = fleet3();
    // schwache Kreuzer ohne Begleitschiffe
    s = { ...s, fleet: { ...s.fleet, cruisers: F.getFleet(s).cruisers.map((c) => ({ ...c, escorts: [] })) } };
    const cids = ids(s);
    const rv = X.rivalDef('r1');
    const old = rv.mult;
    rv.mult = 3; // übermächtiger Rivale
    let r;
    try {
      const t = X.startSiege(s, 'r1', cids);
      r = W.advanceWar(t, X.siegeTravel(s, 'r1') + 1, () => 0.5);
    } finally { rv.mult = old; }
    const cr = F.getFleet(r.state).cruisers;
    expect(cr.every((c) => c.op?.kind === 'retreat')).toBe(true);
    expect(X.morale(r.state)).toBeLessThan(0);
    const back = W.advanceWar(r.state, 3600, () => 0.5).state;
    expect(F.getFleet(back).cruisers.every((c) => !c.op)).toBe(true);
  });
  it('retreatCruiser: Verluste je nach Wurf, Rückflug dauert FLEET.retreat.time', () => {
    const s = fleet3();
    const k = F.getFleet(s).cruisers[0];
    const hit = X.retreatCruiser(k, 0, { pid: 'h2', losses: true, rng: () => 0 });
    expect(hit.op.lost).toBeGreaterThan(0);
    expect(hit.escorts.every((e) => e.repair > 0)).toBe(true);
    const safe = X.retreatCruiser(k, 0, { pid: 'h2', losses: true, rng: () => 0.99 });
    expect(safe.op.lost).toBe(0);
    expect(safe.op.total).toBeGreaterThanOrEqual(300);
  });
  it('70-%-Regel: zu schwache Rivalen sind geschützt', () => {
    const s = fleet3();
    const r = X.rivalDef('r1');
    const weak = { ...s };
    // Rivale stark abgesenkt
    const old = r.mult;
    r.mult = 0.2;
    try { expect(X.siegePreview(weak, 'r1', ids(s)).reason).toMatch(/zu schwach/); } finally { r.mult = old; }
  });
  it('Alarmbereitschaft nach einem Angriff wird als Malus gezeigt', () => {
    const s = fleet3();
    const t = { ...s, siege: { rivals: { r1: { alert: 1e9 } }, morale: { v: 0, until: 0 } } };
    expect(X.siegeMods(t, 'r1', ids(s)).list.some((m) => m.id === 'alert')).toBe(true);
  });
});

describe('Flaggschiff mit Begleitflotte', () => {
  it('hat eine eigene Flotte, rüstet auf und verträgt Kauf/Reparatur wie ein Kreuzer', () => {
    let s = fleet3();
    const fl = FL.getFlagship(s);
    expect(fl).toBeTruthy();
    expect(FL.cruiserLevel(fl)).toBe(FL.FLAG.baseLevel);
    expect(FL.escortsOf(fl).length).toBe(2);
    s = FL.buildEscort(s, FL.FLAG_ID, 'bomber');
    expect(FL.escortsOf(FL.findCruiser(s, FL.FLAG_ID)).length).toBe(3);
    s = FL.upgradeEscort(s, FL.FLAG_ID, 0);
    expect(FL.escortsOf(FL.findCruiser(s, FL.FLAG_ID))[0].level).toBe(2);
    s = FL.upgradeCruiser(s, FL.FLAG_ID);
    expect(FL.cruiserLevel(FL.findCruiser(s, FL.FLAG_ID))).toBe(FL.FLAG.baseLevel + 1);
    expect(F.getFleet(s).cruisers.length).toBe(3); // Kreuzerliste unberührt
  });
  it('nimmt an einem koordinierten Angriff teil und kehrt danach frei zurück', () => {
    const s = fleet3();
    const cids = [FL.FLAG_ID, ids(s)[0]];
    expect(X.readyCruisers(s).some((c) => c.id === FL.FLAG_ID)).toBe(true);
    expect(X.canSiege(s, 'r1', cids)).toBe(true);
    const t = X.startSiege(s, 'r1', cids);
    expect(t.fleet.flag.op.kind).toBe('siege');
    expect(W.canAttack(t, 'h1', 0)).toBe(false); // Flaggschiff gebunden
    const r = W.advanceWar(t, X.siegeTravel(s, 'r1') + 1, () => 0.5);
    expect(r.state.war.spaceLog[0].kind).toBe('siege');
    const op = r.state.fleet.flag.op;
    if (op) expect(op.kind).toBe('retreat');
    const back = W.advanceWar(r.state, 3600, () => 0.5).state;
    expect(back.fleet.flag.op ?? null).toBeNull();
  });
  it('Purge zerstört das Flaggschiff samt Begleitflotte', () => {
    const s = fleet3();
    const t = { ...s, fleet: F.purgeFleet(s) };
    expect(FL.hasFlagship({ ...t, war: { ...t.war, joined: false } })).toBe(false);
    expect(t.fleet.flag).toBeUndefined();
  });
});

describe('Rivalen in den neuen Systemen', () => {
  it('stehen auf erzeugten Planeten und decken eine Kurve von schwach bis stark ab', () => {
    const s = fleet3();
    const ms = X.RIVALS.map((r) => r.mult);
    expect(ms.filter((m) => m < 1).length).toBeGreaterThanOrEqual(2);
    for (const r of X.RIVALS) expect(X.rivalSystem(r)).toBeTruthy();
    expect(X.rivalFleet(s, 'r4').ships.length).toBe(3);
  });
});
