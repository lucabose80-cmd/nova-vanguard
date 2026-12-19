import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import { WORLD } from './data.js';
import { PLAYER, SECTOR, WAR, JUMPS } from './warData.js';

/** Spielstand mit ganz Kepler-7 erobert und starkem Team. */
function veteranGame(level = 200) {
  let s = G.newCrewGame();
  const zones = {};
  for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
  const roster = [0, 1, 2, 3, 4, 5].map((i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'soldier', 'guardian'][i], 'rare'), level }));
  s = { ...s, zones, roster, team: roster.slice(0, 4).map((c) => c.id), fleet: { ship: true } };
  return s;
}

const fixed = (v) => () => v;
/** advanceWar, danach angekommene Flotten sofort austragen (Anflugzeit überspringen). */
function advFlush(s, dt, rng) {
  const a = W.advanceWar(s, dt, rng);
  if (!a.state.war.incoming?.length) return a;
  const war = { ...a.state.war, incoming: a.state.war.incoming.map((i) => ({ ...i, arrive: 0 })) };
  const b = W.advanceWar({ ...a.state, war }, 0.01, rng);
  return { state: b.state, events: { ...a.events, ...b.events } };
}

/** Krieg beitreten und alle Sprungpunkte öffnen (für Tests ohne Wegeregeln). */
function joinOpen(level) {
  const s = W.joinWar(veteranGame(level));
  return { ...s, war: { ...s.war, jumps: Object.fromEntries(Object.keys(JUMPS).map((j) => [j, 'gate'])) } };
}

function capture(s, pid, idx, rng = fixed(0.99)) {
  s = W.startOperation(s, pid, idx);
  return W.advanceWar(s, s.war.op.total + 1, rng).state;
}

/** Alle Gebiete und danach das HQ erobern. */
function conquer(s, pid) {
  for (let i = 0; i < W.planetDef(pid).regions.length; i++) s = capture(s, pid, i);
  return capture(s, pid, W.HQ);
}

