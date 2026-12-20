import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as S from './season.js';
import * as D from './dev.js';
import { makeCharacter } from './engine.js';

const NOW = Date.UTC(2026, 11, 10);

function bigGame(n = 16, level = 80) {
  let g = G.newCrewGame(NOW);
  const extra = Array.from({ length: n - 1 }, (_, i) => ({ ...makeCharacter('guardian', 'rare', `Held${i}`), level: level - i }));
  g = { ...g, roster: [{ ...g.roster[0], level }, ...extra] };
  g = D.jumpTo(g, 'p1', 'r3', 5);
  g = D.grantVehicles(g, 3);
  return { ...g, credits: 1e9 };
}

describe('Saisonplan', () => {
  it('Phasen folgen dem Plan: 2 Funkstille + 21 + 4 + 3 Tage (ein Monat)', () => {
    const g = G.newCrewGame(NOW);
    const id = S.getSeason(g).id;
    const start = S.seasonStart(id);
    const at = (days) => S.phaseAt(g, start + days * 864e5).id;
    expect(at(1)).toBe('calm');
    expect(at(3)).toBe('reconquest');
    expect(at(22)).toBe('reconquest');
    expect(at(24)).toBe('omens');
    expect(at(28)).toBe('purge');
    expect(S.seasonIdAt(S.seasonEnd(id) + 1)).toBe(id + 1);
    expect(S.seasonEnd(id) - start).toBe(30 * 864e5);
  });
  it('Neues Spiel startet in der laufenden Saison', () => {
    const g = G.newCrewGame(NOW);
    expect(g.version).toBe(G.SAVE_VERSION);
    expect(S.getSeason(g).id).toBe(S.seasonIdAt(NOW));
    expect(g.account.blueprints).toEqual([]);
    expect(G.commanderFlag?.(g) ?? g.roster[0].commander).toBe(true);
  });
});

describe('Migration v4 -> v5 -> v6', () => {
  it('v4 -> v5 behält alles und ergänzt Saison und Konto', () => {
    const g = bigGame(5, 10);
    const old = { ...g, version: 4 };
    delete old.season; delete old.account;
    const v5 = G.migrate(JSON.parse(JSON.stringify(old)), 5);
    expect(v5.version).toBe(5);
    expect(v5.roster.length).toBe(5);
    expect(v5.roster.filter((c) => c.commander).length).toBe(1);
    expect(v5.season.id).toBeGreaterThan(0);
    expect(v5.account.seasons).toEqual([]);
    expect(v5.zones).toEqual(g.zones);
    expect(v5.credits).toBe(g.credits);
  });
  it('v5 -> v6 (Flottenkern): neuer Lauf mit Kreuzer, Konto und Kommando bleiben', () => {
    const g = { ...bigGame(5, 10), version: 5, command: { ...(G.newCrewGame(NOW).command), points: 7 } };
    delete g.flagship;
    const back = G.deserialize(JSON.stringify(g));
    expect(back.version).toBe(6);
    expect(back.flagship).toBeTruthy();
    expect(back.credits).toBe(0);
    expect(back.zones).toEqual({});
    expect(back.roster.length).toBe(1);
    expect(back.command.points).toBe(7);
    expect(back.account).toEqual(g.account);
    expect(back.migratedFrom).toBe(5);
  });
});

describe('Verluste', () => {
  it('mindestens die Hälfte fällt, gerundet zugunsten des Spielers', () => {
    for (const n of [1, 2, 3, 6, 7, 16]) {
      const g = bigGame(n, 30);
      const p = S.planPurge(g);
      expect(p.survivors.length).toBeGreaterThanOrEqual(Math.min(1, n));
      expect(p.survivors.length).toBe(Math.max(1, Math.min(Math.ceil(n / 2), 4)));
    }
  });
  it('wer mehr hat, verliert mehr; alle landen im selben Rahmen', () => {
    let small = bigGame(6, 60);
    let large = bigGame(60, 60);
    const ps = S.planPurge(small);
    const pl = S.planPurge(large);
    expect(ps.survivors.length).toBe(3);
    expect(pl.survivors.length).toBe(4);
    expect(pl.lossShare).toBeGreaterThan(ps.lossShare);
    large = { ...large, season: { ...large.season, points: 99999, galaxyTier: 2 } };
    expect(S.survivorQuota(large).total).toBe(9);
    expect(S.planPurge(large).survivors.length).toBe(9);
  });
  it('Kommandant überlebt immer, auch wenn er schwach ist', () => {
    let g = bigGame(20, 90);
    g = { ...g, roster: g.roster.map((c) => (c.commander ? { ...c, level: 1 } : c)) };
    const p = S.planPurge(g);
    expect(p.survivors).toContain(g.roster.find((c) => c.commander).id);
  });
  it('Bunker zählt zum Kontingent, nie darüber', () => {
    let g = bigGame(20, 90);
    g = { ...g, season: { ...g.season, points: 99999 } };
    const ids = g.roster.slice(10, 20).map((c) => c.id);
    for (const id of ids) g = S.toggleBunker(g, id);
    expect(S.bunkerPick(g).length).toBe(S.bunkerSlots(g));
    expect(S.bunkerSlots(g)).toBeLessThanOrEqual(S.survivorQuota(g).total);
    const p = S.planPurge(g);
    expect(p.survivors.length).toBe(S.survivorQuota(g).total);
    for (const id of S.bunkerPick(g)) expect(p.survivors).toContain(id);
  });
});

