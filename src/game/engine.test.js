import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { MAX_ARMOR, WORLD, ENEMY_TYPES, ATTACKS } from './data.js';
import * as F from './flagship.js';

const run = (s, seconds, dt = 0.1) => {
  for (let t = 0; t < seconds; t += dt) s = G.tick(s, dt).state;
  return s;
};
const SEASON_START = Date.UTC(2026, 11, 7); // Saisonbeginn: keine Frontzulage, kein Sockel (catchup.js)

describe('engine', () => {
  it('startet als Outlander-Kreuzer ohne Soldaten', () => {
    const s = G.newGame();
    expect(s.flagship).toBeDefined();
    expect(s.roster).toBeUndefined();
    expect(s.team).toBeUndefined();
    expect(s.market).toBeUndefined();
    expect(s.version).toBe(G.SAVE_VERSION);
    expect(s.credits).toBe(0);
  });

  it('besiegt Gegner und verdient Credits', () => {
    const s = run(G.newGame(), 30);
    expect(s.stats.kills).toBeGreaterThan(0);
    expect(s.credits).toBeGreaterThan(0);
  });

  it('Kreuzerwerte sind endlich und wachsen mit Geschützen und Rumpf', () => {
    const s = G.newGame(SEASON_START);
    const ts = G.teamStats(s);
    for (const k of ['atk', 'bossAtk', 'hp', 'heal', 'armor', 'creditMult']) expect(Number.isFinite(ts[k])).toBe(true);
    const up = G.upgradeFlagship({ ...s, credits: 1e9 }, 'guns', 5);
    expect(G.teamStats(up).atk).toBeGreaterThan(ts.atk);
    const hull = G.upgradeFlagship({ ...s, credits: 1e9 }, 'hull', 5);
    expect(G.teamStats(hull).hp).toBeGreaterThan(ts.hp);
    expect(G.teamStats(s).armor).toBeLessThanOrEqual(MAX_ARMOR);
  });

  it('Spielstand mit alter Version wird übernommen: Soldaten, Markt und Fahrzeuge fallen weg', () => {
    const s = G.newGame(SEASON_START);
    const old = { ...s, version: 6, roster: [{ id: 'c1', level: 5 }], team: ['c1'], market: { offers: [] }, vehicles: { owned: {}, active: null }, autoUpgradeTarget: 'both', account: { ...s.account, memorial: [{ name: 'X' }] }, war: { ...s.war, garrisons: { p2: ['c1'] } } };
    const loaded = G.migrate(JSON.parse(JSON.stringify(old)));
    expect(loaded.version).toBe(G.SAVE_VERSION);
    for (const k of ['roster', 'team', 'market', 'vehicles', 'autoUpgradeTarget']) expect(loaded[k]).toBeUndefined();
    expect(loaded.account.memorial).toBeUndefined();
    expect(loaded.war.garrisons ?? {}).toEqual({});
    expect(loaded.flagship).toBeDefined();
  });

  it('Spielstand v3 (alte Zone z1) wird zu einem frischen Spiel mit Dauerfortschritt', () => {
    const s = G.newGame(SEASON_START);
    const old = { version: 3, credits: 5, location: { planet: 'p1', region: 'r1', zone: 'z1' }, zones: { z1: { kills: 15, cleared: true } }, stats: { kills: 99, bossKills: 2 }, command: s.command };
    const loaded = G.migrate(JSON.parse(JSON.stringify(old)));
    expect(loaded.version).toBe(G.SAVE_VERSION);
    expect(loaded.flagship).toBeDefined();
    expect(loaded.location.zoneIndex).toBe(1);
    expect(loaded.stats.kills).toBe(99);
  });

  it('Zone wird nach allen Wellen erobert, es geht automatisch weiter', () => {
    let s = G.newGame();
    s = { ...s, zones: { 'p1-r1-z1': { kills: 14, cleared: false } } };
    s = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, hp: 0.01 } } };
    const r = G.tick(s, 0.1);
    expect(r.events.zoneCleared).toBe(true);
    expect(r.state.location.zoneIndex).toBe(2);
    expect(G.zoneProgress(r.state, 'p1-r1-z1').cleared).toBe(true);
  });

  it('Gebietsboss nur in Zone 20 nach allen Wellen', () => {
    let s = G.newGame();
    expect(G.canChallengeBoss(s)).toBe(false);
    const zones = Object.fromEntries(Array.from({ length: 19 }, (_, i) => [G.zoneKey('p1', 'r1', i + 1), { kills: 10, cleared: true }]));
    s = G.travel({ ...s, zones }, 'p1', 'r1', 20);
    expect(G.currentZone(s).boss.name).toBe('Kriegsherr Varok');
    expect(G.canChallengeBoss(s)).toBe(false);
    s = { ...s, zones: { ...s.zones, 'p1-r1-z20': { kills: 15, cleared: false } } };
    s = G.challengeBoss(s);
    expect(s.battle.enemy.boss).toBe(true);
    s = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, hp: 0.01 } } };
    s = G.tick(s, 0.1).state;
    expect(G.regionCleared(s, 'p1', 'r1')).toBe(true);
  });

  it('Offline-Fortschritt ist begrenzt und bringt Credits', () => {
    const { summary } = G.simulateOffline(G.newGame(), 100 * 3600);
    expect(summary.seconds).toBe(G.OFFLINE_CAP);
    expect(summary.credits).toBeGreaterThan(0);
  }, 60000);

  it('Speichern und Laden ergibt denselben Zustand', () => {
    const s = run(G.newGame(), 5);
    expect(G.deserialize(G.serialize(s))).toEqual(s);
    expect(G.deserialize('kaputt')).toBeNull();
  });
});

