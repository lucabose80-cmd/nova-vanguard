// Leitplanken für die Zielkurve (siehe scripts/balance-sim.mjs für den ausführlichen Bericht).
import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { simulateRun } from './balance.js';

const min = 60;
const h = 3600;

describe('Balancing Kepler-7', () => {
  const run = simulateRun({ every: 10, seed: 1, maxTime: 20 * h });
  const dur = run.regions.map((r, i) => r.clearedAt - (run.regions[i - 1]?.clearedAt ?? 0));

  it('aktiver Spieler schafft ganz Kepler-7 in etwa 7-15 Stunden', () => {
    console.log('Gebiete (Min.):', dur.map((d) => Math.round(d / min)).join(' / '), 'gesamt', (run.time / h).toFixed(1), 'h');
    expect(run.done).toBe(true);
    // Mittel aus 3 Seeds: ein einzelner Lauf schwankt mit dem Zufall des Markts um ±1,5 h
    const runs = [run, simulateRun({ every: 10, seed: 2, maxTime: 20 * h }), simulateRun({ every: 10, seed: 3, maxTime: 20 * h })];
    const avg = runs.reduce((a, r) => a + r.time, 0) / runs.length;
    expect(avg).toBeGreaterThan(7 * h);
    expect(avg).toBeLessThan(15 * h);
  }, 30_000); // zwei weitere Simulationsläufe, unter Last länger als die üblichen 5 s

  it('erste Sitzung: Gebiet 1 in 15-35 Minuten', () => {
    expect(dur[0]).toBeGreaterThan(15 * min);
    expect(dur[0]).toBeLessThan(35 * min);
  });

  // Grenze 3,5 -> 4,2 (0.9.62): Relikte aus den ersten Bossen und Erfolge machen Gebiet 4 früher schneller, das letzte Gebiet (Bosswand) bleibt gleich
  it('Gebiete werden länger, aber ohne Wand (höchstens 4,2x so lang wie das vorige)', () => {
    for (let i = 1; i < dur.length; i++) {
      expect(dur[i]).toBeGreaterThan(dur[i - 1] * 0.9);
      expect(dur[i]).toBeLessThan(dur[i - 1] * 4.2);
    }
  });

  it('Bosse sind Taktik-Prüfungen: mit Umstellen höchstens 3 Versuche', () => {
    for (const r of run.regions) expect(r.bossTries).toBeLessThanOrEqual(3);
  });

  it('Anwerbung und Fahrzeuge werden mit dem Fortschritt teurer', () => {
    const early = G.newGame();
    const late = { ...early, zones: { [G.zoneKey('p1', 'r4', 20)]: { kills: 15, cleared: true } } };
    const offer = early.market.offers[0];
    expect(G.offerPrice(late, offer)).toBeGreaterThan(G.offerPrice(early, offer) * 100);
    expect(G.frontierReward(late)).toBeGreaterThan(G.frontierReward(early));
  });
});

