import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { TRAITS as TRAITS_ALL, SYNERGIES as SYNERGIES_ALL, VEHICLES as VEHICLES_ALL, MARKET_REFRESH, MARKET_HIRES, MARKET_REROLLS, ROSTER, MARKET_SIZE, MAX_ARMOR, TEAM_SLOTS, VEHICLES, WORLD, ENEMY_TYPES, CLASSES, SUBCLASSES, subclassesOf } from './data.js';

const run = (s, seconds, dt = 0.1) => {
  for (let t = 0; t < seconds; t += dt) s = G.tick(s, dt).state;
  return s;
};

describe('engine', () => {
  it('startet mit einem Soldaten im Team', () => {
    const s = G.newCrewGame();
    expect(s.roster).toHaveLength(1);
    expect(s.team).toEqual([s.roster[0].id]);
    expect(s.credits).toBe(0);
  });

  it('besiegt Gegner und verdient Credits', () => {
    const s = run(G.newCrewGame(), 30);
    expect(s.stats.kills).toBeGreaterThan(0);
    expect(s.credits).toBeGreaterThan(0);
  });

  it('kauft gezielt aus dem Markt, nur mit genug Credits', () => {
    let s = G.newCrewGame();
    expect(s.market.offers).toHaveLength(MARKET_SIZE);
    expect(G.buyOffer(s, 0)).toBe(s);
    s = { ...s, credits: 1000 };
    const offer = s.market.offers[2];
    const price = G.offerPrice(s, offer);
    s = G.buyOffer(s, 2);
    expect(s.roster.at(-1)).toEqual(offer);
    expect(s.team).toHaveLength(2);
    expect(s.credits).toBe(1000 - price);
    expect(s.market.offers[2]).toBeNull();
    expect(G.buyOffer(s, 2)).toBe(s); // verkaufter Platz
  });

  it('Seltenheit bestimmt Preis und Anzahl der Eigenschaften', () => {
    const s = G.newCrewGame();
    const c = G.generateCandidate(Math.random, { rarity: 'common' });
    const e = G.generateCandidate(Math.random, { rarity: 'epic' });
    const own = (x) => x.traits.filter((t) => t !== SUBCLASSES[x.subclassId].perk);
    expect(own(c)).toHaveLength(1);
    expect(own(e)).toHaveLength(2);
    expect(new Set(e.traits).size).toBe(e.traits.length);
    expect(G.offerPrice(s, e)).toBeGreaterThan(G.offerPrice(s, c));
  });

  it('erster Marktplatz passt zur Herkunft des Teams', () => {
    let s = G.newCrewGame();
    for (let i = 0; i < 20; i++) {
      s = { ...s, credits: 1e6 };
      s = G.rerollMarket(s);
      expect(s.market.offers[0].origin).toBe('terran');
    }
  });

  it('Markt erneuert sich nach Ablauf der Zeit, Neu würfeln kostet', () => {
    let s = G.newCrewGame();
    const before = s.market.offers.map((o) => o.id);
    const r = G.tick(s, MARKET_REFRESH + 1);
    expect(r.events.marketRefreshed).toBe(true);
    expect(r.state.market.offers.map((o) => o.id)).not.toEqual(before);
    expect(G.rerollMarket(s)).toBe(s); // keine Credits
    s = { ...s, credits: 100 };
    expect(G.rerollMarket(s).credits).toBe(100 - G.rerollCost(s));
  });

  it('entlässt nur Crew außerhalb des Teams', () => {
    let s = { ...G.newCrewGame(), credits: 1e6 };
    s = G.buyOffer(s, 0);
    const id = s.roster[1].id;
    expect(G.dismiss(s, id)).toBe(s);
    s = G.toggleTeam(s, id);
    s = G.dismiss(s, id);
    expect(s.roster).toHaveLength(1);
  });

  it('upgradet Charaktere', () => {
    let s = { ...G.newCrewGame(), credits: 100 };
    const id = s.roster[0].id;
    s = G.upgrade(s, id);
    expect(s.roster[0].level).toBe(2);
    expect(s.credits).toBe(100 - G.COST.base);
  });

  it('alte Spielstände (v1) werden übernommen', () => {
    const s = G.newCrewGame();
    const old = { ...s, version: 1, market: undefined, roster: s.roster.map(({ origin, traits, ...c }) => c) };
    const loaded = G.migrate(JSON.parse(JSON.stringify(old)), 5);
    expect(loaded.version).toBe(5);
    expect(loaded.roster[0].origin).toBeDefined();
    expect(loaded.roster[0].traits).toEqual(['overcharge']);
    expect(loaded.market.offers).toHaveLength(MARKET_SIZE);
  });

  it('lässt das letzte Teammitglied nicht entfernen', () => {
    const s = G.newCrewGame();
    expect(G.toggleTeam(s, s.roster[0].id)).toBe(s);
  });

  it('Zone wird nach allen Wellen erobert, es geht automatisch weiter', () => {
    let s = G.newCrewGame();
    s = { ...s, zones: { 'p1-r1-z1': { kills: 14, cleared: false } } };
    s = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, hp: 0.01 } } };
    const r = G.tick(s, 0.1);
    expect(r.events.zoneCleared).toBe(true);
    expect(r.state.location.zoneIndex).toBe(2);
    expect(G.zoneProgress(r.state, 'p1-r1-z1').cleared).toBe(true);
  });

  it('Gebietsboss nur in Zone 20 nach allen Wellen', () => {
    let s = G.newCrewGame();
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
    expect(G.hangarUnlocked(s)).toBe(true);
  });

  it('Offline-Fortschritt ist begrenzt und bringt Credits', () => {
    const s = G.newCrewGame();
    const { summary } = G.simulateOffline(s, 100 * 3600);
    expect(summary.seconds).toBe(G.OFFLINE_CAP);
    expect(summary.credits).toBeGreaterThan(0);
  }, 60000);

  it('Speichern und Laden ergibt denselben Zustand', () => {
    const s = run(G.newCrewGame(), 5);
    expect(G.deserialize(G.serialize(s))).toEqual(s);
    expect(G.deserialize('kaputt')).toBeNull();
  });
});

const char = (classId, origin, traits, level = 1) => ({ ...G.makeCharacter(classId, 'common', 'Test', { origin, traits }), level });
const withTeam = (members) => {
  const s = G.newCrewGame(Date.UTC(2026, 11, 7)); // Saisonbeginn: keine Frontzulage, kein Sockel (catchup.js)
  return { ...s, roster: members, team: members.map((c) => c.id) };
};

