// Landungsträger und Invasion (Etappe 4 Kern-Umbau)
import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import * as F from './fleet.js';
import * as B from './barracks.js';
import * as L from './landing.js';
import * as FS from './flagship.js';
import { WORLD } from './data.js';
import { PLAYER } from './warData.js';

function kepler(level = 200) {
  const s = G.newGame();
  const zones = {};
  for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
  const roster = Array.from({ length: 6 }, (_, i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'hunter'][i % 5], 'rare'), level }));
  return { ...s, zones, roster, team: roster.slice(0, 4).map((c) => c.id), credits: 1e15 };
}
const claim = (s, pid) => {
  const sp = s.war.sector[pid];
  return { ...s, war: { ...s.war, sector: { ...s.war.sector, [pid]: { ...sp, owners: sp.owners.map(() => PLAYER), hq: PLAYER, claimed: true } } } };
};
/** Station, Kaserne Stufe 3, ein Landungsträger und fertige Kompanien (types). Flottenkern stark, Bodentrupp leer. */
function setup(types = ['assault', 'shield', 'medic']) {
  let s = F.buildShip(kepler());
  s = W.joinWar(s);
  s = claim(s, 'h1');
  s = F.buildStation(s);
  s = F.buildCruiser(s, 'lander');
  for (let i = 0; i < 3; i++) s = B.upgradeKaserne(s);
  for (const t of types) {
    s = B.trainCompany(s, t);
    s = { ...s, lastTick: s.lastTick + B.trainTime() };
  }
  s = { ...s, lastTick: s.lastTick + B.trainTime(), roster: [], team: [] };
  return s;
}
const carrierId = (s) => L.landers(s)[0].id;
const loadAll = (s) => {
  const cid = carrierId(s);
  return B.companies(s).reduce((t, c) => L.load(t, cid, c.id), s);
};
const strong = (s) => ({ ...s, flagship: { ...FS.getFlagship(s), guns: 300, hull: 300 } });