describe('Galaxiekrieg', () => {
  it('erst nach ganz Kepler-7 freigeschaltet', () => {
    expect(W.warUnlocked(G.newCrewGame())).toBe(false);
    expect(W.joinWar(G.newCrewGame()).war.joined).toBeFalsy();
    const s = joinOpen();
    expect(s.war.joined).toBe(true);
  });

  it('Sektor startet komplett in KI-Hand', () => {
    const war = W.newWar();
    for (const p of SECTOR.planets) expect(war.sector[p.id].owners.every((o) => o === p.owner)).toBe(true);
  });

  it('Operation erobert ein Gebiet, bringt Beute und Schild', () => {
    let s = joinOpen();
    const credits = s.credits;
    s = capture(s, 'w1', 0);
    expect(s.war.sector.w1.owners[0]).toBe(PLAYER);
    expect(s.war.sector.w1.shield).toBeGreaterThan(0);
    expect(s.credits).toBeGreaterThan(credits);
    expect(s.war.op).toBeNull();
  });

  it('zu schwaches Team scheitert', () => {
    let s = joinOpen(1);
    s = capture(s, 'w1', 0);
    expect(s.war.sector.w1.owners[0]).toBe('rust');
  });

  it('Teilbonus pro Gebiet, HQ macht den Planeten deins, schwächer bei Verlust', () => {
    let s = joinOpen();
    s = capture(s, 'w1', 0);
    expect(W.warBonus(s).credits).toBeCloseTo(0.15 * 0.5 / 3);
    s = capture(s, 'w1', 1);
    s = capture(s, 'w1', 2);
    expect(s.war.sector.w1.claimed).toBe(false);
    expect(W.warBonus(s).credits).toBeCloseTo(0.075);
    s = capture(s, 'w1', W.HQ);
    expect(s.war.sector.w1.claimed).toBe(true);
    const full = W.warBonus(s).credits;
    expect(full).toBeCloseTo(0.15);
    // KI erobert ein Gebiet zurück (ohne Garnison, ohne Schild)
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1: { ...s.war.sector.w1, shield: 0 } }, aiClock: 0 } };
    s = advFlush(s, 1, fixed(0)).state;
    expect(W.playerRegions(s.war, 'w1')).toBe(2);
    expect(s.war.sector.w1.claimed).toBe(true); // HQ hält noch
    expect(W.warBonus(s).credits).toBeCloseTo(0.15 * (0.5 + 0.5 * 2 / 3));
  });

  it('weitere Planeten zählen abnehmend', () => {
    let s = joinOpen(220);
    for (const pid of ['w1', 'w2']) s = conquer(s, pid);
    const list = W.warBonusList(s);
    expect(list[0].factor).toBeCloseTo(1);
    expect(list[1].factor).toBeCloseTo(WAR.diminish);
  });

  it('Systembonus nur bei allen Planeten des Systems, im PvP ohne Kampfboni', () => {
    let s = joinOpen(220);
    const own = (st, pid) => ({ ...st, war: { ...st.war, sector: { ...st.war.sector, [pid]: { ...st.war.sector[pid], owners: [PLAYER, PLAYER, PLAYER], hq: PLAYER, claimed: true, claimSeq: 1 } } } });
    s = own(s, 'w3');
    expect(W.systemProgress(s, 's3').active).toBe(false);
    const before = W.warBonus(s).heal ?? 0;
    s = own(s, 'w5');
    expect(W.systemProgress(s, 's3').active).toBe(true);
    expect(W.systemBonus(s).hpPct).toBeCloseTo(0.05);
    expect(W.warBonus(s).heal).toBeGreaterThan(before);
    expect(W.warBonus(s, { pvp: true }).hpPct ?? 0).toBeLessThan(W.warBonus(s).hpPct);
    // Verlust eines Planeten beendet den Bonus
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w5: { ...s.war.sector.w5, owners: ['swarm', 'swarm', 'swarm'], hq: 'swarm', claimed: false } } } };
    expect(W.systemProgress(s, 's3').active).toBe(false);
    expect(W.prestigeBonus(own(own(joinOpen(220), 'w6'), 'w7'), {}).atk).toBeLessThanOrEqual(WAR.combatCap);
  });

  it('Kampfboni aus Krieg und Kommando sind gedeckelt', () => {
    let s = joinOpen();
    s = { ...s, command: { ...s.command, skills: { firepower: 10, plating: 10 } } };
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w2: { ...s.war.sector.w2, owners: [PLAYER, PLAYER, PLAYER], hq: PLAYER, claimed: true, claimSeq: 1 } } } };
    const b = W.prestigeBonus(s);
    expect(b.atk).toBeLessThanOrEqual(WAR.combatCap);
    expect(b.hpPct).toBeLessThanOrEqual(WAR.combatCap);
    expect(W.commandBonus(s, { pvp: true }).atk).toBe(WAR.pvpCommandCap);
  });

  it('Garnison verteidigt; Garnisonierte können nicht ins Team', () => {
    let s = joinOpen(320);
    s = conquer(s, 'w1');
    const reserve = s.roster.slice(4).map((c) => c.id);
    s = W.setGarrison(s, 'w1', reserve);
    expect(W.garrisonOf(s, 'w1')).toEqual(reserve);
    expect(G.toggleTeam(s, reserve[0])).toBe(s);
    expect(G.dismiss(s, reserve[0])).toBe(s);
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1: { ...s.war.sector.w1, shield: 0 } }, aiClock: 0 } };
    s = advFlush(s, 1, fixed(0.5)).state;
    expect(W.playerRegions(s.war, 'w1')).toBe(3);
  });

  it('Überdehnung schwächt Garnisonen', () => {
    let s = joinOpen(320);
    const reserve = s.roster.slice(4).map((c) => c.id);
    s = capture(s, 'w1', 0);
    s = W.setGarrison(s, 'w1', reserve);
    const before = W.playerGarrisonPower(s, 'w1');
    s = capture(s, 'w2', 0);
    s = capture(s, 'w4', 0);
    s = capture(s, 'h1', 0);
    expect(W.overextension(s)).toBe(1);
    expect(W.playerGarrisonPower(s, 'w1')).toBeLessThan(before);
  });

  it('Planetengrenze: über Kommandolimit + overreach keine neuen Planeten, Veteranen-Saisons heben sie', () => {
    let s = joinOpen(320);
    expect(W.planetCap(s)).toBe(WAR.baseCommandLimit + WAR.overreach);
    for (const pid of ['w1', 'w2', 'w4', 'h1']) s = capture(s, pid, 0);
    expect(W.heldCount(s)).toBe(W.planetCap(s));
    expect(W.canExpandTo(s, 'h2')).toBe(false);
    expect(W.canAttack(s, 'h2', 0)).toBe(false);
    expect(W.canExpandTo(s, 'w1')).toBe(true); // gehaltene Planeten bleiben angreifbar (Rest-Gebiete, HQ)
    const vet = { ...s, account: { ...s.account, veteran: 5 } };
    expect(W.commandLimit(vet)).toBe(WAR.baseCommandLimit + WAR.veteranCommandMax * WAR.veteranCommand);
    expect(W.canExpandTo(vet, 'h2')).toBe(true);
  });

  it('KI greift höchstens aiDailyCap mal pro Tag an', () => {
    let s = joinOpen();
    s = capture(s, 'w1', 0);
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1: { ...s.war.sector.w1, shield: 0 } } } };
    let attacks = 0;
    for (let h = 0; h < 24; h++) {
      const r = W.advanceWar(s, 3600, fixed(0.99));
      s = r.state;
      if (r.events.lost || r.events.defended) attacks++;
      if (W.playerRegions(s.war, 'w1') === 0) s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1: { ...s.war.sector.w1, owners: [PLAYER, 'rust', 'rust'], shield: 0 } } } };
    }
    expect(s.war.window.count).toBeLessThanOrEqual(WAR.aiDailyCap);
  });
});

