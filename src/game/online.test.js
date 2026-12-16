import { describe, it, expect, afterEach } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import * as F from './fleet.js';
import * as R from './stationRaid.js';
import * as SG from './siege.js';
import * as S from './season.js';
import * as ON from './online.js';
import { getPlayerCount } from './galaxySize.js';
import { rollStart } from './startWorld.js';
import { honorsOf } from './honors.js';
import { WORLD } from './data.js';
import { PLAYER } from './warData.js';
import { detPow, simulateBattle, battleDigest } from './spaceBattle.js';

function setup(cruisers = 3, level = 200) {
  const s0 = G.newGame();
  const zones = {};
  for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
  const roster = Array.from({ length: 12 }, (_, i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'hunter'][i % 5], 'rare'), level }));
  let s = { ...s0, zones, roster, team: roster.slice(0, 4).map((c) => c.id), credits: 1e15 };
  s = W.joinWar(F.buildShip(s));
  const sp = s.war.sector.h1;
  s = { ...s, war: { ...s.war, sector: { ...s.war.sector, h1: { ...sp, owners: sp.owners.map(() => PLAYER), hq: PLAYER, claimed: true } } } };
  s = F.buildStation(s);
  s = F.upgradeStation(F.upgradeStation(s));
  s = { ...s, war: { ...s.war, jumps: { j1: { kind: 'gate', owner: PLAYER } } } };
  for (let i = 0; i < cruisers; i++) s = F.buildCruiser(s);
  const cands = F.crewCandidates(s);
  F.getFleet(s).cruisers.forEach((k, i) => { cands.slice(i * 3, i * 3 + 3).forEach((c) => { s = F.toggleCrew(s, k.id, c.id); }); });
  while (!S.pvpOpen(s)) s = S.devNextPhase(s);
  return s;
}
const NOW = Date.now();
const snap = (s, uid, over = {}) => ({ ...ON.buildSnapshot(s, { uid, now: NOW }), uid, seen: NOW - 60e3, ...over });

afterEach(() => ON.setRoster(null));

describe('Schnappschuss', () => {
  it('enthält Station, Verteidigung ohne Turm-Stufen, Besitz, keine Konto-Daten', () => {
    const s = setup();
    const p = ON.buildSnapshot(s, { uid: 'abc', now: NOW });
    expect(p.station).toMatchObject({ level: 3 });
    expect(p.def.ships.length).toBeGreaterThan(0);
    expect(p.held).toContain('h1');
    expect(p.name).toBe(ON.companyFor('abc').name);
    expect(JSON.stringify(p)).not.toMatch(/@|email/);
    // Firestore: keine verschachtelten Listen
    const nested = (x) => Array.isArray(x) ? x.some((y) => Array.isArray(y) || nested(y)) : x && typeof x === 'object' ? Object.values(x).some(nested) : false;
    expect(nested(p)).toBe(false);
  });
  it('Kompanie-Name umbenennen, gesäubert und gekürzt', () => {
    const s = ON.setCompanyName(G.newGame(), '  <Stahl>wölfe!!! mit sehr langem Namen  ');
    expect(ON.ownCompany(s, 'x').name).toBe('Stahlwölfe mit sehr lang');
  });
});

describe('Roster ersetzt Stellvertreter', () => {
  it('echte Spieler werden Rivalen, Stellvertreter fallen weg, Galaxie zählt Spieler', () => {
    const b = setup();
    ON.setRoster([snap(b, 'bob'), snap(setup(0), 'me'), { uid: 'old', seen: NOW - 30 * 86400e3 }], { selfUid: 'me', now: NOW });
    const real = SG.RIVALS.filter((r) => r.real);
    expect(real).toHaveLength(1);
    expect(real[0].uid).toBe('bob');
    expect(SG.RIVALS.length).toBe(1 + SG.GHOSTS.length - ON.ONLINE.ghostsPerPlayer);
    expect(SG.RIVALS.some((r) => r.id === 'r8')).toBe(false);
    expect(getPlayerCount()).toBe(2); // bob + ich, "old" ist inaktiv
    ON.setRoster(null);
    expect(SG.RIVALS).toHaveLength(SG.GHOSTS.length);
  });
  it('Rivalen-Flotte = veröffentlichte Verteidigung', () => {
    const b = setup();
    ON.setRoster([snap(b, 'bob')], { selfUid: 'me', now: NOW });
    const r = SG.RIVALS.find((x) => x.real);
    const f = SG.rivalFleet(setup(), r.id);
    expect(f.ships).toEqual(r.fleet.ships);
  });
  it('Schutz: Ziel unter Schutz ist nicht angreifbar', () => {
    const b = setup();
    ON.setRoster([snap(b, 'bob', { shieldUntil: Date.now() + 3600e3 })], { selfUid: 'me', now: NOW });
    const r = SG.RIVALS.find((x) => x.real);
    const a = setup();
    expect(SG.siegePreview(a, r.id, F.getFleet(a).cruisers.map((c) => c.id)).reason).toMatch(/Schutz/);
  });
});

