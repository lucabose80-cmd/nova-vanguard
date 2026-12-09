import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { MARKET_REFRESH, MAX_ARMOR } from './data.js';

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
    expect(s.market.offers).toHaveLength(4);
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
    expect(c.traits).toHaveLength(1);
    expect(e.traits).toHaveLength(2);
    expect(new Set(e.traits).size).toBe(2);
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
    expect(loaded.market.offers).toHaveLength(4);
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
    const st = G.synergyStatus(['soldier', 'guardian', 'medic', 'sniper'].map((k, i) => char(k, ['terran', 'android', 'xeno', 'colonist'][i], [])));
    expect(st.find((x) => x.id === 'allround').active).toBe(true);
    expect(st.filter((x) => x.kind === 'origin').every((x) => !x.active)).toBe(true);
    const snipers = G.teamStats(withTeam([char('sniper', 'xeno', []), char('sniper', 'colonist', [])]));
    expect(snipers.bossAtk).toBeCloseTo(snipers.atk * 1.4);
  });

  it('Großwildjäger macht mehr Schaden am Boss', () => {
    const ts = G.teamStats(withTeam([char('sniper', 'terran', ['bossHunter'])]));
    expect(ts.bossAtk).toBeCloseTo(ts.atk * 1.6);
  });

  it('Plünderer und Kolonisten bringen mehr Credits', () => {
    const ts = G.teamStats(withTeam([char('soldier', 'colonist', ['scavenger']), char('soldier', 'colonist', [])]));
    expect(ts.creditMult).toBeCloseTo(1 + 0.1 + 0.2);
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
      if (s.roster.length < 4) {
        // gieriger Spieler: kauft das günstigste verfügbare Angebot
        const idx = s.market.offers
          .map((o, i) => (o ? i : -1))
          .filter((i) => i >= 0)
          .sort((a, b) => G.offerPrice(s, s.market.offers[a]) - G.offerPrice(s, s.market.offers[b]))[0];
        if (idx !== undefined && G.canBuy(s, idx)) s = G.buyOffer(s, idx);
      }
      const cheapest = [...s.roster].sort((a, b) => G.upgradeCost(a) - G.upgradeCost(b))[0];
      if (s.roster.length >= 4 && s.credits >= G.upgradeCost(cheapest)) s = G.upgrade(s, cheapest.id);
      const ts = G.teamStats(s);
      const survive = ts.hp / Math.max(0.01, 35 * (1 - ts.armor) - ts.heal);
      if (G.canChallengeBoss(s) && s.battle.teamHp >= ts.hp * 0.9 && ts.bossAtk * survive > 6000 * 1.1) s = G.challengeBoss(s);
    }
    console.log(`Zone 1 erobert nach ${Math.round(t / 60)} Min., Crew ${s.roster.length}, Level ${s.roster.map((c) => c.level).join('/')}`);
    expect(G.zoneProgress(s).cleared).toBe(true);
    expect(t).toBeGreaterThan(5 * 60);
    expect(t).toBeLessThan(60 * 60);
  });
});
