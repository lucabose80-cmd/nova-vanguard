import { describe, it, expect } from 'vitest';
import { layoutFleets, makeFleet, ESCORTS_BY_TYPE, MIN_W, ZONE_H, MAX_FLEETS } from './spaceLayout.js';
import { CRUISER_TYPE_IDS } from '../../game/shipData.js';

const inside = (s, W) => s.x - s.w / 2 >= 0 && s.x + s.w / 2 <= W && s.y > 0 && s.y < ZONE_H;
describe('Raumkampf-Aufstellung', () => {
  it('jeder Kreuzertyp hat eigenes Bild und passende Begleiter', () => {
    const imgs = new Set();
    for (const t of CRUISER_TYPE_IDS) {
      expect(ESCORTS_BY_TYPE[t]?.length).toBeGreaterThan(0);
      const l = layoutFleets(MIN_W, [{ type: t }]);
      imgs.add(l[0].img);
      expect(l.filter((s) => s.role === 'esc').map((s) => s.cls)).toEqual(ESCORTS_BY_TYPE[t]);
      for (const s of l) expect(inside(s, MIN_W)).toBe(true);
    }
    expect(imgs.size).toBe(CRUISER_TYPE_IDS.length);
  });
  it('bis zu sechs Verbände liegen im Bild, jeder mit eigenem Hauptschiff', () => {
    for (let n = 1; n <= MAX_FLEETS; n++) {
      const l = layoutFleets(MIN_W, makeFleet(n));
      expect(l.filter((s) => s.role === 'flag').length).toBe(n);
      for (const s of l) expect(inside(s, MIN_W)).toBe(true);
    }
  });
  it('mehr als zwei Kreuzer sind möglich', () => {
    expect(layoutFleets(MIN_W, makeFleet(4)).filter((s) => s.role === 'flag').length).toBe(4);
  });
  it('kurze Variante: nur das Hauptschiff', () => {
    const l = layoutFleets(MIN_W, makeFleet(3), { short: true });
    expect(l.length).toBe(1);
    expect(inside(l[0], MIN_W)).toBe(true);
  });
});

import { fleetFromGame } from './fleetView.js';
describe('Verbände aus dem Spielstand', () => {
  it('ohne Kreuzer: ein Linienkreuzer', () => {
    expect(fleetFromGame({ fleet: {} })).toEqual([{ type: 'line' }]);
  });
  it('echte Kreuzer mit Typ und Begleitschiffen', () => {
    const f = fleetFromGame({ fleet: { cruisers: [{ id: 'k1', type: 'carrier', escorts: [{ cls: 'fighter' }, { cls: 'bomber' }] }, { id: 'k2' }] } });
    expect(f).toEqual([{ type: 'carrier', escorts: ['fighter', 'bomber'] }, { type: 'line', escorts: ['fighter', 'frigate'] }]);
    expect(layoutFleets(MIN_W, f).filter((s) => s.role === 'esc').map((s) => s.cls)).toEqual(['fighter', 'bomber', 'fighter', 'frigate']);
  });
});