describe('Aktiv gegen Idle', () => {
  it('Sturmbefehl: +Schaden/+Credits nur gegen normale Gegner, danach Abklingzeit, nicht in teamStats', () => {
    let s = G.newGame();
    const atk = G.teamStats(s).atk;
    s = G.startRally(s);
    expect(G.rallyStatus(s).phase).toBe('active');
    expect(G.teamStats(s).atk).toBe(atk); // Galaxiekrieg/PvP rechnen mit teamStats
    expect(G.startRally(s)).toBe(s);
    s = G.tick(s, G.RALLY.duration + 1).state;
    expect(G.rallyStatus(s).phase).toBe('cooldown');
    s = G.tick(s, G.RALLY.cooldown).state;
    expect(G.rallyStatus(s).phase).toBe('ready');
  });

  it('Sturmbefehl bringt mehr Credits pro Kill', () => {
    const s0 = { ...G.newGame(), market: null };
    const earn = (s) => { let c = 0; for (let i = 0; i < 300; i++) { const r = G.tick(s, 0.2, () => 0.5); s = r.state; c += r.events.credits; } return c; };
    expect(earn(G.startRally(s0))).toBeGreaterThan(earn(s0) * 1.4);
  });

  it('offline gibt es OFFLINE_RATE der Credits, ein laufender Sturmbefehl endet', () => {
    const s0 = { ...G.newGame(), market: null };
    const off = G.simulateOffline(G.startRally(s0), 600, () => 0.5);
    let on = s0; let c = 0;
    // online läuft in MAX_TICK_STEP-Schritten; offline muss dieselbe Schrittweite nutzen, sonst fehlen ~25 % Einkommen
    for (let i = 0; i < 600 / G.MAX_TICK_STEP; i++) { const r = G.tick(on, G.MAX_TICK_STEP, () => 0.5); on = r.state; c += r.events.credits; }
    expect(off.summary.credits / (c * G.OFFLINE_RATE)).toBeCloseTo(1, 1);
    expect(off.state.offline).toBeUndefined();
  });

  it('Zermürbung: jede verlorene Bossschlacht kostet den Boss dauerhaft Leben (gedeckelt)', () => {
    let s = G.newGame();
    s = { ...s, zones: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [G.zoneKey('p1', 'r1', i + 1), { kills: 15, cleared: true }])) };
    s = G.travel(s, 'p1', 'r1', 20);
    s = { ...s, zones: { ...s.zones, [G.zoneKey('p1', 'r1', 20)]: { kills: 15, cleared: false } } };
    const full = G.challengeBoss(s).battle.enemy.hp;
    let lost = 0;
    for (let round = 0; round < 15; round++) {
      s = G.challengeBoss(G.resetBattle(s));
      for (let i = 0; i < 5000; i++) { const r = G.tick(s, 0.5); s = r.state; if (r.events.defeated) { lost++; break; } }
    }
    expect(lost).toBe(15);
    expect(G.bossWear(s)).toBeCloseTo(G.BOSS_WEAR.max);
    const worn = G.challengeBoss(G.resetBattle(s)).battle.enemy;
    expect(worn.hp).toBeCloseTo(full * (1 - G.BOSS_WEAR.max));
    expect(worn.atk).toBeLessThan(G.currentZone(s).boss.atk);
  });

  it('gelegentlicher Spieler (alle 30 Min., dazwischen offline) kommt durch, braucht aber deutlich länger', () => {
    const casual = simulateRun({ every: 1800, seed: 1, maxTime: 60 * h });
    const active = simulateRun({ every: 10, seed: 1, maxTime: 20 * h });
    expect(casual.done).toBe(true);
    expect(casual.time).toBeGreaterThan(active.time * 1.5);
  }, 60000);
});

describe('Auto-Team', () => {
  it('füllt freie Plätze mit Bank-Figuren und verschlechtert nie', async () => {
    const { autoTeam, farmScore } = await import('./balance.js');
    let s = G.newGame(1);
    s = { ...s, credits: 1e9 };
    for (let i = 0; i < 4; i++) {
      const c = G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper'][i] ?? 'soldier', 'common');
      s = { ...s, roster: [...s.roster, c] };
    }
    const before = farmScore(s);
    const t = autoTeam(s);
    expect(t.team.length).toBeGreaterThan(s.team.length);
    expect(farmScore(t)).toBeGreaterThanOrEqual(before);
    expect(autoTeam(t).team).toEqual(t.team);
  });
});

// ---------- Zielkurve nach dem Startplaneten (docs/progress-curve.md) ----------
// Lange Messungen (Tage) laufen mit `node tools/playtest/curve.js`; hier nur die Bauregeln, die sie tragen.
import { WORLD, ZONES_PER_REGION } from './data.js';
import * as W from './war.js';
import { WAR, ALL_SYSTEMS, SECTOR } from './warData.js';
import { BLUEPRINT } from './galaxyGen.js';
import { edgeCountFor, EDGE_ORDER } from './galaxySize.js';