describe('Eigenschaften und Synergien', () => {
  it('Überladung und Panzerhaut wirken auf den Charakter selbst', () => {
    const plain = G.charStats(char('soldier', 'terran', []));
    const oc = G.charStats(char('soldier', 'terran', ['overcharge']));
    expect(oc.atk).toBeCloseTo(plain.atk);
    expect(oc.burst).toBeCloseTo(plain.atk * 2.5);
    expect(G.charStats(char('soldier', 'terran', ['tough'])).hp).toBeCloseTo(plain.hp * 1.35);
  });

  it('Schildgenerator baut eine Barriere statt pauschaler Schadensreduktion', () => {
    const ts = G.teamStats(withTeam([char('soldier', 'terran', ['shield'])]));
    expect(ts.armor).toBe(0);
    // Einzelner Schildgenerator ohne Schildwall: nur halbe Kuppel (10 %)
    expect(ts.barrier).toBeCloseTo(ts.hp * 0.2 * G.BARRIER.soloShare);
    expect(MAX_ARMOR).toBeGreaterThan(0);
  });

  it('volle Schildkuppel (20 %) erst mit Schildwall (2 Bollwerke), insgesamt höchstens BARRIER.cap', () => {
    const wall = G.teamStats(withTeam([char('guardian', 'terran', ['shield']), char('guardian', 'terran', [])]));
    expect(wall.barrier / wall.hp).toBeGreaterThanOrEqual(0.2);
    const solo = G.teamStats(withTeam([char('soldier', 'terran', ['shield']), char('soldier', 'terran', [])]));
    expect(wall.barrier / wall.hp).toBeGreaterThan(solo.barrier / solo.hp);
    const many = G.teamStats(withTeam([1, 2, 3, 4].map(() => char('guardian', 'terran', ['shield']))));
    expect(many.barrier).toBeCloseTo(many.hp * G.BARRIER.cap);
  });

  it('normale Gegner schlagen anfangs sanft zu, dann deutlich härter, und gleichen sich später an', () => {
    expect(G.trashAtkMult(0)).toBe(1);
    expect(G.trashAtkMult(3)).toBeGreaterThan(10);
    expect(G.trashAtkMult(20)).toBeGreaterThan(1);
    expect(G.trashAtkMult(20)).toBeLessThan(G.trashAtkMult(3));
    expect(G.trashAtkMult(60)).toBe(1);
  });

  it('Herkunft-Synergie ab 2 und stärker ab 3', () => {
    const base = G.teamStats(withTeam([char('soldier', 'terran', []), char('guardian', 'xeno', [])])).atk;
    const two = G.teamStats(withTeam([char('soldier', 'terran', []), char('guardian', 'terran', [])])).atk;
    expect(two).toBeCloseTo(base * 1.2);
    const st = G.synergyStatus([char('soldier', 'terran', []), char('medic', 'terran', []), char('sniper', 'terran', [])]);
    expect(st.find((x) => x.id === 'terran').tier).toBe(1);
  });

  it('Klassen-Synergie und Allrounder', () => {
    const st = G.synergyStatus(['soldier', 'guardian', 'medic', 'sniper'].map((k, i) => char(k, ['terran', 'android', 'xeno', 'pirate'][i], [])));
    expect(st.find((x) => x.id === 'allround').active).toBe(true);
    expect(st.filter((x) => x.kind === 'origin').every((x) => !x.active)).toBe(true);
    const snipers = G.teamStats(withTeam([char('sniper', 'xeno', []), char('sniper', 'pirate', [])]));
    expect(snipers.staggerMult).toBe(2);
    expect(snipers.bossAtk).toBeCloseTo(snipers.atk);
    const mixed = G.teamStats(withTeam(['soldier', 'guardian', 'medic', 'sniper'].map((k) => char(k, 'terran', []))));
    expect(mixed.atk).toBeGreaterThan(0);
  });

  it('Großwildjäger macht mehr Schaden am Boss', () => {
    const ts = G.teamStats(withTeam([char('sniper', 'terran', ['bossHunter'])]));
    expect(ts.bossAtk).toBeCloseTo(ts.atk * 1.6);
  });

  it('Piraten bringen mehr Credits, Händlerkontakte verbilligen den Markt', () => {
    const base = withTeam([char('soldier', 'pirate', []), char('soldier', 'pirate', [])]);
    expect(G.teamStats(base).creditMult).toBeCloseTo(1.2);
    const trader = withTeam([char('soldier', 'pirate', ['scavenger']), char('soldier', 'pirate', [])]);
    expect(G.teamStats(trader).creditMult).toBeCloseTo(1.2);
    const offer = base.market.offers[0];
    expect(G.offerPrice(trader, offer)).toBeLessThan(G.offerPrice(base, offer));
    expect(G.marketRerolls(trader)).toBe(G.marketRerolls(base) + 1);
  });
});

const sub = (classId, subclassId, traits = [], origin = 'terran') => G.makeCharacter(classId, 'common', 'T', { origin, traits, subclassId });