describe('Wege, Sprungpunkte, Kraftunterschied', () => {
  it('nur Nachbarplaneten sind angreifbar', () => {
    const s = W.joinWar(veteranGame());
    expect(W.canAttack(s, 'h1', 0)).toBe(true); // Nachbar von Kepler-7
    expect(W.canAttack(s, 'h2', 0)).toBe(false); // erst über Glutwelt
    expect(W.canAttack(s, 'w1', 0)).toBe(false); // anderes System: Sprungpunkt zu
    const s2 = capture(s, 'h1', 0);
    expect(W.canAttack(s2, 'h2', 0)).toBe(true);
  });

  it('Sprungtor kostet Credits und öffnet das Nachbarsystem', () => {
    let s = W.joinWar(veteranGame());
    expect(W.canBuildGate(s, 'j1')).toBe(false); // kein Geld
    s = { ...s, credits: W.gateCost('j1') };
    s = W.buildGate(s, 'j1');
    expect(s.credits).toBe(0);
    expect(W.jumpOpen(s, 'j1')).toBe(true);
    expect(W.canAttack(s, 'w1', 0)).toBe(true);
    expect(W.canAttack(s, 'w3', 0)).toBe(false); // nächstes System noch zu
    expect(W.canBuildGate({ ...s, credits: 1e30 }, 'j2')).toBe(false); // kein Fuß auf Myrr
  });

  it('Blockade freikämpfen öffnet den Weg ohne alle Planeten zu besitzen', () => {
    let s = W.joinWar(veteranGame(220));
    s = W.startBreach(s, 'j1');
    s = W.advanceWar(s, s.war.op.total + 1, fixed(0.99)).state;
    expect(W.jumpOpen(s, 'j1')).toBe(true);
    expect(W.playerRegions(s.war, 'h1')).toBe(0);
  });

  it('Heimatsystem ist abgegrenzt, bis der Sprungpunkt offen ist', () => {
    let s = W.joinWar(veteranGame());
    s = capture(s, 'h1', 0);
    s = capture(s, 'h1', 1);
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, shield: 0 } }, aiClock: 0 } };
    let r = advFlush(s, 1, fixed(0));
    expect(r.events.lost).toBeUndefined();
    s = { ...s, war: { ...s.war, jumps: { j1: 'gate' } } };
    r = advFlush(s, 1, fixed(0));
    expect(r.events.lost).toBeDefined();
  });

  it('Underdog-Bonus und weniger Beute bei großem Kraftunterschied', () => {
    expect(W.underdogFactor(100, 60)).toBe(1);
    expect(W.underdogFactor(1000, 100)).toBeGreaterThan(1);
    expect(W.underdogFactor(1e9, 1)).toBe(1 + WAR.gap.maxBuff);
    expect(W.lootFactor(100, 100)).toBe(1);
    expect(W.lootFactor(1e9, 1)).toBe(WAR.gap.minLoot);
  });
});

