import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { layoutFleets, makeFleet, ESCORTS_BY_TYPE, MIN_W, ZONE_H, MAX_FLEETS, foeImg, FOE_IMAGES, cruiserImg, escortImg, gunsOf } from './spaceLayout.js';
import { WORLD } from '../../game/data.js';
import { CRUISER_TYPE_IDS, FLEET_LOOKS, ALL_LOOKS } from '../../game/shipData.js';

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
    expect(fleetFromGame({ fleet: {} })).toEqual([{ type: 'line', look: 'terran' }]);
  });
  it('echte Kreuzer mit Typ und Begleitschiffen', () => {
    const f = fleetFromGame({ fleet: { cruisers: [{ id: 'k1', type: 'carrier', escorts: [{ cls: 'fighter' }, { cls: 'bomber' }] }, { id: 'k2' }] } });
    expect(f).toEqual([{ look: 'terran', type: 'carrier', escorts: ['fighter', 'bomber'] }, { look: 'terran', type: 'line', escorts: ['fighter', 'frigate'] }]);
    expect(layoutFleets(MIN_W, f).filter((s) => s.role === 'esc').map((s) => s.cls)).toEqual(['fighter', 'bomber', 'fighter', 'frigate']);
  });
  it('jeder Gegner im Spiel bekommt ein Schiff seiner Familie, Bosse das Bossschiff', () => {
    const art = (k) => fs.existsSync(`public/art/h2/raumschiff-${k}.webp`);
    for (const k of FOE_IMAGES) expect(art(k)).toBe(true);
    for (const p of WORLD) for (const r of p.regions) {
      for (const sec of r.sections) expect(FOE_IMAGES).toContain(foeImg(sec.enemy));
      expect(foeImg(r.boss.sprite, true)).toMatch(/-boss$/);
    }
    expect(foeImg('scrapbot')).toBe('gegner-rust-small');
    expect(foeImg('heavyMech')).toBe('gegner-factory-large');
    expect(foeImg('unbekannt')).toBe('gegner-rust-small');
    // Familien je Gebiet unterscheiden sich
    expect(new Set(WORLD[0].regions.map((r) => foeImg(r.sections[0].enemy))).size).toBe(5);
  });
  it('Fraktions-Look wählt Bildschlüssel mit Vorsilbe, Legion ohne', () => {
    expect(cruiserImg('battle', 'terran')).toBe('kreuzer-battle');
    expect(cruiserImg('line', 'xeno')).toBe('xeno-kreuzer');
    expect(cruiserImg('siege', 'order')).toBe('order-kreuzer-siege');
    expect(escortImg('fighter', 'helix')).toBe('helix-schiff-fighter');
    expect(escortImg('fighter')).toBe('schiff-fighter');
    expect(gunsOf('xeno-kreuzer-battle')).toEqual(gunsOf('kreuzer-battle'));
    const l = layoutFleets(MIN_W, [{ type: 'carrier', look: 'pirate' }]);
    expect(l.every((s) => s.img.startsWith('pirate-'))).toBe(true);
    expect(FLEET_LOOKS).toContain('terran');
    expect(ALL_LOOKS).toContain('helix');
  });
});
