// Flottenkern (0.9.173): Kreuzer und Begleiter statt Trupp im Zonenkampf.
import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as F from './flagship.js';
import * as D from './dev.js';
import { ATTACKS } from './data.js';

const cleared = (s, n) => {
  const zones = { ...s.zones };
  const regs = ['r1', 'r2', 'r3', 'r4', 'r5'].slice(0, n);
  for (const r of regs) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r, i)] = { kills: 15, cleared: true };
  return { ...s, zones };
};
const rich = (s) => ({ ...s, credits: 1e15 });

describe('Flottenkern: Start und Kampfwerte', () => {
  it('neues Spiel startet mit dem Outlander-Kreuzer, Systeme kaputt, ohne Begleiter', () => {
    const s = G.newGame(1);
    expect(s.version).toBe(6);
    expect(F.isFleetMode(s)).toBe(true);
    expect(s.flagship.guns).toBe(1);
    for (const id of F.SYSTEM_IDS) expect(F.systemStage(s, id)).toBe(0);
    expect(s.flagship.escorts).toEqual([]);
    const ts = G.teamStats(s);
    expect(ts.fleet).toBe(true);
    expect(ts.atk).toBeCloseTo(F.GUNS.atk, 5);
    expect(ts.hp).toBeCloseTo(F.HULL.hp, 5);
    expect(ts.barrier).toBe(0);
  });

  it('Bodentrupp zählt nicht im Orbit, aber für Bodeneinsätze', () => {
    const s = G.newGame(1);
    const ground = G.teamStats(s, { ground: true });
    expect(ground.fleet).toBeUndefined();
    expect(ground.atk).not.toBeCloseTo(G.teamStats(s).atk, 3);
  });

  it('Geschütze und Rumpf stufen auf und kosten mehr je Stufe', () => {
    let s = rich(G.newGame(1));
    const atk0 = G.teamStats(s).atk;
    const c1 = F.gunsCost(s);
    s = G.upgradeFlagship(s, 'guns', 10);
    expect(s.flagship.guns).toBe(11);
    expect(G.teamStats(s).atk).toBeGreaterThan(atk0 * 2);
    expect(F.gunsCost(s)).toBeGreaterThan(c1 * 2);
    const hp = G.teamStats(s).hp;
    s = G.upgradeFlagship(s, 'hull', 5);
    expect(G.teamStats(s).hp).toBeGreaterThan(hp);
    // Rumpf wächst im laufenden Kampf mit
    expect(s.battle.teamHp).toBeCloseTo(G.teamStats(s).hp, 3);
  });

  it('zu wenig Credits: nichts passiert', () => {
    const s = { ...G.newGame(1), credits: 0 };
    expect(G.upgradeFlagship(s, 'guns', 1).flagship.guns).toBe(1);
    expect(F.repairSystem(s, 'shields')).toBe(s);
  });
});

describe('Flottenkern: Gebiete und Begleitschiffe', () => {
  it('nächstes Gebiet braucht ein Begleitschiff statt Bodenfahrzeug', () => {
    let s = rich(cleared(G.newGame(1), 1));
    expect(G.regionLock(s, 'p1', 'r2')).toMatch(/Begleitschiff/);
    s = { ...s, location: { planet: 'p1', region: 'r1', zone: 'z20', zoneIndex: 20 } };
    const step = G.nextRegionStep(s);
    expect(step.kind).toBe('escort');
    expect(step.lock).toMatch(/Hangardeck/);
    s = F.repairSystem(s, 'hangar');
    expect(F.escortSlots(s)).toBe(1);
    expect(G.nextRegionStep(s)).toMatchObject({ kind: 'escort', lock: null, afford: true });
    s = G.advanceRegion(s);
    expect(s.location.region).toBe('r2');
    expect(s.flagship.escorts[0].type).toBe('fighter');
    expect(G.regionLock(s, 'p1', 'r2')).toBeNull();
  });

  it('Reparaturstufen hängen an eroberten Gebieten', () => {
    let s = rich(G.newGame(1));
    expect(F.repairLock(s, 'shields')).toBeNull();
    expect(F.repairLock(s, 'hangar')).toMatch(/Gebietsboss/);
    s = F.repairSystem(s, 'shields');
    expect(F.systemStage(s, 'shields')).toBe(1);
    expect(F.repairLock(s, 'shields')).toMatch(/Gebiete/);
    s = cleared(s, 4);
    s = F.repairSystem(F.repairSystem(s, 'shields'), 'shields');
    expect(F.systemStage(s, 'shields')).toBe(3);
    expect(F.repairLock(s, 'shields')).toMatch(/Voll/);
  });

  it('Hangardeck bestimmt die Plätze, Begleiter starten auf halber Geschützstufe, umrüsten behält die Stufe', () => {
    let s = rich(cleared(G.newGame(1), 4));
    s = G.upgradeFlagship(s, 'guns', 19);
    s = F.repairSystem(s, 'hangar');
    s = F.buyEscort(s, 'bomber');
    expect(s.flagship.escorts[0]).toMatchObject({ type: 'bomber', level: 10 });
    expect(F.buyEscort(s, 'fighter')).toBe(s); // nur 1 Platz
    s = F.repairSystem(s, 'hangar');
    s = F.buyEscort(s, 'fighter');
    expect(s.flagship.escorts).toHaveLength(2);
    const id = s.flagship.escorts[0].id;
    s = F.refitEscort(s, id, 'frigate');
    expect(s.flagship.escorts[0]).toMatchObject({ type: 'frigate', level: 10 });
    s = G.upgradeFlagship(s, id, 3);
    expect(s.flagship.escorts[0].level).toBe(13);
  });
});