describe('Fairness', () => {
  it('das letzte Gebiet nimmt dir die KI nicht', () => {
    let s = W.joinWar(veteranGame());
    s = capture(s, 'h1', 0);
    s = { ...s, war: { ...s.war, jumps: { j1: 'gate' }, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, shield: 0 } }, aiClock: 0 } };
    const r = advFlush(s, 1, fixed(0));
    expect(r.events.lost).toBeUndefined();
    expect(W.playerRegions(r.state.war, 'h1')).toBe(1);
  });

  it('KI greift nie stärker als deine eigene Teamstärke an', () => {
    let s = joinOpen(320);
    s = conquer(s, 'h1');
    // Garnison so stark wie das Team: hält gegen die gedeckelte KI immer
    const reserve = s.roster.slice(4).map((c) => c.id);
    s = { ...s, roster: s.roster.map((c) => (reserve.includes(c.id) ? { ...c, level: 330 } : c)) };
    s = W.setGarrison(s, 'h1', reserve);
    s = { ...s, war: { ...s.war, jumps: { j1: 'breached' }, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, shield: 0, fort: 1 } }, aiClock: 0 } };
    const r = advFlush(s, 1, fixed(0.99));
    expect(r.events.defended).toBeDefined();
  });

  it('PvP: nur Ziele mit mindestens 70 % der eigenen Stärke', () => {
    expect(W.canTargetPlayer(100, 80)).toBe(true);
    expect(W.canTargetPlayer(100, 50)).toBe(false);
    expect(W.canTargetPlayer(50, 100)).toBe(true);
  });

  it('Vergeltungsrecht: 24 h, nur für das verlorene Gebiet und den Besetzer', () => {
    let s = joinOpen(320);
    s = W.grantRevenge(s, 'h1', 0, 'rival');
    expect(W.canTargetTerritory(s, 'h1', 0, 'rival', 100, 10)).toBe(true);
    expect(W.canTargetTerritory(s, 'h1', 1, 'rival', 100, 10)).toBe(false);
    expect(W.canTargetTerritory(s, 'h1', 0, 'anderer', 100, 10)).toBe(false);
    expect(W.formatRevenge(W.revengeLeft(s, 'h1', 0, 'rival'))).toBe('⚔️ 24 h');
    // Underdog-Bonus des Verteidigers bleibt
    expect(W.underdogFactor(100, 10)).toBeGreaterThan(1);
    const r = W.advanceWar(s, 24 * 3600 + 1, fixed(0.99));
    expect(W.hasRevenge(r.state, 'h1', 0, 'rival')).toBe(false);
    expect(r.state.war.revenge).toEqual({});
  });
});