describe('Angriff auf einen echten Spieler', () => {
  it('Ergebnis landet im Postausgang, Verteidiger verbucht es nach Prüfung genau einmal', () => {
    const a = setup();
    const b = setup();
    ON.setRoster([snap(b, 'bob')], { selfUid: 'me', now: NOW });
    const r = SG.RIVALS.find((x) => x.real);
    const cids = F.getFleet(a).cruisers.map((c) => c.id);
    const pv = SG.siegePreview(a, r.id, cids);
    expect(pv.reason).toBeNull();
    const t = SG.startSiege(a, r.id, cids);
    const res = W.advanceWar(t, SG.siegeTravel(a, r.id) + 1, () => 0.5).state;
    const out = SG.getSiege(res).outbox;
    expect(out).toHaveLength(1);
    const ev = { ...out[0], aName: 'Testwölfe', id: 'bob_1' };
    expect(ev.target).toBe('bob');
    // Verteidiger
    const credits0 = b.credits;
    const got = R.applyPlayerAttack(b, ev);
    expect(got.ok).toBe(true);
    expect(got.won).toBe(!ev.won);
    if (ev.won) {
      expect(got.state.credits).toBeLessThan(credits0);
      expect(R.stationHurt(got.state)).toBe(true);
    } else expect(got.state.credits).toBeGreaterThan(credits0);
    expect(got.state.war.chronicle[0].kind).toBe(ev.won ? 'station-hit' : 'station-held');
    // doppelt zugestellt: nichts passiert
    const again = R.applyPlayerAttack(got.state, ev);
    expect(again.ok).toBe(false);
    expect(again.state.credits).toBe(got.state.credits);
    // Postausgang leeren
    expect(SG.getSiege(ON.clearOutbox(res, [out[0].id])).outbox).toHaveLength(0);
  });
  it('manipulierte Ereignisse werden verworfen', () => {
    const a = setup();
    const b = setup();
    ON.setRoster([snap(b, 'bob')], { selfUid: 'me', now: NOW });
    const r = SG.RIVALS.find((x) => x.real);
    const cids = F.getFleet(a).cruisers.map((c) => c.id);
    const res = W.advanceWar(SG.startSiege(a, r.id, cids), SG.siegeTravel(a, r.id) + 1, () => 0.5).state;
    const ev = { ...SG.getSiege(res).outbox[0], aName: 'X', id: 'e1' };
    expect(R.checkPlayerAttack(b, { ...ev, won: !ev.won })).toMatch(/Ergebnis/);
    const weak = { ...ev.b, capital: { level: 1 }, ships: ev.b.ships.map((x) => ({ ...x, level: 1 })) };
    expect(R.checkPlayerAttack(b, { ...ev, b: weak, won: true })).toBeTruthy();
    expect(R.checkPlayerAttack(b, { ...ev, hpB: 0.2 })).toMatch(/Underdog/);
    const bad = R.applyPlayerAttack(b, { ...ev, id: 'e2', won: !ev.won });
    expect(bad.ok).toBe(false);
    expect(bad.state.credits).toBe(b.credits);
  });
  it('Stellvertreter würfeln weiter Angriffe, echte Spieler nicht', () => {
    const b = setup();
    ON.setRoster([snap(b, 'bob')], { selfUid: 'me', now: NOW });
    let s = setup();
    const seen = new Set();
    for (let i = 0; i < 40; i++) {
      s = { ...s, siege: { ...SG.getSiege(s), raid: { ...R.getRaid(s), inc: null, clock: 0, lastEnd: -1e9, day: { left: 86400, count: 0 } } } };
      const x = R.advanceRaids(s, 1, (() => { let k = i; return () => ((k = (k * 9301 + 49297) % 233280) / 233280) * 0.3; })());
      const inc = R.raidIncoming(x);
      if (inc?.rid) seen.add(inc.rid);
    }
    expect([...seen].every((id) => !id.startsWith('p-'))).toBe(true);
  });
});