describe('Klassen, Unterklassen und Einsatzplätze', () => {
  it('jede Klasse hat 2 Unterklassen, Marktkandidaten haben eine passende', () => {
    for (const k of Object.keys(CLASSES)) expect(subclassesOf(k)).toHaveLength(2);
    for (let i = 0; i < 50; i++) {
      const c = G.generateCandidate();
      expect(SUBCLASSES[c.subclassId].classId).toBe(c.classId);
    }
  });

  it('feste Eigenschaft der Unterklasse steht in traits', () => {
    expect(sub('engineer', 'turret').traits).toContain('combatDrone');
    expect(sub('medic', 'dronedoc').traits).toContain('healDrone');
  });

  it('Flieger: Jetpack-Jäger, Späher oder Eigenschaft Jetpack', () => {
    expect(G.isFlying(sub('hunter', 'jetpack'))).toBe(true);
    expect(G.isFlying(sub('sniper', 'scout'))).toBe(true);
    expect(G.isFlying(sub('soldier', 'vanguard', ['jetpack']))).toBe(true);
    expect(G.isFlying(sub('hunter', 'trapper'))).toBe(false);
  });

  it('4 Bodenplätze plus 1 Luftplatz nur für Flieger', () => {
    const ground = [1, 2, 3, 4].map(() => sub('soldier', 'vanguard'));
    const extraGround = sub('guardian', 'colossus');
    const flyer = sub('hunter', 'jetpack');
    const flyer2 = sub('sniper', 'scout');
    let s = withTeam(ground);
    s = { ...s, roster: [...s.roster, extraGround, flyer, flyer2] };
    expect(G.canJoinTeam(s, extraGround)).toBe(false);
    expect(G.toggleTeam(s, extraGround.id)).toBe(s);
    s = G.toggleTeam(s, flyer.id);
    expect(s.team).toHaveLength(5);
    expect(G.canJoinTeam(s, flyer2)).toBe(false); // Luftplatz belegt, Boden voll
  });

  it('Flieger darf auch auf einen Bodenplatz', () => {
    const s = withTeam([sub('hunter', 'jetpack'), sub('sniper', 'scout')]);
    const u = G.slotUsage(s);
    expect(u).toMatchObject({ air: 1, ground: 1 });
  });

  it('Drohnen brauchen keinen Platz und werden von Technikern verstärkt', () => {
    const one = G.teamStats(withTeam([sub('engineer', 'turret'), sub('soldier', 'vanguard')]));
    const two = G.teamStats(withTeam([sub('engineer', 'turret'), sub('engineer', 'saboteur', [], 'xeno')]));
    expect(one.atk).toBeGreaterThan(G.charStats(sub('soldier', 'vanguard')).atk + 7);
    const turret = G.charStats(sub('engineer', 'turret'));
    expect(turret.drone).toBeCloseTo(4);
    // Feldwerkstatt verdoppelt die Drohne; Sabotage verlangsamt Gegner statt Schaden zu geben
    const base = turret.atk + G.charStats(sub('engineer', 'saboteur')).atk;
    expect(two.atk).toBeCloseTo(base + turret.drone);
    expect(two.slow).toBeCloseTo(0.25);
  });

  it('Kopfgeld erhöht die Boss-Belohnung', () => {
    const ts = G.teamStats(withTeam([sub('hunter', 'trapper'), sub('hunter', 'jetpack', [], 'xeno')]));
    expect(ts.bossCreditMult).toBeCloseTo(1 + 0.5);
    expect(ts.execute).toBe(true);
    expect(ts.creditMult).toBe(1);
  });

  it('Spielstand v2 wird auf Unterklassen und Fraktionen gehoben', () => {
    const s = G.newCrewGame();
    const old = {
      ...s,
      version: 2,
      roster: [{ id: 'x', name: 'A', classId: 'medic', rarity: 'common', level: 2, origin: 'colonist', traits: ['nanoHeal'] }],
      team: ['x'],
    };
    const loaded = G.migrate(JSON.parse(JSON.stringify(old)), 5);
    expect(loaded.version).toBe(5);
    expect(loaded.roster[0]).toMatchObject({ origin: 'pirate', subclassId: 'fieldmedic', traits: ['healDrone'] });
  });
});