describe('purgeTransition', () => {
  const run = (g, opts) => S.purgeTransition(g, { now: NOW, ...opts });

  it('lässt die Crew fallen, deckelt Level und Credits, zerstört Fahrzeuge', () => {
    const g = bigGame(16, 80);
    const s = run(g);
    expect(s.roster.length).toBe(4);
    expect(Math.max(...s.roster.map((c) => c.level))).toBeLessThanOrEqual(S.SEASON.levelCap);
    expect(s.credits).toBeLessThanOrEqual(S.SEASON.creditKeep);
    expect(s.vehicles.owned).toEqual({});
    expect(s.account.blueprints.length).toBeGreaterThan(0);
    expect(s.account.memorial.length).toBe(12);
    expect(s.account.seasons[0].id).toBe(g.season.id);
    expect(s.season.id).toBe(g.season.id + 1);
    expect(s.team.length).toBeGreaterThan(0);
    s.team.forEach((id) => expect(s.roster.some((c) => c.id === id)).toBe(true));
    expect(s.battle).toBeTruthy();
  });
  it('Bunkerfiguren behalten mehr Level', () => {
    let g = bigGame(16, 80);
    const pick = g.roster[5].id;
    g = S.toggleBunker(g, pick);
    const s = run(g);
    expect(s.roster.find((c) => c.id === pick).level).toBe(Math.min(g.roster[5].level, S.SEASON.bunkerCap));
  });
  it('mit Beitrag bleibt ein Fahrzeug im Hangar, Neubau nach Bauplan kostet 25 %', () => {
    let g = bigGame(16, 80);
    g = S.devAddPoints(g, 320);
    const s = run(g);
    expect(Object.keys(s.vehicles.owned).length).toBe(1);
    expect(G.vehicleCost('transport', s)).toBe(Math.ceil(400 * S.SEASON.rebuildCost));
    expect(G.vehicleCost('transport', G.newCrewGame(NOW))).toBe(400);
  });
  it('Kampagne befallen: nur Kepler-7 Gebiet 1 bleibt, Ort passt', () => {
    const g = bigGame(8, 50);
    expect(Object.keys(g.zones).some((k) => k.startsWith('p1-r2'))).toBe(true);
    const s = run(g);
    expect(Object.keys(s.zones).every((k) => k.startsWith('p1-r1-'))).toBe(true);
    expect(s.location.region).toBe('r1');
    expect(G.regionCleared(s, 'p1', 'r1')).toBe(true);
  });
  it('Karte danach Purge und KI, nie neutral, Heimatplanet nicht Teil davon', () => {
    const s = run(bigGame(8, 50));
    const ownersOf = (x) => Object.values(x.war.sector).flatMap((p) => [p.hq, ...p.owners]);
    expect(ownersOf(s).every((o) => ['rust', 'swarm', 'iron'].includes(o))).toBe(true); // Gegner noch nicht da
    const later = S.devNextPhase(S.devNextPhase(s.season.id ? { ...s, season: { ...s.season, skew: 0 } } : s));
    const owners = ownersOf(later);
    expect(owners.every((o) => ['purge', 'rust', 'swarm', 'iron'].includes(o))).toBe(true);
    expect(owners).toContain('purge');
    expect(s.war.sector.p1).toBeUndefined();
    expect(s.war.joined).toBeFalsy();
    expect(s.war.garrisons).toEqual({});
  });
  it('Ewiges bleibt: Kommando, Statistik, Erfolge; Gefallene ab Lv 25 werden Ausbilder', () => {
    let g = bigGame(16, 80);
    g = { ...g, command: { ...g.command, points: 7, earned: 9, skills: { logistics: 2 } }, stats: { ...g.stats, kills: 1234 } };
    const s = run(g);
    expect(s.command.points).toBe(7);
    expect(s.command.skills).toEqual({ logistics: 2 });
    expect(s.stats.kills).toBe(1234);
    expect(Object.values(s.command.mentors).reduce((a, b) => a + b, 0)).toBe(12);
  });
  it('Wiederaufbau-Bonus wächst mit dem Beitrag und läuft aus', () => {
    const base = run(bigGame(8, 50));
    const strong = run(S.devAddPoints(bigGame(8, 50), 700));
    const at = (s, ms) => S.rebuildBonus({ ...s, lastTick: NOW + ms });
    expect(at(strong, 0)).toBeGreaterThan(at(base, 0));
    expect(at(base, 0)).toBeCloseTo(S.SEASON.rebuild.base);
    expect(at(base, 2 * 864e5)).toBeCloseTo(S.SEASON.rebuild.base / 2);
    expect(at(base, 5 * 864e5)).toBe(0);
    expect(G.teamStats({ ...base, lastTick: NOW }).creditMult).toBeGreaterThan(G.teamStats({ ...base, lastTick: NOW + 9 * 864e5 }).creditMult);
  });
  it('fasst nur Saison-Schlüssel und die Verluste an', () => {
    const g = bigGame(10, 50);
    const s = run(g);
    const touched = ['roster', 'team', 'vehicles', 'zones', 'credits', 'account', 'command', 'war', 'expeditions', 'location', 'season', 'battle', 'market'];
    for (const k of Object.keys(g)) {
      if (touched.includes(k)) continue;
      expect(s[k], k).toEqual(g[k]);
    }
    for (const k of S.SEASON_OWNED) expect(touched).toContain(k);
  });
  it('Spielstand bleibt spielbar (tick läuft)', () => {
    let s = run(bigGame(12, 70));
    for (let i = 0; i < 200; i++) s = G.tick(s, 0.25).state;
    expect(s.credits).toBeGreaterThan(0);
  });
});