describe('Zielkurve Hyperion und Galaxiekrieg', () => {
  const bossPower = (pi, ri) => { const b = G.zoneInfo(WORLD[pi].id, WORLD[pi].regions[ri].id, ZONES_PER_REGION).boss; return Math.sqrt(b.hp * b.atk); };
  const zonePower = (pi, ri, z) => { const e = G.zoneInfo(WORLD[pi].id, WORLD[pi].regions[ri].id, z).enemy; return Math.sqrt(e.hp * e.atk); };

  it('Hyperion: Gegner wachsen je Gebiet x5-x8 (nicht x19 wie auf Kepler-7), ohne Gebietssprung', () => {
    for (let ri = 1; ri < WORLD[1].regions.length; ri++) {
      const step = zonePower(1, ri, 1) / zonePower(1, ri - 1, 1);
      expect(step).toBeGreaterThan(5);
      expect(step).toBeLessThan(8);
    }
    // Kepler-7 bleibt unverändert (Zielkurve Startplanet)
    expect(G.regionDifficulty(4)).toBeCloseTo(4 * 2 * 1.15 * 1.15, 5);
  });

  it('Kriegsstufen folgen Hyperion: ungefähr eine Stufe je Gebiet, Stufe 5 erst gegen Ende', () => {
    // Bezug: Kampfkraft, die einen Gebietsboss schlägt (~ seine eigene). Stufe-k-Garnison wie ein Hyperion-Boss?
    const anchor = W.anchorPower();
    const tierAt = (power) => 1 + Math.log(power / (anchor * WAR.garrison.base)) / Math.log(WAR.garrison.step);
    const tiers = WORLD[1].regions.map((_, ri) => tierAt(bossPower(1, ri) / Math.pow(G.SCALE.bossRelief.hp, 5 + ri) * Math.pow(G.SCALE.bossRelief.hp, 4)));
    for (let i = 1; i < tiers.length; i++) expect(tiers[i] - tiers[i - 1]).toBeGreaterThan(0.8);
    for (let i = 1; i < tiers.length; i++) expect(tiers[i] - tiers[i - 1]).toBeLessThan(1.6);
  });

  it('Planetengrenze: Saison 1 Heimat + 1-2 Systeme, ab Saison 3 Heimat + 2-3 Systeme', () => {
    const logistics = 3; // Logistik voll (18 Punkte, schafft auch ein Gelegenheitsspieler in Saison 1)
    const s1 = WAR.baseCommandLimit + logistics + WAR.overreach;
    const s3 = s1 + WAR.veteranCommandMax * WAR.veteranCommand;
    expect(s1).toBeGreaterThanOrEqual(2 + 3); // Heimat (2) + ein ganzes System
    expect(s1).toBeLessThanOrEqual(2 + 6); // höchstens zwei weitere Systeme
    expect(s3).toBeGreaterThanOrEqual(2 + 6);
    expect(s3).toBeLessThanOrEqual(2 + 9);
  });

  it('Platz für alle: bis 8 Spieler reichen die Planeten, auch wenn jeder die Grenze ausreizt', () => {
    const maxCap = WAR.baseCommandLimit + 3 + WAR.veteranCommandMax * WAR.veteranCommand + WAR.overreach;
    // Erzeugte Systeme aus der Blaupause (unabhängig davon, welche gerade angewandt sind), Altsysteme aus SECTOR
    const count = (id) => BLUEPRINT.find((b) => b.id === id)?.tiers.length ?? SECTOR.planets.filter((p) => p.system === id && !p.moonOf).length;
    const planetsOf = (ids) => ids.reduce((n, id) => n + count(id), 0);
    const fixed = Object.keys(ALL_SYSTEMS).filter((id) => !EDGE_ORDER.includes(id) && !ALL_SYSTEMS[id].home);
    for (let n = 2; n <= 8; n++) {
      const edge = EDGE_ORDER.slice(0, edgeCountFor(n));
      const supply = planetsOf([...fixed, ...edge]);
      const demand = n * (maxCap - 2); // ohne Heimatsystem
      expect(supply).toBeGreaterThanOrEqual(demand);
    }
  });

  it('Spielerkampf lohnt sich, ist aber keine Pflicht', () => {
    const s = G.newGame(0);
    const ai = W.captureLoot('w2', s);
    expect(W.pvpLoot('w2', s, 'capture')).toBeGreaterThan(ai);
    expect(W.pvpLoot('w2', s, 'retake')).toBeGreaterThanOrEqual(ai);
    expect(W.pvpLoot('w2', s, 'defend')).toBeGreaterThan(0);
  });
});