describe('Fahrzeuge', () => {
  const won = (s, regions = ['r1', 'r3']) => ({
    ...s,
    credits: 1e8,
    zones: { ...s.zones, ...Object.fromEntries(regions.map((r) => [G.zoneKey('p1', r, 20), { kills: 10, cleared: true }])) },
  });

  it('Hangar erst nach dem ersten Boss', () => {
    const s = { ...G.newCrewGame(), credits: 1e6 };
    expect(G.hangarUnlocked(s)).toBe(false);
    expect(G.buyVehicle(s, 'transport')).toBe(s);
    expect(G.hangarUnlocked(won(s, ['r1']))).toBe(true);
    expect(G.vehicleUnlocked(won(s, ['r1']), 'transport')).toBe(true);
    expect(G.vehicleUnlocked(won(s, ['r1']), 'gunship')).toBe(false); // Luft erst nach Gebiet 3
  });

  it('Kauf zieht Credits ab und setzt das erste Fahrzeug ein', () => {
    const s = G.buyVehicle(won(G.newCrewGame()), 'walker');
    expect(s.credits).toBe(1e8 - VEHICLES.walker.cost);
    expect(G.activeVehicle(s)).toEqual({ id: 'walker', level: 1 });
    expect(G.buyVehicle(s, 'walker')).toBe(s); // schon im Besitz
  });

  it('Truppentransporter gibt einen Bodenplatz mehr', () => {
    const ground = [1, 2, 3, 4, 5].map(() => sub('soldier', 'vanguard'));
    let s = won(withTeam(ground.slice(0, 4)));
    s = { ...s, roster: [...s.roster, ground[4]] };
    expect(G.canJoinTeam(s, ground[4])).toBe(false);
    s = G.buyVehicle(s, 'transport');
    expect(G.teamSlots(s)).toEqual({ ground: 5, air: 1 });
    s = G.toggleTeam(s, ground[4].id);
    expect(s.team).toHaveLength(5);
    // Fahrzeug abziehen: Team wird passend gekürzt
    s = G.setVehicle(s, null);
    expect(s.team).toHaveLength(4);
  });

  it('Kanonenboot gibt einen Luftplatz mehr', () => {
    let s = won(withTeam([sub('hunter', 'jetpack')]));
    const f2 = sub('sniper', 'scout');
    s = { ...s, roster: [...s.roster, f2] };
    s = G.buyVehicle(s, 'gunship');
    expect(G.slotUsage({ ...s, team: [...s.team, f2.id] })).toMatchObject({ air: 2, ground: 0 });
  });

  it('Kampfläufer-Bonus wächst mit dem Level', () => {
    let s = won(withTeam([sub('soldier', 'vanguard')]));
    const base = G.teamStats(s).defense.pierce;
    s = G.buyVehicle(s, 'walker');
    expect(G.teamStats(s).defense.pierce).toBeCloseTo(base + 0.4);
    expect(G.teamStats(s).defense.blast).toBeCloseTo(0.2);
    const cost = G.vehicleUpgradeCost('walker', 1);
    const before = s.credits;
    s = G.upgradeVehicle(s, 'walker');
    expect(before - s.credits).toBe(cost);
    expect(G.teamStats(s).defense.pierce).toBeCloseTo(base + 0.5);
  });

  it('alte Spielstände ohne Fahrzeuge funktionieren', () => {
    const { vehicles, ...old } = G.newCrewGame();
    expect(G.activeVehicle(old)).toBeNull();
    expect(G.teamSlots(old)).toEqual(TEAM_SLOTS);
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

  it('nächstes Gebiet braucht Gebietsboss und ein Bodenfahrzeug', () => {
    let s = G.newCrewGame();
    expect(G.regionLock(s, 'p1', 'r2')).toMatch(/Gebietsboss/);
    s = { ...s, zones: { [G.zoneKey('p1', 'r1', 20)]: { kills: 10, cleared: true } }, credits: 1e6 };
    expect(G.regionLock(s, 'p1', 'r2')).toMatch(/Bodenfahrzeug/);
    expect(G.travel(s, 'p1', 'r2', 1)).toBe(s);
    s = G.buyVehicle(s, 'transport');
    expect(G.regionLock(s, 'p1', 'r2')).toBeNull();
    s = G.travel(s, 'p1', 'r2', 1);
    expect(s.location).toEqual({ planet: 'p1', region: 'r2', zone: 'z1', zoneIndex: 1 });
    expect(G.travel(s, 'p1', 'r2', 3)).toBe(s); // Zone 2 noch nicht erobert
  });

  it('weitere Planeten erst nach dem ganzen Planeten (Raumschiffe)', () => {
    const s = G.newCrewGame();
    expect(G.spaceUnlocked(s)).toBe(false);
    expect(G.regionLock(s, 'p2', 'r1')).toMatch(/Kepler-7/);
    const all = Object.fromEntries(WORLD[0].regions.map((r) => [G.zoneKey('p1', r.id, 20), { kills: 10, cleared: true }]));
    expect(G.spaceUnlocked({ ...s, zones: all })).toBe(true);
  });

  it('Spielstand v3 (alte Zone z1) wird übernommen', () => {
    const s = G.newCrewGame();
    const old = { ...s, version: 3, location: { planet: 'p1', region: 'r1', zone: 'z1' }, zones: { z1: { kills: 15, cleared: true } } };
    delete old.autoAdvance;
    const loaded = G.migrate(JSON.parse(JSON.stringify(old)), 5);
    expect(loaded.location.zoneIndex).toBe(1);
    expect(loaded.zones['p1-r1-z1'].cleared).toBe(true);
    expect(loaded.autoAdvance).toBe(true);
  });
});

describe('Upgrades in Mengen, Kaderlimit, Entlassen', () => {
  it('+10 kostet die Summe der 10 Stufen, Max kauft so viel wie bezahlbar', () => {
    let s = { ...G.newCrewGame(), credits: 1e5 };
    const c = s.roster[0];
    const cost10 = G.upgradeCost(c, 10);
    expect(cost10).toBe(Array.from({ length: 10 }, (_, i) => G.upgradeCost({ ...c, level: c.level + i })).reduce((a, b) => a + b));
    s = G.upgrade(s, c.id, 10);
    expect(s.roster[0].level).toBe(11);
    expect(s.credits).toBe(1e5 - cost10);
    const n = G.maxUpgrades(s.roster[0], s.credits);
    s = G.upgrade(s, c.id, 'max');
    expect(s.roster[0].level).toBe(11 + n);
    expect(s.credits).toBeLessThan(G.upgradeCost(s.roster[0]));
  });

  it('feste Menge nur, wenn alles bezahlbar ist', () => {
    const s = { ...G.newCrewGame(), credits: 50 };
    expect(G.upgrade(s, s.roster[0].id, 100)).toBe(s);
  });

  it('Kaderplätze: Start 8, +2 pro erobertem Gebiet', () => {
    let s = G.newCrewGame();
    expect(G.rosterCapacity(s)).toBe(ROSTER.base);
    s = { ...s, zones: { [G.zoneKey('p1', 'r1', 20)]: { kills: 15, cleared: true } } };
    expect(G.rosterCapacity(s)).toBe(ROSTER.base + ROSTER.perRegion);
  });

  it('Kader voll: kein Kauf möglich', () => {
    const s0 = G.newCrewGame();
    const extra = Array.from({ length: ROSTER.base - 1 }, () => G.makeCharacter('soldier'));
    const s = { ...s0, credits: 1e6, roster: [...s0.roster, ...extra] };
    expect(G.canBuy(s, 0)).toBe(false);
  });

  it('Anwerbe-Kontingent pro Runde, neue Runde setzt es zurück', () => {
    let s = { ...G.newCrewGame(), credits: 1e7 };
    for (let i = 0; i < MARKET_HIRES; i++) s = G.buyOffer(s, i);
    expect(G.hiresLeft(s)).toBe(0);
    expect(G.canBuy(s, MARKET_HIRES)).toBe(false);
    s = G.rerollMarket(s);
    expect(G.hiresLeft(s)).toBe(0); // Neu auswählen setzt das Kontingent nicht zurück
    s = G.tick(s, MARKET_REFRESH + 1).state;
    expect(G.hiresLeft(s)).toBe(MARKET_HIRES);
  });

  it('Neu auswählen ist pro Runde begrenzt', () => {
    let s = { ...G.newCrewGame(), credits: 1e7 };
    for (let i = 0; i < MARKET_REROLLS; i++) s = G.rerollMarket(s);
    expect(G.rerollsLeft(s)).toBe(0);
    expect(G.rerollMarket(s)).toBe(s);
  });

  it('Entlassen bringt einen Teil der Upgrade-Kosten zurück', () => {
    let s = { ...G.newCrewGame(), credits: 1e6 };
    s = G.buyOffer(s, 0);
    const id = s.roster[1].id;
    s = G.upgrade(s, id, 10);
    s = G.toggleTeam(s, id);
    const refund = G.dismissRefund(s.roster[1]);
    expect(refund).toBe(Math.floor(G.investedCredits(s.roster[1]) * 0.3));
    const before = s.credits;
    s = G.dismiss(s, id);
    expect(s.credits).toBe(before + refund);
    expect(s.stats.dismissed).toBe(1);
  });
});

describe('Gegnerangriffe und Konter', () => {
  const ts = (members) => G.teamStats(withTeam(members));
  const atkOf = (id, members, enemyAtk = 100) => G.resolveAttack(id, enemyAtk, ts(members));
  const plain = [sub('soldier', 'vanguard', [])];

  it('Schaden kommt nur beim sichtbaren Treffer, nicht kontinuierlich', () => {
    let s = G.newCrewGame();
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

  it('Bollwerk blockt Nahkampf, aber keine Flächenschläge', () => {
    const wall = [sub('guardian', 'colossus', []), sub('soldier', 'vanguard', [])];
    expect(atkOf('bash', wall).blocked).toBeCloseTo(0.55);
    expect(atkOf('bash', wall).dmg).toBeLessThan(atkOf('bash', plain).dmg * 0.5);
    expect(atkOf('flame', wall).blocked).toBe(0);
  });

  it('Schilde fangen Salven ab, Sanitäter reinigen Gift, Flieger weichen Flächenschlägen aus', () => {
    const caught = atkOf('burst', [sub('soldier', 'vanguard', ['shieldDrone'])]);
    expect(caught.intercepted).toBe(2);
    expect(caught.blocked).toBeCloseTo(2 / 3);
    const medic = atkOf('acidSpray', [sub('medic', 'fieldmedic', []), sub('soldier', 'vanguard', [])]);
    const none = atkOf('acidSpray', [sub('soldier', 'vanguard', []), sub('soldier', 'vanguard', [])]);
    expect(medic.dot.dps).toBeLessThan(none.dot.dps * 0.7);
    const fly = atkOf('quake', [sub('hunter', 'jetpack', []), sub('soldier', 'vanguard', [])]);
    expect(fly.evaded).toBe(true);
    expect(fly.blocked).toBeCloseTo(0.5);
  });

  it('Ladeangriff: Scharfschütze unterbricht, Boss taumelt und nimmt mehr Schaden', () => {
    const team = [sub('sniper', 'marksman', []), sub('soldier', 'vanguard', [])];
    const hit = atkOf('warCharge', team);
    expect(hit.interrupted).toBe(true);
    expect(hit.dmg).toBe(0);
    expect(atkOf('warCharge', plain).dmg).toBeCloseTo(800);
    // Kristalltyrann braucht mehr als einen Scharfschützen
    expect(atkOf('prismBeam', team).interrupted).toBe(false);
    expect(atkOf('prismBeam', [...team, sub('engineer', 'saboteur', [])]).interrupted).toBe(true);
    expect(G.damageFactor({ stagger: 2 }, ts(team))).toBeCloseTo(G.STAGGER.mult);
  });

  it('Panzerung bremst normale Waffen, Scharfschützen schlagen durch', () => {
    const plated = { plating: 3 };
    const soldiers = ts([sub('soldier', 'vanguard', []), sub('soldier', 'vanguard', [])]);
    const snipers = ts([sub('sniper', 'marksman', []), sub('sniper', 'marksman', [])]);
    expect(G.damageFactor(plated, soldiers)).toBeCloseTo(1 - G.PLATING_REDUCTION);
    expect(G.damageFactor(plated, snipers)).toBeCloseTo(1);
  });

  it('passendes Team schlägt den Gebietsboss, reine Feuerkraft gleicher Stufe nicht', () => {
    const fight = (members) => {
      let s = withTeam(members);
      s = { ...s, location: { planet: 'p1', region: 'r1', zone: 'z20', zoneIndex: 20 }, zones: { 'p1-r1-z20': { kills: 15, cleared: false } } };
      s = G.challengeBoss(G.travel(s, 'p1', 'r1', 20));
      for (let t = 0; t < 600; t += 0.1) {
        const r = G.tick(s, 0.1);
        s = r.state;
        if (r.events.bossKilled) return true;
        if (r.events.defeated) return false;
      }
      return false;
    };
    const lvl = (c) => ({ ...c, level: 6 }); // Taktik-Team gewinnt ab ~L3, reine Feuerkraft erst ab ~L9
    const brute = [sub('soldier', 'grenadier', ['overcharge']), sub('soldier', 'grenadier', ['overcharge']), sub('soldier', 'vanguard', ['overcharge']), sub('soldier', 'grenadier', ['overcharge']), sub('soldier', 'vanguard', ['leader'])].map(lvl);
    const tactic = [sub('guardian', 'colossus', ['shield']), sub('medic', 'fieldmedic', ['leader']), sub('sniper', 'marksman', ['overcharge']), sub('engineer', 'saboteur', ['shieldDrone']), sub('hunter', 'jetpack', ['overcharge'])].map(lvl);
    expect(G.teamStats(withTeam(brute)).bossAtk).toBeGreaterThan(G.teamStats(withTeam(tactic)).bossAtk);
    expect(fight(brute)).toBe(false);
    expect(fight(tactic)).toBe(true);
  });

  it('Boss-Aufklärung zeigt pro Angriff, ob das Team einen Konter hat', () => {
    const zone = G.zoneInfo('p1', 'r1', 20);
    const r = G.threatReport(zone.boss.attacks, zone.boss.atk, ts([sub('sniper', 'marksman', []), sub('guardian', 'colossus', [])]));
    const byId = Object.fromEntries(r.rows.map((x) => [x.id, x]));
    expect(byId.warCharge.countered).toBe(true);
    expect(byId.buttStrike.countered).toBe(true);
    expect(byId.firebomb.countered).toBe(false);
    expect(r.dps).toBeLessThan(r.rawDps);
  });
});

describe('Übergang ins nächste Gebiet', () => {
  const conquered = (credits) => {
    let s = G.newCrewGame();
    const zones = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [G.zoneKey('p1', 'r1', i + 1), { kills: 15, cleared: true }]));
    return G.travel({ ...s, credits, zones }, 'p1', 'r1', 20);
  };

  it('ohne Fahrzeug: Kauf anbieten oder Credits fehlen', () => {
    expect(G.nextRegionStep(G.newCrewGame())).toBe(null);
    expect(G.nextRegionStep(conquered(0))).toMatchObject({ kind: 'poor', vehicle: 'transport' });
    const step = G.nextRegionStep(conquered(10000));
    expect(step).toMatchObject({ kind: 'buy', vehicle: 'transport', cost: 400 });
    expect(step.region.id).toBe('r2');
    expect(G.advanceRegion(conquered(0)).location.region).toBe('r1');
  });

  it('advanceRegion kauft das Fahrzeug und reist nach Zone 1 des nächsten Gebiets', () => {
    const s = G.advanceRegion(conquered(10000));
    expect(s.location).toMatchObject({ region: 'r2', zoneIndex: 1 });
    expect(s.credits).toBe(9600);
    expect(s.vehicles.owned.transport).toBe(1);
    expect(G.nextRegionStep(s)).toBe(null);
  });

  it('mit Fahrzeug: direkt weiterreisen, und nach dem Bosssieg automatisch', () => {
    let s = G.buyVehicle(conquered(10000), 'transport');
    expect(G.nextRegionStep(s).kind).toBe('travel');
    s = { ...s, zones: { ...s.zones, 'p1-r1-z20': { kills: 15, cleared: false } } };
    s = G.challengeBoss(s);
    s = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, hp: 0.01 } } };
    s = G.tick(s, 0.1).state;
    expect(s.location).toMatchObject({ region: 'r2', zoneIndex: 1 });
  });
});