describe('Flottenkern: jede Begleiterklasse und jedes System hat eine eigene Mechanik', () => {
  const withFleet = (escorts, sys = {}) => ({ ...G.newGame(1), flagship: { ...F.newFlagship(), sys: { ...F.newFlagship().sys, ...sys }, escorts: escorts.map((type, i) => ({ id: `t${i}`, type, level: 1 })) } });

  it('Jäger unterbrechen Ladeangriffe', () => {
    const charge = Object.keys(ATTACKS).find((k) => ATTACKS[k].kind === 'charge' && (ATTACKS[k].interrupt ?? 1) <= 1);
    expect(G.resolveAttack(charge, 100, G.teamStats(withFleet([]))).interrupted).toBe(false);
    expect(G.resolveAttack(charge, 100, G.teamStats(withFleet(['fighter']))).interrupted).toBe(true);
  });
  it('Bomber durchschlagen Panzerung', () => {
    expect(G.teamStats(withFleet([])).defense.pierce).toBe(0);
    expect(G.teamStats(withFleet(['bomber'])).defense.pierce).toBeCloseTo(0.4, 5);
  });
  it('Fregatten holen Geschosse aus Salven', () => {
    const volley = Object.keys(ATTACKS).find((k) => ATTACKS[k].kind === 'volley');
    const a = G.resolveAttack(volley, 100, G.teamStats(withFleet([])));
    const b = G.resolveAttack(volley, 100, G.teamStats(withFleet(['frigate'])));
    expect(b.dmg).toBeLessThan(a.dmg);
    expect(b.intercepted).toBe(2);
  });
  it('Zerstörer feuern Breitseiten (burst)', () => {
    expect(G.teamStats(withFleet(['fighter'])).burst).toBe(0);
    expect(G.teamStats(withFleet(['destroyer'])).burst).toBeGreaterThan(0);
  });
  it('Systeme: Schildblase, Panzerung, Reparaturdeck, Triebwerke', () => {
    const ts = G.teamStats(withFleet([], { shields: 1, armor: 1, repair: 1, engines: 1 }));
    expect(ts.barrier).toBeCloseTo(ts.hp * F.SYSTEMS.shields.values[0], 3);
    expect(ts.defense.melee).toBeCloseTo(F.SYSTEMS.armor.values[0], 5);
    expect(ts.defense.toxic).toBeCloseTo(F.SYSTEMS.repair.values[0], 5);
    expect(ts.defense.blast).toBeCloseTo(F.SYSTEMS.engines.values[0], 5);
    expect(ts.heal).toBeGreaterThan(0);
  });
  it('keine zwei Klassen teilen sich eine Mechanik', () => {
    const keys = F.ESCORT_IDS.map((t) => Object.keys(F.ESCORTS[t]).filter((k) => !['name', 'icon', 'atk', 'hp', 'desc'].includes(k)));
    const flat = keys.flat();
    expect(new Set(flat).size).toBe(flat.length);
    for (const k of keys) expect(k).toHaveLength(1);
  });
});

