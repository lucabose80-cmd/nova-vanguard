import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import * as C from './chronicle.js';
import { WORLD } from './data.js';

function veteran(level = 200) {
  let s = G.newCrewGame();
  const zones = {};
  for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
  const roster = [0, 1, 2, 3, 4, 5].map((i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'soldier', 'guardian'][i], 'rare'), level }));
  return { ...s, zones, roster, team: roster.slice(0, 4).map((c) => c.id), fleet: { ship: true } };
}
const fixed = (v) => () => v;
function advFlush(s, dt, rng) {
  const a = W.advanceWar(s, dt, rng);
  if (!a.state.war.incoming?.length) return a;
  const war = { ...a.state.war, incoming: a.state.war.incoming.map((i) => ({ ...i, arrive: 0 })) };
  return W.advanceWar({ ...a.state, war }, 0.01, rng);
}
function attacked(rng) {
  let s = W.joinWar(veteran());
  s = W.startOperation(s, 'h1', 0);
  s = W.advanceWar(s, s.war.op.total + 1, fixed(0.99)).state;
  s = W.startOperation(s, 'h1', 1);
  s = W.advanceWar(s, s.war.op.total + 1, fixed(0.99)).state;
  s = { ...s, war: { ...s.war, jumps: { j1: 'gate' }, sector: { ...s.war.sector, h1: { ...s.war.sector.h1, shield: 0 } }, aiClock: 0 } };
  return advFlush(s, 1, rng).state;
}

describe('Kriegschronik', () => {
  it('verlorenes Gebiet wird mit Replay-Daten eingetragen und ist ungelesen', () => {
    const s = attacked(fixed(0));
    const e = C.chronicleOf(s).find((x) => x.kind === 'ground-lost');
    expect(e).toBeDefined();
    expect(e.replay).toMatchObject({ type: 'ground', attackerWon: true });
    expect(C.hasUnseen(s)).toBe(true);
    const rep = C.awayReport(s);
    expect(rep.lost).toBeGreaterThan(0);
    expect(rep.planets[0].pid).toBe('h1');
  });

  it('abgewehrter Angriff ist ein Ereignis; als gelesen markiert verschwindet er aus dem Bericht', () => {
    const s = attacked(fixed(0.99));
    if (!C.chronicleOf(s).length) return; // kein Angriff gewürfelt
    const r = C.markSeen(s);
    expect(C.hasUnseen(r)).toBe(false);
    expect(C.awayReport(r).events).toHaveLength(0);
    expect(C.chronicleOf(r).length).toBe(C.chronicleOf(s).length);
  });

  it('Kampfverlauf ist wiederholbar, endet mit Sieger bei Rest und Verlierer bei 0', () => {
    const rp = { atk: 100, def: 80, seed: 5, attackerWon: true };
    const a = C.groundTimeline(rp);
    expect(a).toEqual(C.groundTimeline(rp));
    expect(a.at(-1).d).toBe(0);
    expect(a.at(-1).a).toBeGreaterThan(0);
    const b = C.groundTimeline({ ...rp, attackerWon: false });
    expect(b.at(-1).a).toBe(0);
  });

  it('jede Ereignisart hat Symbol, Titel und Zeile', () => {
    for (const [k, v] of Object.entries(C.EVENT_KINDS)) {
      expect(v.icon && v.title && typeof v.line === 'function', k).toBeTruthy();
    }
  });

  it('Chronik ist begrenzt', () => {
    const war = { time: 1 };
    for (let i = 0; i < 100; i++) C.record(war, { kind: 'ground-held', pid: 'h1', idx: 0 });
    expect(war.chronicle).toHaveLength(C.CHRONICLE_MAX);
  });
});

describe('Angriffe auf eroberte Planeten in der Chronik', () => {
  it('Ergebnis eines Planetenangriffs steht im Kriegsbericht', async () => {
    const OR = await import('./occupationRaid.js');
    let s = G.newCrewGame();
    const zones = {};
    for (const r of WORLD[1].regions) zones[G.zoneKey('p2', r.id, 20)] = { kills: 0, cleared: true };
    s = { ...s, zones, war: W.newWar() };
    s = { ...s, occRaid: { ...OR.getOccRaid(s), seen: { p2: -1e6 }, inc: { id: 1, pid: 'p2', faction: 'raiders', name: 'Banden', icon: '☠', from: 0, arrive: 0, alarm: false, roll: 1 } } };
    const r = G.tick(s, 5, () => 0);
    const next = r.state ?? r;
    const e = C.chronicleOf(next).find((x) => x.kind === 'occ-held' || x.kind === 'occ-hit');
    expect(e).toBeDefined();
    expect(C.EVENT_KINDS[e.kind].line(e)).toContain('Banden');
    expect(C.hasUnseen(next)).toBe(true);
  });
});