describe('Welt', () => {
  it('jedes Gebiet hat 20 Zonen mit 4 Abschnitten und Gegnern, die stärker werden', () => {
    for (const p of WORLD) for (const r of p.regions) {
      expect(r.sections).toHaveLength(4);
      for (const sec of r.sections) expect(ENEMY_TYPES[sec.enemy]).toBeDefined();
    }
    const z1 = G.zoneInfo('p1', 'r1', 1);
    const z6 = G.zoneInfo('p1', 'r1', 6);
    const z20 = G.zoneInfo('p1', 'r1', 20);
    expect(z1.section).toBe(0);
    expect(z6.section).toBe(1);
    expect(z6.enemy.sprite).not.toBe(z1.enemy.sprite);
    expect(z20.boss).not.toBeNull();
    expect(z1.boss).toBeNull();
    expect(G.zoneInfo('p1', 'r2', 1).enemy.hp).toBeGreaterThan(G.zoneInfo('p1', 'r1', 1).enemy.hp);
  });

  it('nächstes Gebiet braucht Gebietsboss und ein Begleitschiff', () => {
    let s = G.newGame();
    expect(G.regionLock(s, 'p1', 'r2')).toMatch(/Gebietsboss/);
    s = { ...s, zones: { [G.zoneKey('p1', 'r1', 20)]: { kills: 10, cleared: true } }, credits: 1e6 };
    expect(G.regionLock(s, 'p1', 'r2')).toMatch(/Begleit/);
    expect(G.travel(s, 'p1', 'r2', 1)).toBe(s);
    s = F.repairSystem(s, 'hangar');
    s = F.buyEscort(s, 'fighter');
    expect(G.regionLock(s, 'p1', 'r2')).toBeNull();
    s = G.travel(s, 'p1', 'r2', 1);
    expect(s.location).toEqual({ planet: 'p1', region: 'r2', zone: 'z1', zoneIndex: 1 });
    expect(G.travel(s, 'p1', 'r2', 3)).toBe(s); // Zone 2 noch nicht erobert
  });

  it('weitere Planeten erst nach dem ganzen Planeten (Raumschiffe)', () => {
    const s = G.newGame();
    expect(G.spaceUnlocked(s)).toBe(false);
    expect(G.regionLock(s, 'p2', 'r1')).toMatch(/Kepler-7/);
    const all = Object.fromEntries(WORLD[0].regions.map((r) => [G.zoneKey('p1', r.id, 20), { kills: 10, cleared: true }]));
    expect(G.spaceUnlocked({ ...s, zones: all })).toBe(true);
  });
});

