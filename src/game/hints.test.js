import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import { onboardingHint } from './hints.js';

describe('Onboarding-Hinweise', () => {
  it('führt vom Kampf zum Upgrade und zur Anwerbung', () => {
    let s = G.newGame(1);
    expect(onboardingHint(s).id).toBe('fight');
    s = { ...s, stats: { ...s.stats, kills: 6 }, credits: 1e6 };
    expect(onboardingHint(s).id).toBe('upgrade');
    s = { ...s, roster: [{ ...s.roster[0], level: 5 }] };
    expect(['hire', 'rally', null]).toContain(onboardingHint(s)?.id ?? null);
  });
  it('lässt sich abschalten und endet nach dem Einstieg', () => {
    let s = G.newGame(1);
    expect(onboardingHint({ ...s, hintsOff: true })).toBe(null);
    expect(onboardingHint({ ...s, stats: { ...s.stats, zones: 6 } })).toBe(null);
  });
});
