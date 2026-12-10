import { describe, it, expect } from 'vitest';
import { applyOfflineBoost, canBoost, boostWaitMs, BOOST_COOLDOWN } from './offlineBoost.js';

const summary = { seconds: 3600, credits: 500, kills: 40 };
const base = { credits: 1000, stats: {} };

describe('offlineBoost', () => {
  it('verdoppelt die Offline-Credits genau einmal pro Cooldown', () => {
    const now = 1e12;
    const a = applyOfflineBoost(base, summary, now);
    expect(a.credits).toBe(1500);
    expect(a.stats.offlineBoosts).toBe(1);
    expect(canBoost(a, summary, now + 1000)).toBe(false);
    expect(applyOfflineBoost(a, summary, now + 1000).credits).toBe(1500);
    expect(boostWaitMs(a, now)).toBe(BOOST_COOLDOWN);
    expect(canBoost(a, summary, now + BOOST_COOLDOWN)).toBe(true);
  });
  it('kurze Pausen und leere Beute geben keinen Bonus', () => {
    expect(canBoost(base, { seconds: 120, credits: 50 })).toBe(false);
    expect(canBoost(base, { seconds: 3600, credits: 0 })).toBe(false);
  });
});