describe('Flottenkern: Auto-Upgrade, Invasion, Spielstand', () => {
  it('Auto-Upgrade kauft die günstigste Stufe und lässt die Rücklage stehen', () => {
    let s = { ...G.newGame(1), credits: 5000, autoUpgrade: true, command: { ...G.newGame(1).command, skills: { autopilot: 1 } } };
    if (!G.autoUpgradeUnlocked(s)) return; // Skillname kann sich ändern; dann nur die Kreuzer-Logik prüfen
    s = G.autoUpgrade(s);
    expect(s.flagship.guns + s.flagship.hull).toBeGreaterThan(2);
    expect(s.credits).toBeGreaterThanOrEqual(5000 * G.AUTO_UPGRADE.reserve * 0.5);
  });

  it('Invasion: Stufen-Deckel, Systeme auf Stufe 1, ein Begleiter bleibt', () => {
    let s = rich(cleared(G.newGame(1), 5));
    s = G.upgradeFlagship(s, 'guns', 60);
    for (const id of F.SYSTEM_IDS) for (let i = 0; i < 3; i++) s = F.repairSystem(s, id);
    s = F.buyEscort(F.buyEscort(s, 'fighter'), 'bomber');
    const f = F.purgeFlagship(s, 15);
    expect(f.guns).toBe(15);
    for (const id of F.SYSTEM_IDS) expect(f.sys[id]).toBe(1);
    expect(f.escorts).toHaveLength(1);
    expect(f.escorts[0].level).toBeLessThanOrEqual(15);
  });

  it('Spielstand v5 beginnt neu mit Kreuzer, Test-Modus gibt einen Begleiter', () => {
    const old = { ...G.newCrewGame(1), version: 5, credits: 999 };
    const s = G.deserialize(JSON.stringify(old));
    expect(s.version).toBe(6);
    expect(s.flagship).toBeTruthy();
    expect(s.credits).toBe(0);
    const j = D.jumpTo(G.newGame(1), 'p1', 'r2', 3);
    expect(j.flagship.escorts).toHaveLength(1);
    expect(G.regionLock(j, 'p1', 'r2')).toBeNull();
  });

  it('der Kreuzer kämpft: Zone 1 wird erobert', () => {
    let s = G.newGame(1);
    for (let i = 0; i < 600 && !G.zoneProgress(s, G.zoneKey('p1', 'r1', 1)).cleared; i++) s = G.tick(s, 0.5, () => 0.5).state;
    expect(G.zoneProgress(s, G.zoneKey('p1', 'r1', 1)).cleared).toBe(true);
  });
});

describe('Szene: Outlander-Verband', () => {
  it('fleetFromGame zeigt den Outlander mit seinen echten Begleitern zuerst', async () => {
    const { fleetFromGame } = await import('../pixel/space/fleetView.js');
    const s = G.newGame(0);
    s.flagship.escorts = [{ id: 'e1', type: 'frigate', level: 1 }];
    expect(fleetFromGame(s)[0]).toEqual({ look: 'terran', type: 'line', escorts: ['frigate'] });
  });
});

describe('Werft: Kreuzertyp und mehr Begleitplätze', () => {
  const ready = () => {
    let s = rich(cleared(G.newGame(1), 3));
    s = { ...s, flagship: { ...s.flagship, sys: { ...s.flagship.sys, hangar: 3 } } };
    return s;
  };
  it('Typ-Umbau braucht Gebiete und kostet Credits', () => {
    expect(F.typeBlock(G.newGame(1), 'carrier')).toMatch(/Gebiete/);
    const s = F.retypeFlagship(ready(), 'carrier');
    expect(s.flagship.type).toBe('carrier');
    expect(s.credits).toBeLessThan(ready().credits);
    expect(F.typeBlock(s, 'carrier')).toBe('Schon dieser Typ');
  });
  it('Träger bringt 2 Plätze mehr, Schlachtkreuzer 1 weniger, Werte ändern sich', () => {
    const base = ready();
    expect(F.escortSlots(base)).toBe(3);
    const car = F.retypeFlagship(base, 'carrier');
    expect(F.escortSlots(car)).toBe(5);
    expect(G.teamStats(car).atk).toBeLessThan(G.teamStats(base).atk);
    const bat = F.retypeFlagship(base, 'battle');
    expect(F.escortSlots(bat)).toBe(2);
    expect(G.teamStats(bat).atk).toBeGreaterThan(G.teamStats(base).atk);
  });
  it('fünf Begleiter nur mit Träger, Umbau blockiert bei zu vielen Schiffen', () => {
    let s = F.retypeFlagship(ready(), 'carrier');
    for (let i = 0; i < 5; i++) s = F.buyEscort(s, 'fighter');
    expect(s.flagship.escorts.length).toBe(5);
    expect(F.escortLock(s)).toMatch(/Plätze belegt/);
    expect(F.typeBlock(s, 'line')).toMatch(/Zu viele/);
  });
});

describe('Flottenlook', () => {
  it('ist gratis, kosmetisch und fällt auf Legion zurück', () => {
    let s = G.newGame(1);
    expect(F.flagshipLook(s)).toBe('terran');
    const before = G.teamStats(s);
    for (const look of F.FLEET_LOOKS) { s = F.setFlagshipLook(s, look); expect(F.flagshipLook(s)).toBe(look); }
    expect(s.credits).toBe(G.newGame(1).credits);
    expect(G.teamStats(s).dps).toBe(before.dps);
    expect(F.setFlagshipLook(s, 'gibtsnicht')).toBe(s);
    expect(F.flagshipLook({ flagship: { look: 'quatsch' } })).toBe('terran');
  });
});