describe('Saisonwechsel beim Laden', () => {
  it('checkSeason führt den Purge einmal aus, danach nicht mehr', () => {
    const g = bigGame(10, 50);
    const later = S.seasonEnd(g.season.id) + 1000;
    const a = S.checkSeason(g, later);
    expect(a.purged).toBe(true);
    expect(a.state.season.id).toBe(g.season.id + 1);
    const b = S.checkSeason(a.state, later);
    expect(b.purged).toBe(false);
    expect(b.state).toBe(a.state);
  });
  it('Bastion zählt bis zum Saisonende, auch wenn man über das Ende hinweg offline war (Mehr-Saisons-Sim)', () => {
    let g = bigGame(10, 50);
    const id = g.season.id;
    const bench = g.roster.filter((c) => !g.team.includes(c.id)).slice(0, 3);
    for (const c of bench) g = S.toggleBastion(g, c.id);
    // Zuletzt 10 Std. vor Saisonende geöffnet und verbucht, dann erst nach dem Ende wieder
    const last = S.seasonEnd(id) - 10 * 3600e3;
    g = { ...g, season: { ...g.season, points: 0, lastSettle: last, nestDay: -1 }, lastTick: last };
    const a = S.checkSeason(g, S.seasonEnd(id) + 3600e3);
    expect(a.purged).toBe(true);
    const C = S.seasonConfig(id);
    const want = 3 * C.defense.bastionRate * 10 * S.focusMult(C, 'bastion');
    expect(a.state.account.seasons[0].points).toBeGreaterThan(want * 0.99);
  });
  it('mehrere verpasste Saisonen ergeben genau einen Purge', () => {
    const g = bigGame(10, 50);
    const far = S.seasonEnd(g.season.id) + 3 * (S.SEASON_MS);
    const a = S.checkSeason(g, far);
    expect(a.state.season.id).toBe(S.seasonIdAt(far));
    expect(a.state.account.seasons.length).toBe(1);
  });
});

describe('Test-Modus', () => {
  it('Phase vorspulen springt zur nächsten Phase, in der letzten kommt der Purge', () => {
    let g = G.newCrewGame(Date.now());
    while (S.phaseAt(g).id !== 'omens') g = S.devNextPhase(g);
    expect(S.phaseAt(g).id).toBe('omens');
    g = S.devNextPhase(g);
    expect(S.phaseAt(g).id).toBe('purge');
    const id = g.season.id;
    g = S.devNextPhase(g);
    expect(g.season.id).toBe(id + 1);
    expect(S.phaseAt(g).id).toBe('calm');
    expect(S.pvpOpen(g)).toBe(false);
    expect(S.calmOn(g)).toBe(true);
    expect(S.checkSeason(g).purged).toBe(false);
  });
  it('Purge jetzt: Uhr bleibt stimmig, kein zweiter Purge sofort', () => {
    let g = bigGame(10, 50);
    g = S.devPurgeNow(g);
    expect(g.account.seasons.length).toBe(1);
    expect(S.checkSeason(g).purged).toBe(false);
    expect(S.phaseAt(g).id).toBe('calm');
  });
});

