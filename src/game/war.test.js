import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import { WORLD } from './data.js';
import { PLAYER, SECTOR, WAR, JUMPS } from './warData.js';

/** Spielstand mit ganz Kepler-7 erobert und starkem Team. */
function veteranGame(level = 200) {
  let s = G.newGame();
  const zones = {};
  for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
  const roster = [0, 1, 2, 3, 4, 5].map((i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'soldier', 'guardian'][i], 'rare'), level }));
  s = { ...s, zones, roster, team: roster.slice(0, 4).map((c) => c.id) };
  return s;
}

const fixed = (v) => () => v;

/** Krieg beitreten und alle Sprungpunkte öffnen (für Tests ohne Wegeregeln). */
function joinOpen(level) {
  const s = W.joinWar(veteranGame(level));
  return { ...s, war: { ...s.war, jumps: Object.fromEntries(Object.keys(JUMPS).map((j) => [j, 'gate'])) } };
}

function capture(s, pid, idx, rng = fixed(0.99)) {
  s = W.startOperation(s, pid, idx);
  return W.advanceWar(s, s.war.op.total + 1, rng).state;
}

describe('Galaxiekrieg', () => {
  it('erst nach ganz Kepler-7 freigeschaltet', () => {
    expect(W.warUnlocked(G.newGame())).toBe(false);
    expect(W.joinWar(G.newGame()).war.joined).toBeFalsy();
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

  it('Bonus nur bei kompletter Eroberung, schwächer bei Verlust', () => {
    let s = joinOpen();
    s = capture(s, 'w1', 0);
    s = capture(s, 'w1', 1);
    expect(W.warBonus(s).credits ?? 0).toBe(0);
    s = capture(s, 'w1', 2);
    expect(s.war.sector.w1.claimed).toBe(true);
    const full = W.warBonus(s).credits;
    expect(full).toBeCloseTo(0.15);
    // KI erobert ein Gebiet zurück (ohne Garnison, ohne Schild)
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1: { ...s.war.sector.w1, shield: 0 } }, aiClock: 0 } };
    s = W.advanceWar(s, 1, fixed(0)).state;
    expect(W.playerRegions(s.war, 'w1')).toBe(2);
    expect(W.warBonus(s).credits).toBeCloseTo(0.1);
  });

  it('weitere Planeten zählen abnehmend', () => {
    let s = joinOpen(220);
    for (const pid of ['w1', 'w2']) for (let i = 0; i < 3; i++) s = capture(s, pid, i);
    const list = W.warBonusList(s);
    expect(list[0].factor).toBeCloseTo(1);
    expect(list[1].factor).toBeCloseTo(WAR.diminish);
  });

  it('Kampfboni aus Krieg und Kommando sind gedeckelt', () => {
    let s = joinOpen();
    s = { ...s, command: { ...s.command, skills: { firepower: 10, plating: 10 } } };
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w2: { ...s.war.sector.w2, owners: [PLAYER, PLAYER, PLAYER], claimed: true, claimSeq: 1 } } } };
    const b = W.prestigeBonus(s);
    expect(b.atk).toBeLessThanOrEqual(WAR.combatCap);
    expect(b.hpPct).toBeLessThanOrEqual(WAR.combatCap);
    expect(W.commandBonus(s, { pvp: true }).atk).toBe(WAR.pvpCommandCap);
  });

  it('Garnison verteidigt; Garnisonierte können nicht ins Team', () => {
    let s = joinOpen(320);
    for (let i = 0; i < 3; i++) s = capture(s, 'w1', i);
    const reserve = s.roster.slice(4).map((c) => c.id);
    s = W.setGarrison(s, 'w1', reserve);
    expect(W.garrisonOf(s, 'w1')).toEqual(reserve);
    expect(G.toggleTeam(s, reserve[0])).toBe(s);
    expect(G.dismiss(s, reserve[0])).toBe(s);
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1: { ...s.war.sector.w1, shield: 0 } }, aiClock: 0 } };
    s = W.advanceWar(s, 1, fixed(0.5)).state;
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
    expect(W.overextension(s)).toBe(1);
    expect(W.playerGarrisonPower(s, 'w1')).toBeLessThan(before);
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
    let r = W.advanceWar(s, 1, fixed(0));
    expect(r.events.lost).toBeUndefined();
    s = { ...s, war: { ...s.war, jumps: { j1: 'gate' } } };
    r = W.advanceWar(s, 1, fixed(0));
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
    const r = W.advanceWar(s, 1, fixed(0));
    expect(r.events.lost).toBeUndefined();
    expect(W.playerRegions(r.state.war, 'h1')).toBe(1);
  });

  it('KI greift nie stärker als deine eigene Teamstärke an', () => {
    let s = joinOpen(320);
    for (let i = 0; i < 3; i++) s = capture(s, 'h1', i);
    // Garnison so stark wie das Team: hält gegen die gedeckelte KI immer
    const reserve = s.roster.slice(4).map((c) => c.id);
    s = { ...s, roster: s.roster.map((c) => (reserve.includes(c.id) ? { ...c, level: 330 } : c)) };
    s = W.setGarrison(s, 'h1', reserve);
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, shield: 0, fort: 1 } }, aiClock: 0 } };
    const r = W.advanceWar(s, 1, fixed(0.99));
    expect(r.events.defended).toBeDefined();
  });

  it('PvP: nur Ziele mit mindestens 70 % der eigenen Stärke', () => {
    expect(W.canTargetPlayer(100, 80)).toBe(true);
    expect(W.canTargetPlayer(100, 50)).toBe(false);
    expect(W.canTargetPlayer(50, 100)).toBe(true);
  });
});