describe('Prestige', () => {
  it('Aufgeben gibt erst nach Mindest-Haltezeit Punkte, Wiederholung halbiert', () => {
    let s = joinOpen(320);
    s = conquer(s, 'h1');
    expect(W.abandonPoints(s, 'h1')).toBe(0);
    s = { ...s, war: { ...s.war, time: 100 * 3600, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, held: WAR.minHoldHours * 3600 } } } };
    const first = W.abandonPoints(s, 'h1');
    expect(first).toBeGreaterThan(0);
    s = W.abandonPlanet(s, 'h1');
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, owners: [PLAYER, PLAYER, PLAYER], hq: PLAYER, claimed: true, held: WAR.minHoldHours * 3600 } } } };
    expect(W.abandonPoints(s, 'h1')).toBeLessThan(first);
  });

  it('Planet aufgeben gibt Punkte, KI übernimmt befestigt', () => {
    let s = joinOpen();
    s = conquer(s, 'w1');
    s = W.advanceWar(s, 24 * 3600, fixed(0.99)).state; // einen Tag gehalten (Schild/Limit egal: ohne Garnison verliert man evtl.)
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1: { ...s.war.sector.w1, owners: [PLAYER, PLAYER, PLAYER], hq: PLAYER, claimed: true } } } };
    const pts = W.abandonPoints(s, 'w1');
    expect(pts).toBeGreaterThanOrEqual(WAR.abandonPointsPerTier);
    s = W.abandonPlanet(s, 'w1');
    expect(s.command.points).toBe(pts);
    expect(s.war.sector.w1.owners.every((o) => o === 'rust')).toBe(true);
    expect(s.war.sector.w1.fort).toBeCloseTo(WAR.fortifyOnAbandon);
    expect(W.canAttack(s, 'w1', 0)).toBe(false); // Sperrfrist
    expect(W.warBonus(s).credits ?? 0).toBe(0);
  });

  it('Planet mit Leben-Bonus aufgeben: Team-HP bleibt im neuen Maximum', () => {
    let s = joinOpen();
    // Thal-9 gibt +Leben
    const pid = SECTOR.planets.find((p) => p.bonus.hpPct).id;
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, [pid]: { ...s.war.sector[pid], owners: [PLAYER, PLAYER, PLAYER], hq: PLAYER, claimed: true, claimSeq: 1 } } } };
    s = G.resetBattle(s);
    expect(s.battle.teamHp).toBeCloseTo(G.teamStats(s).hp);
    s = W.abandonPlanet(s, pid);
    expect(s.battle.teamHp).toBeLessThanOrEqual(G.teamStats(s).hp + 1e-6);
  });

  it('Veteranen-Ruhestand: Punkte, Ausbilder-Bonus, Charakter weg', () => {
    let s = veteranGame(50);
    const vet = s.roster[5];
    const atkBefore = G.teamStats(s).atk;
    s = W.retireVeteran(s, vet.id);
    expect(s.roster.find((c) => c.id === vet.id)).toBeUndefined();
    expect(s.command.points).toBe(W.retirePoints(vet));
    expect(s.command.mentors[vet.classId]).toBe(1);
    expect(G.teamStats(s).atk).toBeGreaterThan(atkBefore);
    // Team-Mitglieder und zu niedrige Level gehen nicht
    expect(W.retireVeteran(s, s.team[0])).toBe(s);
    expect(W.retirePoints({ level: 10, rarity: 'common' })).toBe(0);
  });

  it('Kommando-Baum kauft Stufen mit Punkten', () => {
    let s = { ...G.newCrewGame(), command: { ...W.newCommand(), points: 5 } };
    const atk = G.teamStats(s).atk;
    s = W.buySkill(s, 'firepower');
    expect(W.skillLevel(s, 'firepower')).toBe(1);
    expect(s.command.points).toBe(4);
    expect(G.teamStats(s).atk).toBeGreaterThan(atk);
    s = { ...s, command: { ...s.command, points: 0 } };
    expect(W.buySkill(s, 'firepower')).toBe(s);
  });

  it('Rabatt und Offline-Zeit wirken', () => {
    let s = G.newCrewGame();
    const offer = s.market.offers[0];
    const price = G.offerPrice(s, offer);
    s = { ...s, command: { ...W.newCommand(), skills: { recruiting: 2 } } };
    expect(G.offerPrice(s, offer)).toBeLessThan(price);
    expect(W.offlineBonusHours({ command: { skills: { standby: 2 } } })).toBe(2);
  });

  it('alte Spielstände ohne Krieg laufen weiter', () => {
    const { war, command, ...old } = G.newCrewGame();
    const s = G.tick(old, 1).state;
    expect(s.credits).toBeGreaterThanOrEqual(0);
    expect(W.heldPlanets(old)).toEqual([]);
  });
});