describe('Rekrutieren nach dem Entlassen', () => {
  it('voller Kader mit aufgebrauchtem Kontingent: nach dem Entlassen geht wieder eine Anwerbung', () => {
    let s = { ...G.newCrewGame(), credits: 1e9 };
    // Kader bis zur Kapazität füllen, Kontingent der Runde ist dabei aufgebraucht
    while (s.roster.length < G.rosterCapacity(s)) s.roster = [...s.roster, G.makeCharacter('soldier', 'common', 'R' + s.roster.length)];
    s = { ...s, market: { ...G.rollMarket(s), hires: 3 } };
    expect(G.buyBlock(s, 0)).toBe('Kader voll');
    const out = s.roster.find((c) => !s.team.includes(c.id));
    s = G.dismiss(s, out.id);
    expect(G.hiresLeft(s)).toBe(1);
    expect(G.buyBlock(s, 0)).toBe(null);
    const n = s.roster.length;
    s = G.buyOffer(s, 0);
    expect(s.roster.length).toBe(n + 1);
    expect(G.buyBlock(s, 1)).toBe('Kader voll');
  });

  it('buyBlock nennt den Grund', () => {
    const s = G.newCrewGame();
    expect(G.buyBlock({ ...s, credits: 0 }, 0)).toBe('Zu wenig Credits');
    expect(G.buyBlock({ ...s, credits: 1e9, market: { ...s.market, hires: 3 } }, 0)).toBe('Kontingent leer');
    expect(G.buyBlock({ ...s, market: { ...s.market, offers: [null] } }, 0)).toBe('Schon rekrutiert');
  });
});