describe('Prestige', () => {
  it('Aufgeben gibt erst nach Mindest-Haltezeit Punkte, Wiederholung halbiert', () => {
    let s = joinOpen(320);
    for (let i = 0; i < 3; i++) s = capture(s, 'h1', i);
    expect(W.abandonPoints(s, 'h1')).toBe(0);
    s = { ...s, war: { ...s.war, time: 100 * 3600, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, held: WAR.minHoldHours * 3600 } } } };
    const first = W.abandonPoints(s, 'h1');
    expect(first).toBeGreaterThan(0);
    s = W.abandonPlanet(s, 'h1');
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, owners: [PLAYER, PLAYER, PLAYER], claimed: true, held: WAR.minHoldHours * 3600 } } } };
    expect(W.abandonPoints(s, 'h1')).toBeLessThan(first);
  });

  it('Planet aufgeben gibt Punkte, KI übernimmt befestigt', () => {
    let s = joinOpen();
    for (let i = 0; i < 3; i++) s = capture(s, 'w1', i);
    s = W.advanceWar(s, 24 * 3600, fixed(0.99)).state; // einen Tag gehalten (Schild/Limit egal: ohne Garnison verliert man evtl.)
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, w1: { ...s.war.sector.w1, owners: [PLAYER, PLAYER, PLAYER], claimed: true } } } };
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
    s = { ...s, war: { ...s.war, sector: { ...s.war.sector, [pid]: { ...s.war.sector[pid], owners: [PLAYER, PLAYER, PLAYER], claimed: true, claimSeq: 1 } } } };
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
    let s = { ...G.newGame(), command: { ...W.newCommand(), points: 5 } };
    const atk = G.teamStats(s).atk;
    s = W.buySkill(s, 'firepower');
    expect(W.skillLevel(s, 'firepower')).toBe(1);
    expect(s.command.points).toBe(4);
    expect(G.teamStats(s).atk).toBeGreaterThan(atk);
    s = { ...s, command: { ...s.command, points: 0 } };
    expect(W.buySkill(s, 'firepower')).toBe(s);
  });

  it('Rabatt und Offline-Zeit wirken', () => {
    let s = G.newGame();
    const offer = s.market.offers[0];
    const price = G.offerPrice(s, offer);
    s = { ...s, command: { ...W.newCommand(), skills: { recruiting: 2 } } };
    expect(G.offerPrice(s, offer)).toBeLessThan(price);
    expect(W.offlineBonusHours({ command: { skills: { standby: 2 } } })).toBe(2);
  });

  it('alte Spielstände ohne Krieg laufen weiter', () => {
    const { war, command, ...old } = G.newGame();
    const s = G.tick(old, 1).state;
    expect(s.credits).toBeGreaterThanOrEqual(0);
    expect(W.heldPlanets(old)).toEqual([]);
  });
});