describe('HQ und Gebietsmehrheit', () => {
  it('HQ erst mit Mehrheit der Gebiete angreifbar', () => {
    let s = joinOpen();
    expect(W.canAttack(s, 'w1', W.HQ)).toBe(false);
    s = capture(s, 'w1', 0);
    expect(W.canAttack(s, 'w1', W.HQ)).toBe(false);
    s = capture(s, 'w1', 1);
    expect(W.canAttack(s, 'w1', W.HQ)).toBe(true);
  });

  it('HQ ist doppelt so stark verteidigt', () => {
    const s = joinOpen();
    expect(W.defensePower(s, 'w1', W.HQ)).toBeCloseTo(W.defensePower(s, 'w1', 0) * WAR.hqMult);
  });

  it('HQ-Verlust nimmt dir den Planeten, Gebiete bleiben', () => {
    let s = joinOpen();
    s = conquer(s, 'w1');
    // KI holt sich zwei Gebiete (Mehrheit) und dann das HQ
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1: { ...s.war.sector.w1, owners: ['rust', 'rust', PLAYER], shield: 0 }, w2: { ...s.war.sector.w2, owners: [PLAYER, 'rust', 'rust'], shield: 1e9 } }, jumps: { j1: 'breached' } } };
    for (let i = 0; i < 10 && s.war.sector.w1.claimed; i++) {
      s = { ...s, war: { ...s.war, aiClock: 0, window: { left: 1e6, count: 0 } } };
      s = advFlush(s, 1, fixed(0)).state;
    }
    expect(s.war.sector.w1.claimed).toBe(false);
  });
});

describe('Siegchance', () => {
  it('gleich stark 50 %, steigt weich', () => {
    expect(W.winChance(100, 100)).toBeCloseTo(0.5);
    expect(W.winChance(120, 100)).toBeGreaterThan(0.7);
    expect(W.winChance(120, 100)).toBeLessThan(0.9);
    expect(W.winChance(200, 100)).toBeGreaterThan(0.98);
    expect(W.winChance(50, 100)).toBeLessThan(0.02);
  });
});

describe('Tor-Kontrolle', () => {
  function atW1(owner) {
    // Kepler-7 (p1) liegt am Sprungpunkt j1 nach Vesta Prime (w1)
    const s = W.joinWar(veteranGame());
    return { ...s, credits: 1e12, war: { ...s.war, jumps: { j1: { kind: 'gate', owner } } } };
  }

  it('eigenes Tor: frei und ohne Verzögerung', () => {
    const s = atW1(PLAYER);
    expect(W.routeTo(s, 'w1')).toEqual({ ok: true, toll: null });
  });

  it('fremdes Tor: Maut und längere Operation', () => {
    const own = atW1(PLAYER);
    const s = atW1('rust');
    expect(W.routeTo(s, 'w1').toll).toBe('j1');
    expect(W.opDuration(s, 'w1')).toBeCloseTo((W.opDuration(own, 'w1') - W.opTravel(own, 'w1')) * WAR.toll.delay + W.opTravel(s, 'w1'));
    const after = W.startOperation(s, 'w1', 0);
    expect(after.credits).toBe(s.credits - W.tollCost('w1', s));
    expect(W.canAttack({ ...s, credits: 0 }, 'w1', 0)).toBe(false);
  });

  it('fremdes Tor besetzen', () => {
    let s = atW1('rust');
    expect(W.canSeize(s, 'j1')).toBe(true);
    s = W.startSeize(s, 'j1');
    s = W.advanceWar(s, s.war.op.total + 1, fixed(0.5)).state;
    expect(W.gateOwner(s, 'j1')).toBe(PLAYER);
  });

  it('KI besetzt dein Tor, wenn ihr ein Endplanet gehört (nie am Heimatplaneten)', () => {
    let s = joinOpen();
    const w2 = { ...s.war.sector.w2, owners: [PLAYER, PLAYER, 'rust'], shield: 1e9 };
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w2 }, jumps: { j2: { kind: 'gate', owner: PLAYER }, j1: { kind: 'gate', owner: PLAYER } }, aiClock: 0 } };
    const r = advFlush(s, 1, fixed(0));
    expect(r.events.gateLost).toBe('j2');
    expect(W.gateOwner(r.state, 'j1')).toBe(PLAYER);
  });
});

