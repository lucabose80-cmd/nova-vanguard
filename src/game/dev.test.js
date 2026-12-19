import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as D from './dev.js';
import { VEHICLES, VEHICLE_MAX_LEVEL, WORLD, ZONES_PER_REGION, MARKET_SIZE } from './data.js';

describe('Test-Modus', () => {
  it('liest den Schalter aus der URL und dem Speicher', () => {
    expect(D.devEnabledFromUrl('?dev=1', null)).toBe(true);
    expect(D.devEnabledFromUrl('', '1')).toBe(true);
    expect(D.devEnabledFromUrl('?dev=0', '1')).toBe(false);
    expect(D.devEnabledFromUrl('', null)).toBe(false);
  });

  it('gibt Credits und hält sie bei unendlich', () => {
    let s = D.addCredits(G.newGame(), 1e6);
    expect(s.credits).toBe(1e6);
    s = D.topUpCredits(s);
    expect(s.credits).toBe(D.INFINITE_CREDITS);
  });

  it('springt in ein späteres Gebiet und kann dort kämpfen', () => {
    let s = D.jumpTo(G.newGame(), 'p1', 'r3', 7);
    expect(s.location).toMatchObject({ planet: 'p1', region: 'r3', zoneIndex: 7 });
    expect(G.regionCleared(s, 'p1', 'r2')).toBe(true);
    expect(G.zoneProgress(s, G.zoneKey('p1', 'r3', 6)).cleared).toBe(true);
    expect(G.zoneProgress(s, G.zoneKey('p1', 'r3', 7)).cleared).toBe(false);
    expect(G.regionLock(s, 'p1', 'r3')).toBeNull(); // Flottenkern: Begleitschiff statt Bodenfahrzeug
    expect(G.zoneUnlocked(s, 'p1', 'r3', 7)).toBe(true);
    s = G.tick(s, 1).state;
    expect(s.location.region).toBe('r3');
  });

  it('schaltet alles frei', () => {
    const s = D.unlockAll(G.newGame());
    for (const p of WORLD) for (const r of p.regions) expect(G.regionCleared(s, p.id, r.id)).toBe(true);
    expect(Object.keys(s.vehicles.owned)).toHaveLength(Object.keys(VEHICLES).length);
    expect(G.spaceUnlocked(s)).toBe(true);
  });

  it('startet sofort einen Bosskampf', () => {
    const s = D.spawnBoss(G.newGame());
    expect(s.location.zoneIndex).toBe(ZONES_PER_REGION);
    expect(s.battle.enemy.boss).toBe(true);
    const w = G.tick(D.weakenEnemy(s), 0.1).state;
    expect(w.stats.bossKills).toBe(1);
    expect(G.regionCleared(w, 'p1', 'r1')).toBe(true);
  });

  it('würfelt den Markt gratis neu und setzt Limits zurück', () => {
    let s = { ...G.newGame(), credits: 0 };
    s = { ...s, market: { ...s.market, hires: 3, rerolls: 3 } };
    const r = D.freeReroll(s);
    expect(r.credits).toBe(0);
    expect(r.market.offers).toHaveLength(MARKET_SIZE);
    expect(G.hiresLeft(r)).toBeGreaterThan(0);
    expect(D.epicMarket(s).market.offers.every((o) => o.rarity === 'epic')).toBe(true);
  });

  it('levelt Crew, gibt Fahrzeuge auf Maximum und Kaderplätze', () => {
    let s = D.levelAll(G.newGame(), 10);
    expect(s.roster[0].level).toBe(11);
    s = D.grantVehicles(s, 99);
    expect(Object.values(s.vehicles.owned).every((l) => l === VEHICLE_MAX_LEVEL)).toBe(true);
    expect(G.rosterCapacity(D.addRosterSlots(s, 10))).toBe(G.rosterCapacity(s) + 10);
  });

  it('exportiert und importiert den Spielstand', () => {
    const s = D.jumpTo(D.addCredits(G.newGame(), 500), 'p1', 'r2', 3);
    const back = D.importSave(D.exportSave(s));
    expect(back.credits).toBe(500);
    expect(back.location.region).toBe('r2');
    expect(D.importSave('kaputt')).toBeNull();
  });
});

describe('Test-Freischaltungen zurücknehmen', () => {
  it('entfernt Krieg und Gratis-Raumschiff, solange Kepler-7 nicht erobert ist', () => {
    const s = D.warUnlock(G.newGame(1));
    expect(G.hasShip(s)).toBe(true);
    const out = D.stripTestUnlocks(s);
    expect(out.war.joined).toBe(false);
    expect(out.war.forceUnlock).toBeUndefined();
    expect(G.hasShip(out)).toBe(false);
    const fresh = G.newGame(1);
    expect(D.stripTestUnlocks(fresh)).toBe(fresh);
  });
});