describe('Gegnerangriffe und Konter', () => {
  const ts = (patch = {}) => {
    const base = G.teamStats(G.newGame(SEASON_START));
    return { ...base, ...patch, defense: { ...base.defense, ...(patch.defense ?? {}) } };
  };

  it('Schaden kommt nur beim sichtbaren Treffer, nicht kontinuierlich', () => {
    let s = G.newGame();
    const e = s.battle.enemy;
    expect(e.cast.id).toBe('claw');
    const full = s.battle.teamHp;
    s = G.tick(s, e.cast.wind * 0.9).state;
    expect(s.battle.teamHp).toBe(full);
    expect(s.battle.enemy.hitSeq).toBe(0);
    s = G.tick(s, e.cast.wind * 0.2).state;
    expect(s.battle.enemy.hitSeq).toBe(1);
    expect(s.battle.enemy.lastHit.kind).toBe('melee');
    expect(s.battle.teamHp).toBeLessThan(full);
  });

  it('Konter senken den Schaden je Angriffsart', () => {
    const plain = G.resolveAttack('bash', 100, ts({ defense: { melee: 0 } }));
    const armored = G.resolveAttack('bash', 100, ts({ defense: { melee: 0.55 } }));
    expect(armored.blocked).toBeCloseTo(0.55);
    expect(armored.dmg).toBeLessThan(plain.dmg * 0.5);
    expect(G.resolveAttack('flame', 100, ts({ defense: { melee: 0.55, blast: 0 } })).blocked).toBe(0);
  });

  it('Ladeangriff: genug Unterbrechung stoppt ihn, sonst voller Schaden', () => {
    const hit = G.resolveAttack('warCharge', 100, ts({ defense: { interrupt: 5, melee: 0, chargeBlock: 0 } }));
    expect(hit.interrupted).toBe(true);
    expect(hit.dmg).toBe(0);
    const none = G.resolveAttack('warCharge', 100, ts({ armor: 0, defense: { interrupt: 0, melee: 0, chargeBlock: 0 } }));
    expect(none.interrupted).toBe(false);
    expect(none.dmg).toBeGreaterThan(0);
  });

  it('Panzerung schluckt Schaden, außer der Durchschlag reicht', () => {
    const boss = { plating: 5 };
    expect(G.damageFactor(boss, ts({ defense: { pierce: 0 } }))).toBeCloseTo(1 - G.PLATING_REDUCTION);
    expect(G.damageFactor(boss, ts({ defense: { pierce: 1 } }))).toBe(1);
  });

  it('jeder Angriff hat eine bekannte Art', () => {
    for (const a of Object.values(ATTACKS)) expect(['volley', 'melee', 'toxic', 'blast', 'charge', 'plating']).toContain(a.kind);
  });
});

describe('Übergang ins nächste Gebiet', () => {
  const conquered = (credits) => {
    const s = G.newGame();
    const zones = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [G.zoneKey('p1', 'r1', i + 1), { kills: 15, cleared: true }]));
    return G.travel({ ...s, credits, zones }, 'p1', 'r1', 20);
  };

  it('ohne Begleitschiff: Kauf anbieten oder Credits fehlen', () => {
    expect(G.nextRegionStep(G.newGame())).toBe(null);
    const step = G.nextRegionStep(conquered(1e9));
    expect(step.kind).toBe('escort');
    expect(step.region.id).toBe('r2');
    expect(G.advanceRegion(conquered(0)).location.region).toBe('r1');
  });

  it('mit Hangardeck: advanceRegion holt einen Jäger und reist nach Zone 1 des nächsten Gebiets', () => {
    const s = G.advanceRegion(F.repairSystem(conquered(1e9), 'hangar'));
    expect(s.location).toMatchObject({ region: 'r2', zoneIndex: 1 });
    expect(F.hasEscort(s)).toBe(true);
    expect(G.nextRegionStep(s)).toBe(null);
  });

  it('mit Begleiter: direkt weiterreisen, und nach dem Bosssieg automatisch', () => {
    let s = F.buyEscort(F.repairSystem(conquered(1e9), 'hangar'), 'fighter');
    expect(G.nextRegionStep(s).kind).toBe('travel');
    s = { ...s, zones: { ...s.zones, 'p1-r1-z20': { kills: 15, cleared: false } } };
    s = G.challengeBoss(s);
    s = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, hp: 0.01 } } };
    s = G.tick(s, 0.1).state;
    expect(s.location).toMatchObject({ region: 'r2', zoneIndex: 1 });
  });
});

