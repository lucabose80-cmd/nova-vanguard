import { describe, it, expect } from 'vitest';
import { layoutFleets, MIN_W, ZONE_H } from './spaceLayout.js';

const inside = (s, W) => s.x - s.w / 2 >= 0 && s.x + s.w / 2 <= W && s.y > 0 && s.y < ZONE_H;
describe('Raumkampf-Aufstellung', () => {
  it('ein Verband: Hauptschiff + zwei Begleiter, alles im Bild ab Mindestbreite', () => {
    const l = layoutFleets(MIN_W);
    expect(l.map((s) => s.img)).toEqual(['kreuzer', 'eskorte', 'eskorte']);
    for (const s of l) expect(inside(s, MIN_W)).toBe(true);
  });
  it('mehrere Verbände haben je eigene Begleiter und liegen im Bild', () => {
    for (const n of [2, 3]) {
      const l = layoutFleets(MIN_W, { fleets: n });
      expect(l.filter((s) => s.img === 'kreuzer').length).toBe(n);
      expect(l.filter((s) => s.img === 'eskorte').length).toBe(2 * n);
      for (const s of l) expect(inside(s, MIN_W)).toBe(true);
    }
  });
  it('kurze Variante: nur das Hauptschiff', () => {
    const l = layoutFleets(MIN_W, { short: true });
    expect(l.length).toBe(1);
    expect(inside(l[0], MIN_W)).toBe(true);
  });
});
