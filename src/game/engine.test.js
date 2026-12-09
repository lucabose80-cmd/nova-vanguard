import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { MARKET_REFRESH, MARKET_SIZE, MAX_ARMOR, TEAM_SLOTS, VEHICLES, CLASSES, SUBCLASSES, subclassesOf } from './data.js';

const run = (s, seconds, dt = 0.1) => {
  for (let t = 0; t < seconds; t += dt) s = G.tick(s, dt).state;
  return s;
};

describe('engine', () => {
  it('startet mit einem Soldaten im Team', () => {
    const s = G.newGame();
    expect(s.roster).toHaveLength(1);
    expect(s.team).toEqual([s.roster[0].id]);
    expect(s.credits).toBe(0);
  });

  it('besiegt Gegner und verdient Credits', () => {
    const s = run(G.newGame(), 30);
    expect(s.stats.kills).toBeGreaterThan(0);
    expect(s.credits).toBeGreaterThan(0);
  });

  it('kauft gezielt aus dem Markt, nur mit genug Credits', () => {
    let s = G.newGame();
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
    const s = G.newGame();
    const c = G.generateCandidate(Math.random, { rarity: 'common' });
    const e = G.generateCandidate(Math.random, { rarity: 'epic' });
    const own = (x) => x.traits.filter((t) => t !== SUBCLASSES[x.subclassId].perk);
    expect(own(c)).toHaveLength(1);
    expect(own(e)).toHaveLength(2);
    expect(new Set(e.traits).size).toBe(e.traits.length);
    expect(G.offerPrice(s, e)).toBeGreaterThan(G.offerPrice(s, c));
  });

  it('erster Marktplatz passt zur Herkunft des Teams', () => {
    let s = G.newGame();
    for (let i = 0; i < 20; i++) {
      s = { ...s, credits: 1e6 };
      s = G.rerollMarket(s);
      expect(s.market.offers[0].origin).toBe('terran');
    }
  });

  it('Markt erneuert sich nach Ablauf der Zeit, Neu würfeln kostet', () => {
    let s = G.newGame();
    const before = s.market.offers.map((o) => o.id);
    const r = G.tick(s, MARKET_REFRESH + 1);
    expect(r.events.marketRefreshed).toBe(true);
    expect(r.state.market.offers.map((o) => o.id)).not.toEqual(before);
    expect(G.rerollMarket(s)).toBe(s); // keine Credits
    s = { ...s, credits: 100 };
    expect(G.rerollMarket(s).credits).toBe(100 - G.rerollCost(s));
  });

  it('entlässt nur Crew außerhalb des Teams', () => {
    let s = { ...G.newGame(), credits: 1e6 };
    s = G.buyOffer(s, 0);
    const id = s.roster[1].id;
    expect(G.dismiss(s, id)).toBe(s);
    s = G.toggleTeam(s, id);
    s = G.dismiss(s, id);
    expect(s.roster).toHaveLength(1);
  });

  it('upgradet Charaktere', () => {
    let s = { ...G.newGame(), credits: 100 };
    const id = s.roster[0].id;
    s = G.upgrade(s, id);
    expect(s.roster[0].level).toBe(2);
    expect(s.credits).toBe(88);
  });

  it('alte Spielstände (v1) werden übernommen', () => {
    const s = G.newGame();
    const old = { ...s, version: 1, market: undefined, roster: s.roster.map(({ origin, traits, ...c }) => c) };
    const loaded = G.deserialize(JSON.stringify(old));
    expect(loaded.version).toBe(G.SAVE_VERSION);
    expect(loaded.roster[0].origin).toBeDefined();
    expect(loaded.roster[0].traits).toEqual(['overcharge']);
    expect(loaded.market.offers).toHaveLength(MARKET_SIZE);
  });

  it('lässt das letzte Teammitglied nicht entfernen', () => {
    const s = G.newGame();
    expect(G.toggleTeam(s, s.roster[0].id)).toBe(s);
  });

  it('Boss erst nach allen Wellen, Sieg erobert die Zone', () => {
    let s = G.newGame();
    expect(G.canChallengeBoss(s)).toBe(false);
    s = { ...s, zones: { z1: { kills: 15, cleared: false } } };
    s = G.challengeBoss(s);
    expect(s.battle.enemy.boss).toBe(true);
    s = { ...s, battle: { ...s.battle, enemy: { ...s.battle.enemy, hp: 0.01 } } };
    s = G.tick(s, 0.1).state;
    expect(G.zoneProgress(s).cleared).toBe(true);
  });

  it('Offline-Fortschritt ist begrenzt und bringt Credits', () => {
    const s = G.newGame();
    const { summary } = G.simulateOffline(s, 100 * 3600);
    expect(summary.seconds).toBe(G.OFFLINE_CAP);
    expect(summary.credits).toBeGreaterThan(0);
  });

  it('Speichern und Laden ergibt denselben Zustand', () => {
    const s = run(G.newGame(), 5);
    expect(G.deserialize(G.serialize(s))).toEqual(s);
    expect(G.deserialize('kaputt')).toBeNull();
  });
});