describe('Kriegskampf (Kurzsimulation)', () => {
  function squad(classes, level = 160) {
    let s = G.newCrewGame();
    const zones = {};
    for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
    const roster = classes.map((c) => ({ ...G.makeCharacter(c, 'rare'), level }));
    s = W.joinWar({ ...s, zones, roster, team: roster.slice(0, 4).map((c) => c.id), fleet: { ship: true } });
    return { ...s, war: { ...s.war, jumps: Object.fromEntries(Object.keys(JUMPS).map((j) => [j, 'gate'])) } };
  }

  it('Konter zählen: gemischter Trupp schlägt reine Soldaten gegen dieselbe Wache', () => {
    const mixed = squad(['soldier', 'guardian', 'medic', 'sniper']);
    const pure = squad(['soldier', 'soldier', 'soldier', 'soldier']);
    expect(W.attackChance(mixed, 'w1', 0)).toBeGreaterThan(W.attackChance(pure, 'w1', 0));
  });

  it('HQ ist schwerer als ein Gebiet', () => {
    const s = squad(['soldier', 'guardian', 'medic', 'sniper'], 165);
    expect(W.attackChance(s, 'w1', W.HQ)).toBeLessThan(W.attackChance(s, 'w1', 0));
  });

  it('Garnison ohne Mitglieder verliert immer, mit starken Mitgliedern hält sie', () => {
    let s = squad(['soldier', 'guardian', 'medic', 'sniper', 'guardian', 'medic'], 200);
    s = conquer(s, 'h1');
    const atk = W.aiGarrisonPower(1, 'rust');
    expect(W.defendClash(s, 'h1', atk, 'rust').chance).toBe(1);
    s = W.setGarrison(s, 'h1', s.roster.slice(4).map((c) => c.id));
    expect(W.defendClash(s, 'h1', atk, 'rust').chance).toBeLessThan(0.5);
  });

  it('Siegchance ist symmetrisch: gleiche Trupps 50 %', async () => {
    const { squadSide, clash } = await import('./warCombat.js');
    const s = squad(['soldier', 'guardian', 'medic', 'sniper']);
    const a = squadSide(s, s.team);
    expect(clash(a, a).chance).toBeCloseTo(0.5);
  });
});

describe('Zeitdehnung (Kommando-Upgrade)', () => {
  const withWarp = (lvl, f) => ({ ...G.newCrewGame(), command: { ...W.newCommand(), skills: { timewarp: lvl } }, warp: f });

  it('ohne Upgrade bleibt x1, Stufen begrenzen den Faktor', () => {
    expect(W.warpFactor({ ...G.newCrewGame(), warp: 4 })).toBe(1);
    expect(W.warpFactor(withWarp(1, 4))).toBe(2);
    expect(W.warpFactor(withWarp(2, 4))).toBe(4);
    expect(W.warpFactor({ ...withWarp(2, 4), offline: true })).toBe(1);
    expect(W.setWarp(withWarp(2, 1), 8).warp).toBe(4);
  });

  it('Kampf läuft x4 schneller, Sturmbefehl, Abwürfe und Krieg in echter Zeit', () => {
    const run = (s, sec) => { for (let i = 0; i < sec; i++) s = G.tick(s, 1, () => 0.5).state; return s; };
    const base = run({ ...G.newCrewGame(), command: undefined }, 60);
    const fast = run(withWarp(2, 4), 60);
    expect(fast.stats.kills).toBeGreaterThan(base.stats.kills * 3);
    let r = G.startRally(withWarp(2, 4));
    r = G.tick(r, 10, () => 0.5).state;
    expect(r.rally.left).toBeCloseTo(G.RALLY.duration - 10, 5);
    const w = { ...withWarp(2, 4), war: { ...W.newWar(), joined: true } };
    expect(G.tick(w, 10, () => 0.5).state.war.time).toBeCloseTo(10, 5);
  });

  it('Offline-Fortschritt ignoriert die Dehnung', () => {
    const a = G.simulateOffline(withWarp(2, 4), 600, () => 0.5).summary.kills;
    const b = G.simulateOffline(withWarp(2, 1), 600, () => 0.5).summary.kills;
    expect(a).toBe(b);
  });
});