describe('Softlock-Schutz: Rückzug bei Auto-Weiter', () => {
  // Starter-Team (Level 1) in Zone 19 von Gebiet 1: chancenlos, verdient dort nichts
  function stuckState() {
    let s = G.newCrewGame(0);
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

  it('geht nach Niederlagen ohne Abschuss zurück, bis das Team wieder verdient', () => {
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
    let s = G.newCrewGame(0);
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

describe('Jeder Bonus hat eine eigene Mechanik', () => {
  // Kampf mit festem Gegner: atk/hp vorgeben, ein Angriff, sofort bereit
  const fight = (members, enemy = {}) => {
    let s = G.resetBattle(withTeam(members));
    s = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, hp: 1e9, maxHp: 1e9, atk: 10, attacks: ['claw'], cast: null, ...enemy } } };
    return s;
  };
  const run = (s, secs, dt = 0.1) => {
    const ev = [];
    for (let t = 0; t < secs; t += dt) {
      const r = G.tick(s, dt);
      s = r.state;
      ev.push(r.events);
    }
    return { s, ev };
  };

  it('Schildgenerator: Barriere schluckt Treffer und lädt nach einer Pause auf', () => {
    const { s } = run(fight([char('guardian', 'terran', ['shield'])]), 1.3);
    expect(s.battle.barrier.hp).toBeLessThan(s.battle.barrier.max);
    expect(s.battle.teamHp).toBeCloseTo(G.teamStats(s).hp, 0);
    expect(s.battle.fx.some((f) => f.type === 'barrier')).toBe(true);
  });

  it('Androiden: Reaktivpanzer wirft Schaden zurück', () => {
    const team = [char('soldier', 'android', []), char('soldier', 'android', [])];
    const { s, ev } = run(fight(team), 1.3);
    expect(ev.some((e) => e.reflected > 0)).toBe(true);
    expect(s.battle.fx.some((f) => f.type === 'reflect')).toBe(true);
  });

  it('Sanitäter-Synergie: Notfall-Stim fängt den tödlichen Treffer ab, einmal pro Gegner', () => {
    const team = [char('medic', 'terran', []), char('medic', 'terran', [])];
    let s = fight(team, { atk: 1e6 });
    s = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, cast: { id: 'claw', t: 1.19, wind: 1.2 } } } };
    let r = G.tick(s, 0.05);
    expect(r.events.stim).toBe(true);
    expect(r.state.battle.teamHp).toBeGreaterThan(0);
    const { s: after } = run(r.state, 1.5);
    expect(after.battle.recoverIn).toBeGreaterThan(0);
  });

  it('Jäger-Synergie: Exekution unter 25 % (normale Gegner)', () => {
    const team = [char('hunter', 'terran', []), char('hunter', 'terran', [])];
    let s = fight(team, { hp: 24, maxHp: 100 });
    const r = G.tick(s, 0.01);
    expect(r.events.executed).toBe(true);
    expect(r.events.kills).toBe(1);
  });

  it('Überladung feuert alle 6 s einen großen Schuss', () => {
    const { ev } = run(fight([char('soldier', 'terran', ['overcharge'])], { atk: 0 }), 12.2);
    expect(ev.filter((e) => e.burst > 0)).toHaveLength(2);
  });

  it('Anführer: Sturmangriff am Anfang eines Bosskampfs', () => {
    const zones = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [G.zoneKey('p1', 'r1', i + 1), { kills: 15, cleared: i < 19 }]));
    let s = G.travel({ ...withTeam([char('soldier', 'terran', ['leader'])]), zones }, 'p1', 'r1', 20);
    s = G.challengeBoss(s);
    expect(s.battle.rush).toBe(10);
  });

  it('Sabotage: Gegner holen langsamer aus', () => {
    const slow = run(fight([char('engineer', 'terran', ['sabotage'])]), 1.3).s.battle.enemy.hitSeq ?? 0;
    const normal = run(fight([char('engineer', 'terran', [])]), 1.3).s.battle.enemy.hitSeq ?? 0;
    expect(normal).toBe(1);
    expect(slow).toBe(0);
  });

  const withVeh = (s, id, level = 1) => ({ ...s, vehicles: { owned: { [id]: level }, active: id } });

  it('Späh-Gleiter: der nächste Gegner erscheint früher', () => {
    const base = G.resetBattle(withTeam([char('soldier', 'terran', [])]));
    expect(G.teamStats(base).spawnMult).toBe(1);
    const s = withVeh(base, 'scout');
    expect(G.teamStats(s).spawnMult).toBeCloseTo(0.7, 5);
    expect(G.teamStats(withVeh(base, 'scout', 10)).spawnMult).toBeCloseTo(1 - 0.7, 5); // Deckel
  });

  it('Sturmläufer: Hinterhalt gilt nur kurz nach dem Auftauchen', () => {
    const dmgAfter = (s, secs) => {
      let st = s;
      const hp0 = st.battle.enemy.hp;
      st = run(st, secs).s;
      return hp0 - st.battle.enemy.hp;
    };
    const base = fight([char('soldier', 'terran', [])]);
    const plain = dmgAfter(base, 2);
    const amb = dmgAfter(withVeh(base, 'striker'), 2);
    expect(amb).toBeGreaterThan(plain * 1.6);
    // nach dem Hinterhalt kein Mehrschaden mehr
    let st = run(withVeh(base, 'striker'), 3.5).s;
    const hp = st.battle.enemy.hp;
    st = run(st, 1).s;
    const rate = hp - st.battle.enemy.hp;
    expect(rate).toBeLessThan(plain * 0.8);
  });

  it('Belagerungsläufer: Mörserschuss in festem Takt', () => {
    const base = fight([char('soldier', 'terran', [])]);
    const { s, ev } = run(withVeh(base, 'titan'), 9.5);
    expect(ev.some((e) => e.shell > 0)).toBe(true);
    expect(G.teamStats(s).shell).toBeGreaterThan(0);
    expect(run(base, 9.5).ev.some((e) => e.shell > 0)).toBe(false);
  });

  it('Stampfer: Stampfschlag lässt den Gegner in festem Takt taumeln', () => {
    const base = fight([char('soldier', 'terran', [])], { atk: 0 });
    expect(run(base, 13.5).ev.some((e) => e.stomp > 0)).toBe(false);
    const { s, ev } = run(withVeh(base, 'stomper'), 13.5);
    expect(ev.some((e) => e.stomp > 0)).toBe(true);
    expect(s.battle.enemy.stagger).toBeGreaterThan(0);
  });

  it('Prisma-Panzer: Schaden steigt, je länger derselbe Gegner lebt', () => {
    const base = withVeh(fight([char('soldier', 'terran', [])]), 'prism');
    const dmg = (s, secs) => { const hp = s.battle.enemy.hp; const r = run(s, secs).s; return [hp - r.battle.enemy.hp, r]; };
    const [early, s1] = dmg(base, 1);
    const [late] = dmg({ ...s1, battle: { ...s1.battle, enemy: { ...s1.battle.enemy, age: 10 } } }, 1);
    expect(late).toBeGreaterThan(early * 1.25);
    expect(late).toBeLessThan(early * 1.45);
  });

  it('Minenraupe: neue Gegner verlieren beim Auftauchen Leben (Bosse die Hälfte)', () => {
    const base = fight([char('soldier', 'terran', [])]);
    const hpAfter = (s, boss) => { const t = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, boss } } }; return run(t, 0.1).s.battle.enemy; };
    const plain = hpAfter(base, false);
    const mined = hpAfter(withVeh(base, 'miner'), false);
    expect((plain.maxHp - mined.hp) / plain.maxHp).toBeGreaterThan(0.07);
    const boss = hpAfter(withVeh(base, 'miner'), true);
    expect(boss.maxHp - boss.hp).toBeLessThan((plain.maxHp - mined.hp) * 0.75);
    expect(run(withVeh(base, 'miner'), 0.1).s.battle.fx.some((f) => f.type === 'mine')).toBe(true);
  });

  it('Landungsschiff: Landungswelle nur zum Boss-Kampf, plus ein Bodenplatz', () => {
    const base = fight([char('soldier', 'terran', [])], { boss: true });
    expect(run(base, 0.1).ev.some((e) => e.drop > 0)).toBe(false);
    const { ev } = run(withVeh(base, 'dropship'), 0.1);
    expect(ev.some((e) => e.drop > 0)).toBe(true);
    expect(G.teamSlots(withVeh(base, 'dropship')).ground).toBe(G.teamSlots(base).ground + 1);
    const trash = run(withVeh(fight([char('soldier', 'terran', [])]), 'dropship'), 0.1).ev;
    expect(trash.some((e) => e.drop > 0)).toBe(false);
  });

  it('Drohnenträger: Köderdrohne fängt Treffer ab und lädt nach', () => {
    const hurt = (s, secs) => G.teamStats(s).hp - run(s, secs).s.battle.teamHp;
    const base = fight([char('soldier', 'terran', [])], { atk: 50 });
    const plain = hurt(base, 1.5);
    expect(plain).toBeGreaterThan(0);
    const carr = withVeh(base, 'carrier');
    const { s, ev } = run(carr, 1.5);
    expect(ev.some((e) => e.decoyed > 0)).toBe(true);
    expect(G.teamStats(s).hp - s.battle.teamHp).toBeLessThan(plain);
    expect(s.battle.decoys).toBe(0);
    const calm = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, atk: 0 } } };
    expect(run(calm, 7).s.battle.decoys).toBeGreaterThan(0);
  });

  it('Schwebe-Artillerie: Deckungsfeuer nur unter halbem Teamleben', () => {
    const base = fight([char('soldier', 'terran', [])], { atk: 50 });
    const dmgAt = (s, frac) => { const t = { ...s, battle: { ...s.battle, teamHp: G.teamStats(s).hp * frac } }; const r = run(t, 1.5); return [G.teamStats(t).hp * frac - r.s.battle.teamHp, r.ev]; };
    const art = withVeh(base, 'artillery');
    const [full, evFull] = dmgAt(art, 0.9);
    expect(evFull.some((e) => e.covered > 0)).toBe(false);
    const [low, evLow] = dmgAt(art, 0.45);
    const [plainLow] = dmgAt(base, 0.45);
    expect(evLow.some((e) => e.covered > 0)).toBe(true);
    expect(low).toBeLessThan(plainLow);
    expect(full).toBeGreaterThan(0);
  });

  it('Jagdbike: jeder 5. Abschuss bringt 50 % mehr Credits', () => {
    const killAll = (s) => {
      let st = s; const gains = [];
      for (let i = 0; i < 5; i++) {
        st = { ...st, battle: { ...st.battle, spawnIn: 0, enemy: { ...st.battle.enemy, hp: 1, maxHp: 1, atk: 0, boss: false } } };
        const c0 = st.credits;
        st = run(st, 0.3).s;
        gains.push(st.credits - c0);
      }
      return gains;
    };
    const base = fight([char('soldier', 'terran', [])], { atk: 0 });
    const plain = killAll(base);
    const bike = killAll(withVeh(base, 'bike'));
    expect(plain[4]).toBeGreaterThan(0);
    expect(bike[4]).toBeGreaterThan(bike[3] * 1.35);
    expect(plain[4]).toBeLessThan(plain[3] * 1.2);
  });

  it('keine zwei Eigenschaften oder Synergien teilen sich denselben Werteschlüssel', () => {
    const seen = {};
    const note = (key, who) => { (seen[key] ??= new Set()).add(who); };
    // Eigenschaften
    for (const [id, t] of Object.entries(TRAITS_ALL)) for (const k of Object.keys({ ...t.self, ...t.team })) note(k, `trait:${id}`);
    for (const syn of SYNERGIES_ALL) for (const k of Object.keys(syn.tiers[0].bonus)) note(k, `syn:${syn.id}`);
    for (const [id, v] of Object.entries(VEHICLES_ALL)) for (const k of Object.keys(v.bonus)) note(k, `veh:${id}`);
    const dupes = Object.entries(seen).filter(([, who]) => who.size > 1).map(([k, who]) => `${k}: ${[...who].join(', ')}`);
    expect(dupes).toEqual([]);
  });
});