const char = (classId, origin, traits, level = 1) => ({ ...G.makeCharacter(classId, 'common', 'Test', { origin, traits }), level });
const withTeam = (members) => {
  const s = G.newGame();
  return { ...s, roster: members, team: members.map((c) => c.id) };
};

describe('Eigenschaften und Synergien', () => {
  it('Überladung und Panzerhaut wirken auf den Charakter selbst', () => {
    const plain = G.charStats(char('soldier', 'terran', []));
    expect(G.charStats(char('soldier', 'terran', ['overcharge'])).atk).toBeCloseTo(plain.atk * 1.3);
    expect(G.charStats(char('soldier', 'terran', ['tough'])).hp).toBeCloseTo(plain.hp * 1.35);
  });

  it('Schildgenerator senkt den erlittenen Schaden, mit Obergrenze', () => {
    expect(G.teamStats(withTeam([char('soldier', 'terran', ['shield'])])).armor).toBeCloseTo(0.1);
    const tanks = ['android', 'android', 'android', 'android'].map(() => char('guardian', 'android', ['shield']));
    expect(G.teamStats(withTeam(tanks)).armor).toBe(MAX_ARMOR);
  });

  it('Herkunft-Synergie ab 2 und stärker ab 3', () => {
    const base = G.teamStats(withTeam([char('soldier', 'terran', []), char('guardian', 'xeno', [])])).atk;
    const two = G.teamStats(withTeam([char('soldier', 'terran', []), char('guardian', 'terran', [])])).atk;
    expect(two).toBeCloseTo(base * 1.15);
    const st = G.synergyStatus([char('soldier', 'terran', []), char('medic', 'terran', []), char('sniper', 'terran', [])]);
    expect(st.find((x) => x.id === 'terran').tier).toBe(1);
  });

  it('Klassen-Synergie und Allrounder', () => {
    const st = G.synergyStatus(['soldier', 'guardian', 'medic', 'sniper'].map((k, i) => char(k, ['terran', 'android', 'xeno', 'pirate'][i], [])));
    expect(st.find((x) => x.id === 'allround').active).toBe(true);
    expect(st.filter((x) => x.kind === 'origin').every((x) => !x.active)).toBe(true);
    const snipers = G.teamStats(withTeam([char('sniper', 'xeno', []), char('sniper', 'pirate', [])]));
    expect(snipers.bossAtk).toBeCloseTo(snipers.atk * 1.4);
  });

  it('Großwildjäger macht mehr Schaden am Boss', () => {
    const ts = G.teamStats(withTeam([char('sniper', 'terran', ['bossHunter'])]));
    expect(ts.bossAtk).toBeCloseTo(ts.atk * 1.6);
  });

  it('Plünderer und Kolonisten bringen mehr Credits', () => {
    const ts = G.teamStats(withTeam([char('soldier', 'pirate', ['scavenger']), char('soldier', 'pirate', [])]));
    expect(ts.creditMult).toBeCloseTo(1 + 0.1 + 0.2);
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
    // Feldwerkstatt verdoppelt die Drohne, Sabotage gibt +10 %
    const base = turret.atk + G.charStats(sub('engineer', 'saboteur')).atk;
    expect(two.atk).toBeCloseTo((base + turret.drone) * 1.1);
  });

  it('Kopfgeld erhöht die Boss-Belohnung', () => {
    const ts = G.teamStats(withTeam([sub('hunter', 'trapper'), sub('hunter', 'jetpack', [], 'xeno')]));
    expect(ts.bossCreditMult).toBeCloseTo(1 + 0.25 + 0.5);
    expect(ts.creditMult).toBe(1);
  });

  it('Spielstand v2 wird auf Unterklassen und Fraktionen gehoben', () => {
    const s = G.newGame();
    const old = {
      ...s,
      version: 2,
      roster: [{ id: 'x', name: 'A', classId: 'medic', rarity: 'common', level: 2, origin: 'colonist', traits: ['nanoHeal'] }],
      team: ['x'],
    };
    const loaded = G.deserialize(JSON.stringify(old));
    expect(loaded.version).toBe(3);
    expect(loaded.roster[0]).toMatchObject({ origin: 'pirate', subclassId: 'fieldmedic', traits: ['healDrone'] });
  });
});