describe('Reisezeit und Anflugwarnung', () => {
  it('KI-Flotte kommt mit Vorwarnung, Alarm hilft, Ankunft löst den Kampf aus', () => {
    let s = joinOpen();
    const w1 = { ...s.war.sector.w1, owners: [PLAYER, PLAYER, 'rust'], shield: 0 };
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1 }, aiClock: 0, window: { left: 1e6, count: 0 } } };
    const r = W.advanceWar(s, 1, fixed(0));
    expect(r.events.incoming).toBeDefined();
    expect(r.state.war.incoming).toHaveLength(1);
    expect(r.events.lost).toBeUndefined();
    const id = r.state.war.incoming[0].id;
    const al = W.callAlarm(r.state, id);
    expect(al.war.incoming[0].alarm).toBe(true);
    // zweiter Alarm ändert nichts
    expect(W.callAlarm(al, id)).toBe(al);
    // Ankunft: Angriff wird ausgetragen, Warteschlange leer
    const done = W.advanceWar(al, 10000, fixed(0.99));
    expect(done.state.war.incoming ?? []).toHaveLength(0);
  });

  it('Ziel verloren während des Anflugs: Flotte dreht ab', () => {
    let s = joinOpen();
    const w1 = { ...s.war.sector.w1, owners: [PLAYER, PLAYER, 'rust'], shield: 0 };
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1 }, aiClock: 0, window: { left: 1e6, count: 0 } } };
    let r = W.advanceWar(s, 1, fixed(0));
    const inc = r.state.war.incoming[0];
    const sp = r.state.war.sector[inc.pid];
    const owners = sp.owners.map((o) => (o === PLAYER ? 'rust' : o));
    r = { ...r, state: { ...r.state, war: { ...r.state.war, sector: { ...r.state.war.sector, [inc.pid]: { ...sp, owners, hq: 'rust' } } } } };
    const done = W.advanceWar(r.state, 10000, fixed(0));
    expect(done.state.war.incoming ?? []).toHaveLength(0);
    expect(done.events.lost).toBeUndefined();
  });

  it('Systemsprung kostet zusätzliche Flugzeit, im eigenen System nicht', () => {
    const s = joinOpen();
    expect(W.opTravel(s, W.HOME_PLANET)).toBe(0);
    expect(W.opTravel(s, 'w1')).toBe(W.systemOf('w1') === W.systemOf(W.HOME_PLANET) ? 0 : WAR.travel.systemHop);
  });
});

describe('Besatzung der Kampagnenplaneten', () => {
  const clearPlanet = (s, pid) => {
    const zones = { ...s.zones };
    for (const r of WORLD.find((p) => p.id === pid).regions) zones[G.zoneKey(pid, r.id, 20)] = { kills: 0, cleared: true };
    return { ...s, zones };
  };
  it('erobert ohne Garnison: kein Bonus; mit Garnison Bonus und Haltezeit', async () => {
    const O = await import('./occupation.js');
    let s = clearPlanet(G.newCrewGame(), 'p1');
    expect(O.isUnmanned(s, 'p1')).toBe(true);
    expect(O.occBonus(s)).toEqual({});
    const free = s.roster.find((c) => !s.team.includes(c.id)) ?? null;
    if (!free) {
      s = { ...s, roster: [...s.roster, { ...s.roster[0], id: 'x1' }] };
    }
    const id = s.roster.find((c) => !s.team.includes(c.id)).id;
    s = W.toggleGarrison(s, 'p1', id);
    expect(O.isUnmanned(s, 'p1')).toBe(false);
    expect(O.occBonus(s).credits).toBeGreaterThan(0);
    expect(O.heldSeconds(s, 'p1', Date.now() + 1000)).toBeGreaterThan(0);
  });
  it('Opfern: Hyperion gibt Punkte und setzt Zonen zurück, Kepler-7 nicht', async () => {
    const O = await import('./occupation.js');
    let s = clearPlanet(clearPlanet(G.newCrewGame(), 'p1'), 'p2');
    s = { ...s, roster: [...s.roster, { ...s.roster[0], id: 'x1' }] };
    s = W.toggleGarrison(s, 'p2', 'x1');
    const later = Date.now() + 30 * 3600 * 1000;
    expect(O.sacrificePoints(s, 'p1', later)).toBe(0);
    expect(O.sacrificePlanet(s, 'p1', later)).toBe(s);
    const pts = O.sacrificePoints(s, 'p2', later);
    expect(pts).toBeGreaterThan(0);
    s = O.sacrificePlanet(s, 'p2', later);
    expect(s.command.points).toBe(pts);
    expect(G.planetCleared(s, 'p2')).toBe(false);
    expect(W.garrisonOf(s, 'p2')).toEqual([]);
  });
});