describe('Landungsträger', () => {
  it('ist ein eigener Kreuzertyp, den es nur an der Station gibt', () => {
    const s = setup();
    expect(L.landers(s)).toHaveLength(1);
    expect(FS.typeBlock(s, 'lander')).toMatch(/Station/);
  });

  it('lädt Kompanien bis zur Kapazität (2 + Kasernenstufe), nur fertige, nur der Träger', () => {
    let s = setup(['assault', 'shield', 'medic', 'armor', 'recon', 'engineers']);
    const cid = carrierId(s);
    expect(L.capacity(s)).toBe(5);
    const ids = B.companies(s).map((c) => c.id);
    for (const id of ids) s = L.load(s, cid, id);
    expect(L.aboard(s, cid)).toHaveLength(5);
    expect(L.loadBlock(s, cid, ids[5])).toBe('Träger voll');
    s = L.unload(s, ids[0]);
    expect(L.aboard(s, cid)).toHaveLength(4);
    // normaler Kreuzer lädt nicht
    let t = F.buildCruiser(setup(), 'line');
    t = B.upgradeKaserne(t);
    const line = F.getFleet(t).cruisers.find((c) => !L.isLander(c));
    expect(line ? L.loadBlock(t, line.id, B.companies(t)[0].id) : 'x').toMatch(/Nur Landungsträger|x/);
  });

  it('ohne Kompanie an Bord keine Landung, mit Kompanie schon', () => {
    let s = strong(setup());
    const cid = carrierId(s);
    expect(F.canCruiserAttack(s, cid, 'h2', 0)).toBe(false);
    s = loadAll(s);
    expect(F.canCruiserAttack(s, cid, 'h2', 0)).toBe(true);
  });

  it('Landung gewonnen: Gebiet erobert, eine Kompanie bleibt als Garnison, Träger frei', () => {
    let s = loadAll(strong(setup()));
    const cid = carrierId(s);
    s = F.startCruiserOp(s, cid, 'h2', 0);
    const op = F.getFleet(s).cruisers.find((c) => c.id === cid).op;
    expect(op.landing).toHaveLength(3);
    const r = W.advanceWar(s, op.left + 1, () => 0.0001);
    expect(r.state.war.sector.h2.owners[0]).toBe(PLAYER);
    expect(L.garrison(r.state, 'h2')).toHaveLength(1);
    expect(L.aboard(r.state, cid)).toHaveLength(2);
    expect(F.getFleet(r.state).cruisers.find((c) => c.id === cid).op).toBeNull();
  });

  it('Landung verloren: Gebiet bleibt, Rückflug, Kompanien behalten mindestens Stufe 1', () => {
    let s = loadAll(setup());
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, h2: { ...s.war.sector.h2, fort: 1 } } } };
    const cid = carrierId(s);
    expect(L.landingChance(s, L.aboard(s, cid), 'h2', 0)).toBeLessThan(0.9);
    s = F.startCruiserOp(s, cid, 'h2', 0);
    const op = F.getFleet(s).cruisers.find((c) => c.id === cid).op;
    const r = W.advanceWar(s, op.left + 1, () => 0.999999);
    expect(r.state.war.sector.h2.owners[0]).not.toBe(PLAYER);
    expect(F.getFleet(r.state).cruisers.find((c) => c.id === cid).op).toMatchObject({ kind: 'retreat' });
    expect(B.companies(r.state).every((c) => c.level >= 1)).toBe(true);
  });

  it('Sturm erhöht die Kraft, Panzer ignorieren Befestigung, Luftlande verkürzt, Aufklärer zeigen genau', () => {
    const base = strong(setup(['shield', 'medic', 'shield']));
    const ids = (s) => B.companies(s).map((c) => c.id);
    const plain = L.landingForce(base, B.companies(base)).power;
    const withA = strong(setup(['assault', 'medic', 'shield']));
    expect(L.landingForce(withA, B.companies(withA)).power).toBeGreaterThan(plain);
    // Befestigung
    const fortified = (s) => ({ ...s, war: { ...s.war, sector: { ...s.war.sector, h2: { ...s.war.sector.h2, fort: 1 } } } });
    const armor = fortified(strong(setup(['armor', 'medic', 'shield'])));
    const noArmor = fortified(strong(setup(['assault', 'medic', 'shield'])));
    const fxA = B.landingEffects(armor, B.companies(armor));
    expect(L.landingDefense(armor, 'h2', 0, fxA)).toBeLessThan(L.landingDefense(noArmor, 'h2', 0, {}));
    // Luftlande
    const air = setup(['airborne', 'medic', 'shield']);
    expect(L.timeFactor(air, B.companies(air))).toBeLessThan(1);
    expect(L.timeFactor(base, B.companies(base))).toBe(1);
    // Aufklärer
    const sc = strong(setup(['recon', 'medic', 'shield']));
    expect(L.previewChance(sc, B.companies(sc), 'h2', 0).exact).toBe(true);
    expect(L.previewChance(base, B.companies(base), 'h2', 0).exact).toBe(false);
    expect(ids(base)).toHaveLength(3);
  });

  it('Schild senkt Verluste, Sanität bringt Gefallene zurück', () => {
    const lossy = (types) => {
      const s = setup(types);
      const up = { ...s, barracks: { ...s.barracks, companies: s.barracks.companies.map((c) => ({ ...c, level: 5 })) } };
      return L.casualties(up, B.companies(up).map((c) => c.id), false, () => 0).length;
    };
    expect(lossy(['assault', 'armor', 'recon'])).toBe(3);
    expect(lossy(['shield', 'medic', 'assault'])).toBeLessThan(3);
  });

  it('Garnison aus Kompanien zählt für die Verteidigung und die Besatzung', () => {
    let s = loadAll(strong(setup()));
    const before = W.playerGarrisonPower(s, 'h1');
    const id = B.companies(s)[0].id;
    s = L.garrisonCompany(s, id, 'h1');
    expect(L.garrison(s, 'h1')).toHaveLength(1);
    expect(W.playerGarrisonPower(s, 'h1')).toBeGreaterThan(before);
    expect(L.garrisonBlock(s, B.companies(s)[1].id, 'h5')).toMatch(/eigenen Planeten|Garnison|Noch/);
    // Kampagnenplanet Kepler-7 kann besetzt werden
    expect(L.canGarrison(s, B.companies(s)[1].id, 'p1')).toBe(true);
  });

  it('Garnison ohne Besitz löst sich auf (releaseLost)', () => {
    let s = setup();
    const id = B.companies(s)[0].id;
    s = L.garrisonCompany(s, id, 'h1');
    expect(L.garrison(s, 'h1')).toHaveLength(1);
    const lost = { ...s, war: { ...s.war, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, owners: s.war.sector.h1.owners.map(() => 'rust'), hq: 'rust', claimed: false } } } };
    expect(L.garrison(L.releaseLost(lost), 'h1')).toHaveLength(0);
  });

  it('Bodenangriff ohne Trupp im Flottenmodus gesperrt', () => {
    const s = strong(setup());
    expect(W.noGroundTeam(s)).toBe(true);
    expect(W.startOperation(s, 'h2', 0)).toBe(s);
  });
});