describe('Startwelten, Galaxie, Ehrentitel', () => {
  it('belegte Startwelten werden nicht gezogen', () => {
    const taken = new Set(['k7', 'tarsis', 'halcyon', 'nyx', 'brandt', 'sorrel', 'ilium']);
    for (let i = 0; i < 10; i++) expect(rollStart(i / 10, 8, taken)).toBe('vael');
    const all = new Set(['k7', 'tarsis', 'halcyon', 'nyx', 'brandt', 'sorrel', 'ilium', 'vael']);
    expect(['orsk', 'tavo', 'ulmar', 'zeph']).toContain(rollStart(0.5, 8, all));
    ON.setRoster([{ uid: 'bob', start: 'k7', seen: NOW }], { selfUid: 'me', now: NOW });
    for (let i = 0; i < 10; i++) expect(rollStart(i / 10)).not.toBe('k7');
  });
  it('Startplanet nur ganz am Anfang tauschbar', () => {
    const fresh = G.newGame(Date.now(), 'k7');
    expect(ON.swapStart(fresh, 'nyx').account.start).toBe('nyx');
    const veteran = setup();
    expect(ON.swapStart(veteran, 'nyx')).toBe(veteran);
  });
  it('Galaxie-Ergebnis aus der Summe aller Spieler, nie schlechter als allein', () => {
    let me = G.newGame();
    me = { ...me, season: { ...S.getSeason(me), points: 500 } };
    const sid = S.getSeason(me).id;
    const others = [1, 2, 3].map((i) => ({ uid: `p${i}`, sid, points: 600, seen: NOW }));
    ON.setRoster(others, { selfUid: 'me', now: NOW });
    const g = ON.galaxyTotal(me, NOW);
    expect(g).toEqual({ total: 2300, players: 4 });
    // 2300 >= 900 * 4^0.9 (~3110)? nein -> Stufe 0
    expect(ON.galaxyTierOnline(me, NOW)).toBe(0);
    ON.setRoster(others.map((p) => ({ ...p, points: 1200 })), { selfUid: 'me', now: NOW });
    expect(ON.applyGalaxyTotal(me, NOW).season.galaxyTier).toBe(1);
    // allein schon Stufe 2 bleibt
    const strong = { ...me, season: { ...me.season, galaxyTier: 2 } };
    expect(ON.galaxyTierOnline(strong, NOW)).toBe(2);
  });
  it('Ehrentitel aus echten Werten', () => {
    const me = G.newGame();
    const hist = (raids) => ({ 3: { points: 50, bastionHours: 10, donated: 100, scouts: 2, raids } });
    ON.setRoster([{ uid: 'a', name: 'Glutraben', hist: hist(9), seen: NOW }, { uid: 'b', name: 'Frostvipern', hist: hist(0), seen: NOW }], { selfUid: 'me', now: NOW });
    const h = honorsOf(me, 3);
    expect(h.find((x) => x.id === 'raider')?.who).toMatch(/Glutraben/);
    const comps = ON.onlineCompanies(me, 3);
    expect(comps.map((c) => c.id)).toEqual(['a', 'b']);
  });
});

describe('Beide Seiten sehen dieselbe Schlacht', () => {
  const attack = () => {
    const a = setup();
    const b = setup();
    ON.setRoster([snap(b, 'bob')], { selfUid: 'me', now: NOW });
    const r = SG.RIVALS.find((x) => x.real);
    const cids = F.getFleet(a).cruisers.map((c) => c.id);
    const res = W.advanceWar(SG.startSiege(a, r.id, cids), SG.siegeTravel(a, r.id) + 1, () => 0.5).state;
    // Weg über Firestore: nur JSON-Felder kommen an
    const ev = JSON.parse(JSON.stringify({ ...SG.getSiege(res).outbox[0], aName: 'Testwölfe', id: 'bob_9', ver: 'x' }));
    return { a, b, res, ev };
  };
  it('detPow ist exakt für ganze Stufen und nah an Math.pow für halbe', () => {
    expect(detPow(1.5, 3)).toBe(3.375);
    for (const e of [0, 0.5, 1.25, 2.75, 7.5, 12.125]) expect(detPow(1.37, e) / Math.pow(1.37, e)).toBeCloseTo(1, 2);
  });
  it('Replay des Angreifers und des Verteidigers sind identisch (Daten, Sieger, Verluste, Schüsse)', () => {
    const { res, b, ev } = attack();
    const mine = res.war.spaceLog.find((x) => x.kind === 'siege');
    const got = R.applyPlayerAttack(b, ev);
    expect(got.ok).toBe(true);
    const theirs = got.state.war.spaceLog[0];
    expect(theirs.seed).toBe(mine.seed);
    expect(theirs.a).toEqual(mine.a);
    expect(theirs.b).toEqual(mine.b);
    expect(theirs.opts).toEqual(mine.opts);
    expect(theirs.won).toBe(mine.won);
    const r1 = simulateBattle(mine.a, mine.b, mine.seed, mine.opts);
    const r2 = simulateBattle(theirs.a, theirs.b, theirs.seed, theirs.opts);
    expect(r2).toEqual(r1);
    expect(battleDigest(r1)).toBe(ev.dg);
  });
  it('anderer Fingerabdruck (andere Version/Engine) wird erkannt und verworfen', () => {
    const { b, ev } = attack();
    const bad = R.applyPlayerAttack(b, { ...ev, dg: 'abweichend' });
    expect(bad.ok).toBe(false);
    expect(bad.reason).toMatch(/rechnet anders/);
    expect(bad.state.credits).toBe(b.credits);
  });
  it('Urteil des Verteidigers kommt beim Angreifer an', () => {
    const { res } = attack();
    const s1 = ON.noteSent(res, { id: 'bob_9', rname: 'Bob', t: 1 });
    const ok = ON.applyVerdict(s1, 'bob_9', 'ok');
    expect(SG.getSiege(ok).sent).toHaveLength(0);
    expect(ok.war.log[0]).toMatch(/gleiche Schlacht/);
    const no = ON.applyVerdict(s1, 'bob_9', 'rejected', 'Ergebnis passt nicht zur Schlacht');
    expect(no.war.log[0]).toMatch(/nicht anerkannt/);
    expect(ON.applyVerdict(no, 'bob_9', 'ok')).toBe(no);
  });
});
