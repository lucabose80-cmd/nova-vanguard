import { describe, it, expect } from 'vitest';
import { originEdge, ORIGIN_RING } from './matchup.js';

describe('Fraktionsring', () => {
  it('jede Fraktion schlägt genau eine und verliert gegen genau eine', () => {
    for (const a of ORIGIN_RING) {
      const edges = ORIGIN_RING.map((b) => originEdge(a, b));
      expect(edges.filter((e) => e > 0)).toHaveLength(1);
      expect(edges.filter((e) => e < 0)).toHaveLength(1);
    }
  });
  it('ist antisymmetrisch', () => {
    for (const a of ORIGIN_RING) for (const b of ORIGIN_RING) expect(originEdge(a, b)).toBeCloseTo(-originEdge(b, a));
  });
});