describe('Softlock-Schutz: Rückzug bei Auto-Weiter', () => {
  // Frischer Kreuzer in Zone 19 von Gebiet 1: chancenlos, verdient dort nichts
  function stuckState() {
    let s = G.newGame(0);
    const zones = { ...s.zones };
    for (let i = 1; i <= 18; i++) zones[G.zoneKey('p1', 'r1', i)] = { kills: 15, cleared: true };
    s = { ...s, zones, location: { planet: 'p1', region: 'r1', zone: 'z19', zoneIndex: 19 } };
    return G.resetBattle(s);
  }
  const play = (s, sec) => {
    const seen = { retreated: 0, retried: 0 };
    for (let t = 0; t < sec; t += 0.5) {
      const before = s.location.zoneIndex;
      const r = G.tick(s, 0.5, () => 0.5);
      if (r.events.retreated) seen.retreated++;
      if (r.events.advanced && r.state.location.zoneIndex > before) seen.retried++;
      s = r.state;
    }
    return { s, seen };
  };

  it('geht nach Niederlagen ohne Abschuss zurück, bis der Kreuzer wieder verdient', () => {
    const { s, seen } = play(stuckState(), 3600);
    expect(seen.retreated).toBeGreaterThan(0);
    expect(s.location.zoneIndex).toBeLessThan(19);
    expect(s.credits).toBeGreaterThan(0);
    expect(s.stats.kills).toBeGreaterThan(0);
  });

  it('versucht es nach dem Farmen erneut eine Zone weiter', () => {
    const { s, seen } = play(stuckState(), 3600);
    expect(seen.retried).toBeGreaterThan(0);
    expect(s.battle.log.join(' ')).toMatch(/Rückzug|Neuer Versuch/);
  });

  it('zieht sich ohne Auto-Weiter nicht zurück', () => {
    const { s, seen } = play({ ...stuckState(), autoAdvance: false }, 120);
    expect(seen.retreated).toBe(0);
    expect(s.location.zoneIndex).toBe(19);
  });

  it('Boss-Niederlagen lösen keinen Rückzug aus', () => {
    let s = G.newGame(0);
    const zones = { ...s.zones };
    for (let i = 1; i <= 19; i++) zones[G.zoneKey('p1', 'r1', i)] = { kills: 15, cleared: true };
    zones[G.zoneKey('p1', 'r1', 20)] = { kills: 15, cleared: false };
    s = G.resetBattle({ ...s, zones, location: { planet: 'p1', region: 'r1', zone: 'z20', zoneIndex: 20 } });
    for (let k = 0; k < 4; k++) {
      s = G.challengeBoss(s);
      for (let t = 0; t < 200 && !s.battle.recoverIn; t += 0.5) s = G.tick(s, 0.5, () => 0.5).state;
      expect(s.location.zoneIndex).toBe(20);
      for (let t = 0; t < 6; t += 0.5) s = G.tick(s, 0.5, () => 0.5).state;
    }
  });
});

describe('Level-Meilensteine', () => {
  it('verdoppelt den Schaden bei 25/50/100', () => {
    expect(G.milestoneMult(24)).toBe(1);
    expect(G.milestoneMult(25)).toBe(2);
    expect(G.milestoneMult(50)).toBe(4);
    expect(G.milestoneMult(100)).toBe(8);
    expect(G.levelMult(25) / G.levelMult(24)).toBeGreaterThan(2);
    expect(G.nextMilestone(30)).toBe(50);
    expect(G.nextMilestone(100)).toBe(null);
  });
});

describe('Versorgungsabwurf', () => {
  it('erscheint nach DROP.every Sekunden, ist abholbar und läuft ab', () => {
    const s0 = G.newGame(1);
    expect(G.dropAvailable(s0)).toBe(false);
    let s = s0;
    for (let t = 0; t < G.DROP.every + 1; t++) s = G.tick(s, 1, () => 0.5).state;
    expect(G.dropAvailable(s)).toBe(true);
    const c = G.claimDrop(s);
    expect(c.credits).toBeGreaterThan(s.credits);
    expect(G.dropAvailable(c)).toBe(false);
    expect(G.claimDrop(c)).toBe(c);
    let e = s;
    for (let t = 0; t < G.DROP.window + 1; t++) e = G.tick(e, 1, () => 0.5).state;
    expect(G.dropAvailable(e)).toBe(false);
  });
  it('Offline entstehen keine Abwürfe', () => {
    const { state } = G.simulateOffline(G.newGame(1), 3600);
    expect(G.dropAvailable(state)).toBe(false);
  });
});