import { milestoneMult, nextMilestone, levelMult } from './engine.js';
describe('Level-Meilensteine', () => {
  it('verdoppelt den Schaden bei 25/50/100', () => {
    expect(milestoneMult(24)).toBe(1);
    expect(milestoneMult(25)).toBe(2);
    expect(milestoneMult(50)).toBe(4);
    expect(milestoneMult(100)).toBe(8);
    expect(levelMult(25) / levelMult(24)).toBeGreaterThan(2);
    expect(nextMilestone(30)).toBe(50);
    expect(nextMilestone(100)).toBe(null);
  });
});

describe('Versorgungsabwurf', () => {
  it('erscheint nach DROP.every Sekunden, ist abholbar und läuft ab', () => {
    let s = G.newCrewGame(1);
    expect(G.dropAvailable(s)).toBe(false);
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
    const { state } = G.simulateOffline(G.newCrewGame(1), 3600);
    expect(G.dropAvailable(state)).toBe(false);
  });
});

describe('Auto-Upgrade (Kommando-Skill)', () => {
  const withSkill = (s, on = true) => ({ ...s, command: { ...s.command, points: 10, skills: { autopilot: 1 } }, autoUpgrade: on, credits: 100000 });

  it('ist ohne Skill und ohne Schalter aus', () => {
    const s = { ...G.newCrewGame(), credits: 100000 };
    expect(G.autoUpgrade({ ...s, autoUpgrade: true }).roster[0].level).toBe(1);
    expect(G.autoUpgrade(withSkill(s, false)).roster[0].level).toBe(1);
  });

  it('gibt Credits ins Teammitglied aus und lässt die Rücklage stehen', () => {
    const s = withSkill(G.newCrewGame());
    const next = G.autoUpgrade(s);
    expect(next.roster[0].level).toBeGreaterThan(1);
    expect(next.credits).toBeGreaterThanOrEqual(s.credits * G.AUTO_UPGRADE.reserve);
  });

  it('läuft über tick mit und lässt Credits unter der Rücklage', () => {
    const s = withSkill(G.newCrewGame());
    const after = G.tick(s, 0.1).state;
    expect(after.roster[0].level).toBeGreaterThan(1);
    expect(after.credits).toBeGreaterThanOrEqual(s.credits * G.AUTO_UPGRADE.reserve - 1);
  });

  it('setAutoUpgrade schaltet um', () => {
    expect(G.setAutoUpgrade(G.newCrewGame(), true).autoUpgrade).toBe(true);
  });
});

