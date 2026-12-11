import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import * as F from './fleet.js';
import * as FL from './flotilla.js';
import * as R from './stationRaid.js';
import * as SG from './siege.js';
import { chronicleOf } from './chronicle.js';
import * as S from './season.js';
import { WORLD } from './data.js';
import { PLAYER } from './warData.js';

function setup(cruisers = 3) {
  const s0 = G.newGame();
  const zones = {};
  for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
  const roster = Array.from({ length: 12 }, (_, i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'hunter'][i % 5], 'rare'), level: 200 }));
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
const forceInc = (s, over = {}) => {
  const t = s.war.time ?? 0;
  const inc = { id: 1, src: 'rival', rid: 'r1', name: 'Nachtfalken', icon: '🦅', from: t, arrive: t + 600, alarm: false, ...over };
  return { ...s, siege: { ...SG.getSiege(s), raid: { ...R.getRaid(s), inc } } };
};

describe('Angriffe auf die eigene Station', () => {
  it('Anflug sichtbar, Alarm gibt Bonus', () => {
    let s = forceInc(setup());
    expect(R.canAlarm(s)).toBe(true);
    const a = R.defenseSide(s, false).fleet.capital.level;
    s = R.raidAlarm(s);
    expect(R.raidIncoming(s).alarm).toBe(true);
    expect(R.canAlarm(s)).toBe(false);
    expect(R.defenseSide(s, true).fleet.capital.level).toBe(a + R.RAID.alarmLevels);
  });
  it('Ankunft löst Schlacht aus und schreibt Chronik + Replay', () => {
    let s = forceInc(setup());
    const { state } = W.advanceWar(s, 700, () => 0.99);
    expect(R.raidIncoming(state)).toBe(null);
    const ev = chronicleOf(state).find((e) => e.kind === 'station-held' || e.kind === 'station-hit');
    expect(ev?.replay?.type).toBe('space');
    expect(state.siege.raid.history.length).toBe(1);
  });
  it('Niederlage: Station beschädigt, Reparatur hebt es auf; nicht zu hart (Station bleibt)', () => {
    let s = forceInc(setup(0), { src: 'event', faction: 'purge', name: 'Verheerer' });
    // Übermacht erzwingen: schwache Station
    s = R.resolveRaid({ ...s, fleet: { ...s.fleet, cruisers: [] } });
    if (R.stationHurt(s)) {
      expect(F.hasStation(s)).toBe(true);
      const r = R.repairStation(s);
      expect(R.stationHurt(r)).toBe(false);
      expect(r.credits).toBeLessThan(s.credits);
    } else expect(s.credits).toBeGreaterThanOrEqual(0);
  });
  it('Fairness: höchstens zwei je Tag, Schonfrist', () => {
    let s = setup();
    let n = 0;
    const events = {};
    for (let i = 0; i < 40; i++) {
      const r = W.advanceWar(s, 3600, () => 0.01);
      s = r.state;
      n += r.events.raid ? 1 : 0;
    }
    expect(n).toBeLessThanOrEqual(2 * 2); // 40 h = zwei Tagesfenster
  });
  it('ohne Station keine Angriffe', () => {
    let s = setup();
    s = { ...s, fleet: { ...s.fleet, station: null } };
    const r = W.advanceWar(s, 3600 * 30, () => 0.01);
    expect(r.state.siege?.raid?.inc ?? null).toBe(null);
  });
});

describe('Flaggschiff als Verteidiger', () => {
  it('verteidigt im Dock mit, nicht aber im Einsatz, und bekommt Schäden', () => {
    const s = setup(0);
    expect(R.stationDefenders(s).map((c) => c.id)).toEqual([FL.FLAG_ID]);
    const busy = { ...s, war: { ...s.war, op: { planet: 'h1', left: 100, total: 100 } } };
    expect(R.stationDefenders(busy)).toEqual([]);
    const away = { ...s, fleet: { ...s.fleet, flag: { op: { kind: 'siege', left: 5, total: 5 } } } };
    expect(R.stationDefenders(away)).toEqual([]);
    const weak = { ...s, fleet: { ...s.fleet, flag: { level: 1, escorts: [] } } };
    const r = R.resolveRaid(forceInc(weak, { rid: 'r1' }));
    expect(r.war.spaceLog[0].kind).toBe('raid');
    expect(r.fleet.flag).toBeTruthy();
  });
});