describe('Abwehr: Beitragspunkte', () => {
  const rng = (v) => () => v;
  const inOmens = (g = bigGame(10, 60)) => {
    let s = g;
    while (S.phaseAt(s).id !== 'omens') s = S.devNextPhase(s);
    return S.devNextPhase({ ...s, lastTick: Date.now() }) && s; // Vorboten
  };

  it('Wellen sind in der Rückeroberung gesperrt, in den Vorboten offen', () => {
    const g = bigGame(10, 60);
    expect(S.waveStatus(g).ok).toBe(false);
    const o = S.devNextPhase(g);
    expect(S.phaseAt(o).id).toBe('omens');
    expect(S.waveStatus(o).ok).toBe(true);
  });
  it('Tagesgewicht: 3 voll, 3 halb, danach ein Viertel; Wartezeit zwischen Wellen', () => {
    const C = S.seasonConfig(1);
    expect([0, 2, 3, 5, 6, 11, 12, 20].map((n) => S.waveWeight(n, C))).toEqual([1, 1, 0.5, 0.5, 0.25, 0.25, 0, 0]); // Tageslimit
    let s = S.devNextPhase(bigGame(10, 60));
    let now = Date.now();
    const a = S.fightWave(s, rng(0), now);
    expect(a.win).toBe(true);
    expect(a.points).toBeCloseTo(C.defense.wavePoints);
    expect(S.fightWave(a.state, rng(0), now + 1000).win).toBeNull(); // Abklingzeit
    const b = S.fightWave(a.state, rng(0), now + 20_000);
    expect(b.state.season.points).toBeCloseTo(2 * C.defense.wavePoints);
  });
  it('Tageslimit: Dauertippen bringt nach 12 Wellen nichts mehr (Playtest Runde 6)', () => {
    const C = S.seasonConfig(1);
    let s = S.devNextPhase(bigGame(10, 60));
    let now = Date.now();
    for (let i = 0; i < 60; i++) { now += 20_000; s = S.fightWave(s, rng(0), now).state; }
    const full = 3 * 10 + 3 * 5 + 6 * 2.5;
    expect(s.season.points).toBeCloseTo(full, 5);
    expect(S.waveStatus(s, now + 20_000).limit).toBe(true);
    expect(S.waveStatus(s, now + 20_000).ok).toBe(false);
  });
  it('Purge trägt gefallene Wachen aus der Basis aus', () => {
    let g = bigGame(10, 60);
    const ids = g.roster.map((c) => c.id);
    g = { ...g, base: { guards: ids.slice(-3), raidClock: 100, shield: 0, breach: 0, log: [] } };
    const r = S.purgeTransition(g, { toId: 2, now: Date.now() });
    expect(r.base.guards.every((id) => r.roster.some((c) => c.id === id))).toBe(true);
  });
  it('Verlorene Welle zählt ein Viertel, Gegner passt sich der Stärke an (Siegchance gleich bei klein und groß)', () => {
    const small = S.devNextPhase(bigGame(3, 20));
    const large = S.devNextPhase(bigGame(30, 150));
    const a = S.fightWave(small, rng(0.999), Date.now());
    expect(a.win).toBe(false);
    expect(a.points).toBeCloseTo(2.5);
    const cs = S.fightWave(small, rng(0), Date.now()).chance;
    const cl = S.fightWave(large, rng(0), Date.now()).chance;
    expect(cs).toBeCloseTo(0.7, 1);
    expect(cl).toBeCloseTo(0.7, 1);
  });
  it('Bastion gibt Punkte pro Stunde, auch offline, aber nur in den Abwehrphasen', () => {
    let g = bigGame(10, 60);
    g = S.toggleBastion(S.toggleBastion(g, g.roster[1].id), g.roster[2].id);
    const t0 = Date.now();
    g = { ...g, season: { ...g.season, lastSettle: t0 } };
    const before = S.settle(g, t0 + 3600e3 * 5);
    expect(before.season.points).toBe(0); // noch Rückeroberung
    let o = S.devNextPhase(g);
    o = { ...o, season: { ...o.season, lastSettle: t0 } };
    const after = S.settle(o, t0 + 3600e3 * 5);
    expect(after.season.points).toBeCloseTo(2 * S.seasonConfig(1).defense.bastionRate * 5, 1);
    expect(S.bastionPick(g).length).toBe(2);
    for (const c of g.roster.slice(3, 8)) g = S.toggleBastion(g, c.id);
    expect(S.bastionPick(g).length).toBe(S.seasonConfig(1).defense.bastionSlots);
  });
  it('Spenden zählen mit der Wurzel und sind pro Tag gedeckelt, Funkdienst einmal pro Tag', () => {
    let g = { ...S.devNextPhase(bigGame(10, 60)), credits: 1e12 };
    const p1 = S.donationPoints(g, 1e6);
    const p4 = S.donationPoints(g, 4e6);
    expect(p4 / p1).toBeCloseTo(2, 5);
    const a = S.donate(g, 1e12);
    expect(a.season.points).toBeLessThanOrEqual(S.seasonConfig(1).defense.donateCap + 1e-9);
    expect(S.donate(a, 1e6).season.points).toBe(a.season.points); // Tagesdeckel erreicht
    const sc = S.scout(g);
    expect(sc.season.points).toBe(S.seasonConfig(1).defense.scoutPoints);
    expect(S.scout(sc)).toBe(sc);
    expect(S.scout(S.devSkipDay(sc)).season.points).toBeGreaterThan(sc.season.points);
  });
  it('Nester werden jeden Tag schwächer', () => {
    let g = S.devNextPhase(S.devNextPhase(S.devPurgeNow(bigGame(8, 50))));
    expect(S.phaseAt(g).id).toBe('omens');
    const fortOf = (s) => Object.values(s.war.sector).find((p) => p.hq === 'purge').fort;
    const f0 = fortOf(g);
    g = S.devSkipDay(S.devSkipDay(g));
    expect(fortOf(g)).toBeLessThan(f0);
  });
});

