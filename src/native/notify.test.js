import { describe, it, expect } from 'vitest';
import { notifyPlan } from './notify.js';
import { newGame } from '../game/engine.js';

const now = 1e12;
const state = (extra = {}) => {
  const g = newGame(now);
  return { ...g, expeditions: [{ charId: g.roster[0].id, hours: 2, start: now - 3600e3, type: 'recon' }], ...extra };
};

describe('notifyPlan', () => {
  it('meldet laufende Missionen zum Endzeitpunkt, fertige nicht', () => {
    const plan = notifyPlan(state(), now);
    expect(plan).toHaveLength(1);
    expect(plan[0].at).toBe(now + 3600e3);
    const done = notifyPlan(state({ expeditions: [{ charId: newGame(now).roster[0].id, hours: 1, start: now - 7200e3, type: 'recon' }] }), now);
    expect(done).toHaveLength(0);
  });
});
