// Galaxiekrieg, Invasion und Kreuzer im Flottenmodus (Etappe 6 Kern-Umbau): ohne Trupp, nur Flotte und Kompanien
import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import * as S from './season.js';
import * as B from './barracks.js';
import * as F from './fleet.js';
import { JUMPS } from './warData.js';

const cleared = (s, n) => {
  const zones = { ...s.zones };
  for (const r of ['r1', 'r2', 'r3', 'r4', 'r5'].slice(0, n)) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r, i)] = { kills: 15, cleared: true };
  return { ...s, zones };
};
const withCompanies = (n, level = 1) => {
  let s = B.upgradeKaserne(B.upgradeKaserne({ ...cleared(G.newGame(1000), 3), credits: 1e15 }));
  for (let i = 0; i < n; i++) { s = B.grantCompany(s, () => 0); }
  const cs = B.companies(s).map((c) => ({ ...c, level }));
  return { ...s, barracks: { ...s.barracks, companies: cs } };
};

describe('Flottenmodus im Krieg', () => {

  it('Tore und Blockaden kämpft die Flotte: Chance wächst mit Kern und Begleitern, Operation ohne Soldaten', () => {
    let s = W.joinWar(withCompanies(1));
    const jid = Object.keys(JUMPS)[0];
    const weak = W.jumpChance(s, jid);
    const strong = W.jumpChance({ ...s, flagship: { ...s.flagship, guns: 200, hull: 200 } }, jid);
    expect(strong).toBeGreaterThan(weak);
    expect(W.fleetPowerOf(s)).toBeGreaterThan(0);
  });

});

describe('Invasion im Flottenmodus', () => {
  it('betrifft Kompanien: mindestens die Hälfte fällt', () => {
    const s = withCompanies(5, 6);
    const plan = S.planPurge(s);
    expect(plan.crew).toBe(5);
    expect(plan.survivors.length).toBeLessThanOrEqual(3);
    expect(plan.survivors.length).toBeGreaterThanOrEqual(1);
    expect(plan.fallen.length + plan.survivors.length).toBe(5);
  });

  it('Bunker-Kompanien behalten die Stufe, die übrigen halbe; Kaserne höchstens Stufe 1', () => {
    let s = withCompanies(4, 8);
    const [a] = B.companies(s);
    s = S.toggleBunker(s, a.id);
    expect(S.bunkerPick(s)).toEqual([a.id]);
    const after = S.purgeTransition(s, { toId: 2 });
    const kept = B.companies(after);
    expect(B.barracksLevel(after)).toBeLessThanOrEqual(1);
    expect(kept.some((c) => c.id === a.id && c.level === 8)).toBe(true);
    expect(kept.filter((c) => c.id !== a.id).every((c) => c.level === 4)).toBe(true);
  });

  it('Abwehrwellen kämpft die Flotte (kein Trupp nötig)', () => {
    const s = withCompanies(1);
    const st = S.waveStatus(s, Date.now());
    expect(st.n).toBeDefined();
    expect(S.bastionPick({ ...s, season: { ...S.getSeason(s), garrison: ['fremd'] } })).toEqual([]);
  });
});