describe('Eine ganze Saison (Bot)', () => {
  it('Spieler mit Abwehr verliert weniger als einer ohne, Vielspieler nicht unbegrenzt mehr', () => {
    const play = (wavesPerDay, bastion, donate) => {
      let g = bigGame(20, 60);
      g = { ...g, credits: 1e9 };
      const t0 = Date.now();
      g = { ...g, season: { ...g.season, lastSettle: t0 } };
      if (bastion) for (const c of g.roster.slice(1, 4)) g = S.toggleBastion(g, c.id);
      let now = t0;
      const days = 30;
      for (let d = 0; d < days; d++) {
        g = S.devSkipDay(g, now);
        for (let w = 0; w < wavesPerDay; w++) { now += 20_000; g = S.fightWave(g, () => 0.3, now).state; }
        if (donate) g = S.donate(g, 1e9, now);
        g = S.scout(g, now);
        now += 1000;
      }
      return { g, plan: S.planPurge(g) };
    };
    const none = play(0, false, false);
    const casual = play(3, true, false);
    const heavy = play(40, true, true);
    expect(none.plan.survivors.length).toBe(4);
    expect(casual.plan.survivors.length).toBeGreaterThanOrEqual(5);
    expect(heavy.plan.survivors.length).toBeLessThanOrEqual(9);
    expect(heavy.g.season.points).toBeLessThan(casual.g.season.points * 3);
    expect(heavy.g.season.points).toBeGreaterThan(casual.g.season.points);
    const after = S.purgeTransition(heavy.g, { now: Date.now() });
    expect(after.account.seasons[0].title).toBeTruthy();
    expect(after.account.cosmetics.length).toBeGreaterThan(0);
  });
});

describe('Finale: keine Spielerkämpfe', () => {
  it('Gebiete anderer Spieler sind nur vor dem Finale angreifbar', async () => {
    const W = await import('./war.js');
    let g = G.newCrewGame(Date.now());
    expect(W.canTargetTerritory(g, 'w1', 0, 'u2', 100, 100)).toBe(true);
    g = S.devNextPhase(g);
    expect(S.phaseAt(g).id).toBe('omens');
    expect(W.canTargetTerritory(g, 'w1', 0, 'u2', 100, 100)).toBe(true);
    g = S.devNextPhase(g);
    expect(S.phaseAt(g).id).toBe('purge');
    expect(S.pvpOpen(g)).toBe(false);
    expect(W.canTargetTerritory(g, 'w1', 0, 'u2', 100, 100)).toBe(false);
  });
});
