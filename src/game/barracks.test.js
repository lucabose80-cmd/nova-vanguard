// Kaserne und Kompanien (0.9.174)
import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as B from './barracks.js';

const cleared = (s, n) => {
  const zones = { ...s.zones };
  for (const r of ['r1', 'r2', 'r3', 'r4', 'r5'].slice(0, n)) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r, i)] = { kills: 15, cleared: true };
  return { ...s, zones };
};
const rich = (s) => ({ ...s, credits: 1e15 });
const later = (s, ms) => ({ ...s, lastTick: s.lastTick + ms });

describe('Kaserne', () => {
  it('braucht den ersten eroberten Gebietsboss', () => {
    const s = rich(G.newGame(1000));
    expect(B.kaserneLock(s)).toMatch(/Gebietsboss/);
    expect(B.upgradeKaserne(s)).toBe(s);
    const b = B.upgradeKaserne(cleared(s, 1));
    expect(B.barracksLevel(b)).toBe(1);
    expect(b.credits).toBeLessThan(s.credits);
  });

  it('Ausbau nur mit genug Gebieten, höchstens Stufe 3', () => {
    let s = rich(cleared(G.newGame(1000), 5));
    for (let i = 0; i < 5; i++) s = B.upgradeKaserne(s);
    expect(B.barracksLevel(s)).toBe(3);
    expect(B.kaserneLock(s)).toBe('Voll ausgebaut');
    expect(B.slotCount(s)).toBe(8);
  });

  it('Kompanien trainieren dauert, Ausbildungsplätze und Typen sind gestuft', () => {
    let s = B.upgradeKaserne(rich(cleared(G.newGame(1000), 1)));
    expect(B.trainLock(s, 'armor')).toMatch(/Stufe 2/);
    expect(B.trainLock(s, 'assault', 'terran')).toMatch(/ab Kaserne Stufe 2/);
    s = B.trainCompany(s, 'assault');
    expect(B.companies(s)).toHaveLength(1);
    expect(B.readyCompanies(s)).toHaveLength(0);
    expect(B.trainLock(s, 'shield')).toMatch(/Ausbildungspl/);
    s = later(s, B.trainTime());
    expect(B.readyCompanies(s)).toHaveLength(1);
    s = B.trainCompany(s, 'shield');
    expect(B.companies(s)).toHaveLength(2);
  });

  it('Kaserne voll: nicht mehr Kompanien als Plätze', () => {
    let s = B.upgradeKaserne(rich(cleared(G.newGame(1000), 1)));
    for (let i = 0; i < B.slotCount(s); i++) { s = B.trainCompany(s, 'assault'); s = later(s, B.TRAIN.ms); }
    expect(B.companies(s)).toHaveLength(3);
    expect(B.trainLock(s, 'assault')).toMatch(/voll/);
  });

  it('Sofort-fertig kostet Credits und beendet die Ausbildung', () => {
    let s = B.trainCompany(B.upgradeKaserne(rich(cleared(G.newGame(1000), 1))), 'medic');
    const id = B.companies(s)[0].id;
    const cost = B.rushCost(s, id);
    expect(cost).toBeGreaterThan(0);
    s = B.rushCompany(s, id);
    expect(B.readyCompanies(s)).toHaveLength(1);
    expect(B.rushCost(s, id)).toBeNull();
  });

  it('Stufen erhöhen die Wirkung, erst nach der Ausbildung', () => {
    let s = B.trainCompany(B.upgradeKaserne(rich(cleared(G.newGame(1000), 1))), 'assault');
    const id = B.companies(s)[0].id;
    expect(B.canLevel(s, id)).toBe(false);
    s = later(s, B.TRAIN.ms);
    const v1 = B.companyEffect(B.companies(s)[0]).value;
    s = B.levelCompany(s, id);
    expect(B.companyEffect(B.companies(s)[0]).value).toBeGreaterThan(v1);
  });

  it('jede Kompanie hat einen eigenen Effektschlüssel (keine Doppelungen)', () => {
    const keys = B.COMPANY_IDS.map((t) => B.COMPANIES[t].key);
    expect(new Set(keys).size).toBe(8);
  });

  it('Fraktions-Kompanie bekommt Konterbonus gegen die im Ring unterlegene Fraktion', () => {
    expect(B.counterOrigin('terran')).toBe('xeno');
    let s = rich(cleared(G.newGame(1000), 3));
    s = B.upgradeKaserne(B.upgradeKaserne(s));
    s = B.trainCompany(s, 'assault', 'terran');
    s = later(s, B.trainTime('terran'));
    const eff = B.landingEffects(s, B.companies(s));
    expect(eff.assault).toBeGreaterThan(0);
    expect(eff.counter.xeno).toBeGreaterThan(0);
  });

  it('Laden in Landungsträger: Kapazität, Ausladen', () => {
    let s = rich(cleared(G.newGame(1000), 1));
    s = B.upgradeKaserne(s);
    s = B.trainCompany(s, 'assault');
    const id = B.companies(s)[0].id;
    expect(B.loadLock(s, id, 'c1', 2)).toMatch(/Ausbildung/);
    s = later(s, B.TRAIN.ms);
    s = B.loadCompany(s, id, 'c1', 1);
    expect(B.loadedIn(s, 'c1')).toHaveLength(1);
    expect(B.unloaded(s)).toHaveLength(0);
    s = B.trainCompany(s, 'shield');
    s = later(s, B.TRAIN.ms);
    const id2 = B.companies(s)[1].id;
    expect(B.loadLock(s, id2, 'c1', 1)).toBe('Träger voll');
    s = B.unloadCompany(s, id);
    expect(B.loadedIn(s, 'c1')).toHaveLength(0);
  });

  it('alte Spielstände ohne Kaserne bleiben gültig, Entlassen und Invasion', () => {
    const s = G.newGame(1000);
    expect(B.getBarracks(s).level).toBe(0);
    let t = B.trainCompany(B.upgradeKaserne(rich(cleared(s, 1))), 'assault');
    t = later(t, B.TRAIN.ms);
    t = B.levelCompany(t, B.companies(t)[0].id);
    const p = B.purgeBarracks(t);
    expect(p.level).toBe(1);
    expect(p.companies[0].level).toBe(1);
    expect(B.dismissCompany(t, B.companies(t)[0].id).barracks.companies).toHaveLength(0);
  });
});
