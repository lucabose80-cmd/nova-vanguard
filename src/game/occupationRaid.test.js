import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import * as OR from './occupationRaid.js';
import * as O from './occupation.js';
import * as LD from './landing.js';
import { WORLD } from './data.js';

const clearPlanet = (s, pid) => {
  const zones = { ...s.zones };
  for (const r of WORLD.find((p) => p.id === pid).regions) zones[G.zoneKey(pid, r.id, 20)] = { kills: 0, cleared: true };
  return { ...s, zones };
};
const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };
const H = 3600;
const withCompanies = (s, n) => ({ ...s, barracks: { level: 3, companies: Array.from({ length: n }, (_, i) => ({ id: `x${i + 1}`, type: 'shield', origin: null, level: 5, readyAt: 0, loaded: null })) } });


describe('Ereignisse bedrohen unbesetzte Planeten', () => {
  it('ohne Eroberung passiert nichts', () => {
    const s = G.newGame();
    expect(OR.advanceOccRaids(s, 10 * H, () => 0)).toBe(s);
  });

  it('unbesetzter Planet wird nach Schonfrist angekündigt; Alarm und Posten verbessern die Chance', () => {
    let s = clearPlanet(G.newGame(), 'p2');
    s = OR.advanceOccRaids(s, 1, () => 0.5); // Schonfrist beginnt
    const ev = {};
    s = OR.advanceOccRaids(s, OR.OCC_RAID.interval - 10, () => 0);
    s = OR.advanceOccRaids(s, 20, () => 0, ev);
    const inc = OR.occIncoming(s);
    expect(inc?.pid).toBe('p2');
    expect(ev.occIncoming.eta).toBeGreaterThan(0);
    const before = OR.occPreview(s).hold;
    s = OR.occAlarm(s);
    expect(OR.occPreview(s).hold).toBeGreaterThanOrEqual(before);
    expect(OR.canAlarm(s)).toBe(false);
  });

  it('Schonfrist: direkt nach der Eroberung kein Angriff', () => {
    let s = clearPlanet(G.newGame(), 'p2');
    s = OR.advanceOccRaids(s, 3600, () => 0); // gerade erst beobachtet, Schonfrist läuft
    expect(OR.occIncoming(s)).toBeNull();
  });

  it('voll besetzter Planet (2 Posten) wird nicht angegriffen', () => {
    let s = clearPlanet(G.newGame(), 'p2');
    s = LD.garrisonCompany(LD.garrisonCompany(withCompanies(s, 2), 'x1', 'p2'), 'x2', 'p2');
    expect(OR.isWeak(s, 'p2')).toBe(false);
    s = OR.advanceOccRaids(s, 1, () => 0);
    s = OR.advanceOccRaids(s, 30 * H, () => 0);
    expect(OR.occIncoming(s)).toBeNull();
    expect(s.occRaid.history).toEqual([]);
  });

  it('Niederlage plündert mild: Bonus ruht, Zonen bleiben, Opfern bleibt möglich', () => {
    let s = clearPlanet(G.newGame(), 'p2');
    s = LD.garrisonCompany(withCompanies({ ...s, credits: 1000 }, 1), 'x1', 'p2');
    expect(O.occFactor(s, 'p2')).toBeGreaterThan(0);
    s = { ...s, occRaid: { ...OR.getOccRaid(s), t: 100, seen: { p2: 0 }, inc: { id: 1, pid: 'p2', faction: 'swarm', name: 'Der Schwarm', icon: '🪲', from: 0, arrive: 50, alarm: false, roll: 1 } } };
    const out = OR.advanceOccRaids(s, 1, () => 0.999999); // rng nahe 1: Angriff gelingt
    expect(out.occRaid.inc).toBeNull();
    expect(out.occRaid.history[0].held).toBe(false);
    expect(out.credits).toBeLessThan(1000);
    expect(O.occFactor(out, 'p2')).toBe(0);
    expect(G.planetCleared(out, 'p2')).toBe(true);
    expect(O.canSacrifice(out, 'p2')).toBe(true);
    // nach der Ruhezeit wirkt der Bonus wieder
    const later = OR.advanceOccRaids(out, OR.OCC_RAID.hurt + 10, () => 1);
    expect(O.occFactor(later, 'p2')).toBeGreaterThan(0);
  });

  it('Tagesgrenze und Pause: nie mehr als dayCap Angriffe am Tag', () => {
    let s = clearPlanet(G.newGame(), 'p2');
    s = OR.advanceOccRaids(s, 1, () => 0.5);
    let count = 0;
    for (let i = 0; i < 48; i++) {
      s = OR.advanceOccRaids(s, H / 2, () => 0);
      if (s.occRaid.history.length > count) count = s.occRaid.history.length;
      if (OR.occIncoming(s)) s = OR.advanceOccRaids(s, 20 * 60, () => 0.5);
    }
    expect(s.occRaid.seq).toBeLessThanOrEqual(OR.OCC_RAID.dayCap * 2 + 1);
  });

  it('Opfern des Planeten bricht den Anflug ohne Folgen ab', () => {
    let s = clearPlanet(G.newGame(), 'p2');
    s = { ...s, occRaid: { ...OR.getOccRaid(s), t: 100, seen: { p2: 0 }, inc: { id: 1, pid: 'p2', faction: 'swarm', name: 'x', icon: '', from: 0, arrive: 50, alarm: false, roll: 1 } } };
    s = O.sacrificePlanet(s, 'p2');
    const out = OR.advanceOccRaids(s, 1, () => 0);
    expect(out.occRaid.inc).toBeNull();
  });
});