describe('Auto-Upgrade (Kommando-Skill)', () => {
  const withSkill = (s, on = true) => ({ ...s, command: { ...s.command, points: 10, skills: { autopilot: 1 } }, autoUpgrade: on, credits: 100000 });
  const levels = (s) => s.flagship.guns + s.flagship.hull + s.flagship.escorts.reduce((n, e) => n + e.level, 0);

  it('ist ohne Skill und ohne Schalter aus', () => {
    const s = { ...G.newGame(), credits: 100000 };
    expect(levels(G.autoUpgrade({ ...s, autoUpgrade: true }))).toBe(levels(s));
    expect(levels(G.autoUpgrade(withSkill(s, false)))).toBe(levels(s));
  });

  it('gibt Credits für Kreuzerstufen aus und lässt die Rücklage stehen', () => {
    const s = withSkill(G.newGame());
    const next = G.autoUpgrade(s);
    expect(levels(next)).toBeGreaterThan(levels(s));
    expect(next.credits).toBeGreaterThanOrEqual(s.credits * G.AUTO_UPGRADE.reserve);
  });

  it('läuft über tick mit und lässt Credits unter der Rücklage', () => {
    const s = withSkill(G.newGame());
    const after = G.tick(s, 0.1).state;
    expect(levels(after)).toBeGreaterThan(levels(s));
    expect(after.credits).toBeGreaterThanOrEqual(s.credits * G.AUTO_UPGRADE.reserve - 1);
  });

  it('übersprungene Teile bleiben unberührt', () => {
    const s = G.toggleAutoUpgradeSkip(G.toggleAutoUpgradeSkip(withSkill(G.newGame()), 'guns'), 'hull');
    const next = G.autoUpgrade(s);
    expect(next.flagship.guns).toBe(s.flagship.guns);
    expect(next.flagship.hull).toBe(s.flagship.hull);
  });

  it('setAutoUpgrade schaltet um', () => {
    expect(G.setAutoUpgrade(G.newGame(), true).autoUpgrade).toBe(true);
  });

  it('auch nach vielen Gebietsbossen nicht ohne Skill freigeschaltet', () => {
    const s = G.newGame(1);
    expect(G.autoUpgradeUnlocked(s)).toBe(false);
    expect(G.autoUpgradeUnlocked({ ...s, stats: { ...s.stats, bossKills: 5 } })).toBe(false);
  });
});

describe('Schrittweite (tickSteps)', () => {
  // Zone 3, starker Kreuzer: pro Stunde viele Abschüsse, so fällt die Quantelung durch lange Ticks auf
  function farmState() {
    let s = G.newGame(0);
    s = { ...s, flagship: { ...s.flagship, guns: 60, hull: 60 }, autoAdvance: false, location: { planet: 'p1', region: 'r1', zone: 'z3', zoneIndex: 3 } };
    return G.resetBattle(s);
  }
  const half = (dt, fn) => {
    let s = farmState();
    let kills = 0;
    for (let t = 0; t < 1800; t += dt) {
      const r = fn(s, dt);
      s = r.state;
      kills += r.events.kills;
    }
    return kills;
  };

  it('rohe Ticks verlieren mit langen Schritten Abschüsse (Ausgangsproblem)', () => {
    expect(half(2, (s, dt) => G.tick(s, dt, () => 0.5))).toBeLessThan(half(0.15, (s, dt) => G.tick(s, dt, () => 0.5)) * 0.8);
  });

  it('tickSteps liefert bei jeder Schrittlänge fast dasselbe Einkommen', () => {
    const ref = half(0.25, (s, dt) => G.tickSteps(s, dt, () => 0.5));
    for (const dt of [0.25, 0.5, 1, 2, 8]) {
      const k = half(dt, (s, d) => G.tickSteps(s, d, () => 0.5));
      expect(Math.abs(k - ref) / ref, `dt ${dt}`).toBeLessThan(0.05);
    }
  });

  it('tickSteps ändert bei kurzen Schritten nichts (≤ 0,25 s = ein Tick)', () => {
    const s = farmState();
    expect(G.serialize(G.tickSteps(s, 0.15, () => 0.5).state)).toBe(G.serialize(G.tick(s, 0.15, () => 0.5).state));
  });

  it('tickSteps hält Echtzeit-Uhren korrekt (Sturmbefehl-Abklingzeit)', () => {
    let s = { ...farmState(), rally: { left: 0, cooldown: 100 } };
    s = G.tickSteps(s, 8, () => 0.5).state;
    expect(s.rally.cooldown).toBeCloseTo(92, 5);
  });
});

describe('Offline-Limit', () => {
  it('meldet capped, wenn länger als das Limit weg', () => {
    const s = G.newGame(1);
    expect(G.simulateOffline(s, 60).summary.capped).toBe(false);
    const r = G.simulateOffline(s, G.OFFLINE_CAP + 600);
    expect(r.summary.capped).toBe(true);
    expect(r.summary.seconds).toBe(G.OFFLINE_CAP);
  }, 60000);
});