describe('Fahrzeuge', () => {
  const won = (s) => ({ ...s, credits: 1e6, stats: { ...s.stats, bossKills: 1 } });

  it('Hangar erst nach dem ersten Boss', () => {
    const s = { ...G.newGame(), credits: 1e6 };
    expect(G.hangarUnlocked(s)).toBe(false);
    expect(G.buyVehicle(s, 'transport')).toBe(s);
    expect(G.hangarUnlocked(won(s))).toBe(true);
  });

  it('Kauf zieht Credits ab und setzt das erste Fahrzeug ein', () => {
    const s = G.buyVehicle(won(G.newGame()), 'walker');
    expect(s.credits).toBe(1e6 - VEHICLES.walker.cost);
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
    const base = G.teamStats(s).atk;
    s = G.buyVehicle(s, 'walker');
    expect(G.teamStats(s).atk).toBeCloseTo(base * 1.2);
    expect(G.teamStats(s).armor).toBeCloseTo(0.08);
    const cost = G.vehicleUpgradeCost('walker', 1);
    const before = s.credits;
    s = G.upgradeVehicle(s, 'walker');
    expect(before - s.credits).toBe(cost);
    expect(G.teamStats(s).atk).toBeCloseTo(base * 1.25);
  });

  it('alte Spielstände ohne Fahrzeuge funktionieren', () => {
    const { vehicles, ...old } = G.newGame();
    expect(G.activeVehicle(old)).toBeNull();
    expect(G.teamSlots(old)).toEqual(TEAM_SLOTS);
  });
});

// Grobe Balancing-Simulation: ein "gieriger" Spieler bis zum Zonen-Boss
describe('balancing', () => {
  it('Zone 1 ist in vernünftiger Zeit schaffbar', () => {
    let s = G.newGame();
    let t = 0;
    const dt = 0.5;
    while (t < 3 * 3600 && !G.zoneProgress(s).cleared) {
      s = G.tick(s, dt).state;
      t += dt;
      if (s.roster.length < (TEAM_SLOTS.ground + TEAM_SLOTS.air)) {
        // gieriger Spieler: kauft das günstigste verfügbare Angebot
        const idx = s.market.offers
          .map((o, i) => (o ? i : -1))
          .filter((i) => i >= 0)
          .sort((a, b) => G.offerPrice(s, s.market.offers[a]) - G.offerPrice(s, s.market.offers[b]))[0];
        if (idx !== undefined && G.canBuy(s, idx)) s = G.buyOffer(s, idx);
      }
      const cheapest = [...s.roster].sort((a, b) => G.upgradeCost(a) - G.upgradeCost(b))[0];
      if (s.roster.length >= (TEAM_SLOTS.ground + TEAM_SLOTS.air) && s.credits >= G.upgradeCost(cheapest)) s = G.upgrade(s, cheapest.id);
      const ts = G.teamStats(s);
      const boss = G.currentZone(s).boss;
      const survive = ts.hp / Math.max(0.01, boss.atk * (1 - ts.armor) - ts.heal);
      if (G.canChallengeBoss(s) && s.battle.teamHp >= ts.hp * 0.9 && ts.bossAtk * survive > boss.hp * 1.1) s = G.challengeBoss(s);
    }
    console.log(`Zone 1 erobert nach ${Math.round(t / 60)} Min., Crew ${s.roster.length}, Level ${s.roster.map((c) => c.level).join('/')}`);
    expect(G.zoneProgress(s).cleared).toBe(true);
    expect(t).toBeGreaterThan(5 * 60);
    expect(t).toBeLessThan(60 * 60);
  });
});
