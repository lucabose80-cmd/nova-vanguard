import { describe, it, expect } from 'vitest';
import { shipGrid, SPACE_LOOKS } from './spaceScene.js';

describe('Schiffsdesigns', () => {
  it('jede Fraktion hat je Klasse ein eigenes Raster, höhere Stufen bauen Anbauten dran', () => {
    for (const cls of ['fighter', 'bomber', 'frigate', 'destroyer', 'capital']) {
      const seen = new Set(SPACE_LOOKS.filter((l) => ['player', 'rust', 'swarm', 'iron', 'purge'].includes(l)).map((l) => shipGrid(cls, l, 1, 0).join('/')));
      expect(seen.size).toBe(5);
      const low = shipGrid(cls, 'player', 1, 0).join('').replace(/\./g, '').length;
      const high = shipGrid(cls, 'player', 6, 0).join('').replace(/\./g, '').length;
      expect(high).toBeGreaterThan(low);
    }
  });
  it('Rivalen übernehmen die Bauweise ihrer Fraktion', () => {
    expect(shipGrid('capital', 'lance', 3, 1)).toEqual(shipGrid('capital', 'iron', 3, 1));
  });
});

describe('Kreuzertypen sehen verschieden aus', () => {
  it('jeder Typ hat eine eigene Silhouette', async () => {
    const { shipGrid } = await import('./spaceScene.js');
    const g = (t) => shipGrid('capital', 'player', 3, 0, t).join('|');
    const all = ['line', 'carrier', 'battle', 'siege', 'guard'].map(g);
    expect(new Set(all).size).toBe(5);
    expect(g(null)).toBe(g('line'));
  });
});