describe('Schrittweite (tickSteps)', () => {
  // Zone 15, starkes Team: pro Stunde viele Abschüsse, so fällt die Quantelung durch lange Ticks auf
  function farmState() {
    let s = G.newCrewGame(0);
    s = { ...s, roster: s.roster.map((c) => ({ ...c, level: 60 })), autoAdvance: false, location: { planet: 'p1', region: 'r1', zone: 'z3', zoneIndex: 3 } };
    s.market = { ...s.market, refreshIn: 1e9 };
    return G.resetBattle(s);
  }
  const hour = (dt, fn) => {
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
    expect(hour(2, (s, dt) => G.tick(s, dt, () => 0.5))).toBeLessThan(hour(0.15, (s, dt) => G.tick(s, dt, () => 0.5)) * 0.8);
  });

  it('tickSteps liefert bei jeder Schrittlänge fast dasselbe Einkommen', () => {
    // Referenz = Teilschritt 0,25 s. (Unterhalb davon wirkt die Spawn-Pause noch ±10 %, das bleibt wie bisher.)
    const ref = hour(0.25, (s, dt) => G.tickSteps(s, dt, () => 0.5));
    for (const dt of [0.25, 0.5, 1, 2, 8]) {
      const k = hour(dt, (s, d) => G.tickSteps(s, d, () => 0.5));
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
    const s = G.newCrewGame(1);
    expect(G.simulateOffline(s, 60).summary.capped).toBe(false);
    const r = G.simulateOffline(s, G.OFFLINE_CAP + 600);
    expect(r.summary.capped).toBe(true);
    expect(r.summary.seconds).toBe(G.OFFLINE_CAP);
  }, 60000);
});

describe('Auto-Upgrade nur per Kommando-Skill', () => {
  it('auch nach vielen Gebietsbossen nicht ohne Skill', () => {
    const s = G.newCrewGame(1);
    expect(G.autoUpgradeUnlocked(s)).toBe(false);
    expect(G.autoUpgradeUnlocked({ ...s, stats: { ...s.stats, bossKills: 5 } })).toBe(false);
  });
});
