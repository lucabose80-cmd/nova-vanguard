// Kurzer Bot-Playtest als Test: keine Abstürze und keine kaputten Zustände (NaN, negative Credits,
// Geister im Team, Speichern/Laden). Balancing-Hänger zählen hier nicht, die zeigt `npm run playtest`.
import { describe, it, expect } from 'vitest';
import { BOTS } from './bots.js';
import { runOne } from './sim.js';

const BROKEN = (f) => f.severity === 'hart' && !f.code.startsWith('stall');

describe('Bot-Playtest (kurz)', () => {
  for (const id of Object.keys(BOTS).filter((k) => !BOTS[k].warmup)) {
    it(`${id}: 2 Spielstunden ohne Absturz und ohne kaputten Zustand`, () => {
      const run = runOne(BOTS[id], 1, { hours: 2, dt: 0.5 });
      expect(run.crashed).toBeNull();
      expect(run.findings.filter(BROKEN).map((f) => f.msg)).toEqual([]);
    }, 60_000);
  }
});
