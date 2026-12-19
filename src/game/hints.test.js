import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { onboardingHint } from './hints.js';

describe('Onboarding-Hinweise', () => {
  it('führt vom Kampf zum Upgrade und zur Anwerbung', () => {
    let s = G.newCrewGame(1);
    expect(onboardingHint(s).id).toBe('fight');
    s = { ...s, stats: { ...s.stats, kills: 6 }, credits: 1e6 };
    expect(onboardingHint(s).id).toBe('upgrade');
    s = { ...s, roster: [{ ...s.roster[0], level: 5 }] };
    expect(['hire', 'rally', null]).toContain(onboardingHint(s)?.id ?? null);
  });
  it('lässt sich abschalten und endet nach dem Einstieg', () => {
    let s = G.newCrewGame(1);
    expect(onboardingHint({ ...s, hintsOff: true })).toBe(null);
    expect(onboardingHint({ ...s, stats: { ...s.stats, zones: 6 } })).toBe(null);
  });
  it('weist auf abholbare Aufträge hin, bis einer abgeholt wurde', () => {
    let s = G.newCrewGame(1);
    s = { ...s, stats: { ...s.stats, kills: 20 }, credits: 0, daily: { day: 'x', done: 0, quests: [{ id: 'kills', base: 0, claimed: false }] } };
    const ready = { ...s, stats: { ...s.stats, kills: 5000 } };
    const hint = onboardingHint(ready);
    expect(['daily', 'upgrade', 'hire', 'rally']).toContain(hint?.id);
  });
});

describe('Onboarding-Hinweise Flottenkern', () => {
  it('Kreuzer kämpft, dann Geschütze, nach Gebiet 1 das Begleitschiff', () => {
    const s = G.newGame(1);
    expect(onboardingHint(s).id).toBe('fight');
    expect(onboardingHint({ ...s, credits: 1e4, stats: { ...s.stats, kills: 8 } }).id).toBe('upgrade');
    const after = { ...s, stats: { ...s.stats, kills: 30 }, zones: { [G.zoneKey('p1', 'r1', 20)]: { kills: 15, cleared: true } } };
    expect(onboardingHint(after).id).toBe('escort');
  });
});
