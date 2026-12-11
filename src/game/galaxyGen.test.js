import { describe, it, expect } from 'vitest';
import { SECTOR, SYSTEMS, JUMPS, LANES } from './warData.js';
import { lanes } from './world.js';
import { START_WORLDS } from './startWorld.js';
import { SYSTEM_MAPS } from '../components/map/mapLayout.js';

describe('Galaxie-Erweiterung', () => {
  it('hat deutlich mehr Systeme und Planeten, Namen sind eindeutig', () => {
    expect(Object.keys(SYSTEMS).length).toBeGreaterThanOrEqual(15);
    expect(SECTOR.planets.length).toBeGreaterThan(50);
    const names = SECTOR.planets.map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    const sys = Object.values(SYSTEMS).map((s) => s.name);
    expect(new Set(sys).size).toBe(sys.length);
    for (const w of START_WORLDS) expect(names).not.toContain(w.planet);
  });
  it('alle Systeme sind über Sprungpunkte vom Heimatsystem erreichbar', () => {
    const sysOf = (pid) => (pid === 'p1' ? 's1' : SECTOR.planets.find((p) => p.id === pid).system);
    const seen = new Set(['s1']);
    for (let n = 0; n < 40; n++) for (const j of Object.values(JUMPS)) {
      const a = sysOf(j.from), b = sysOf(j.to);
      if (seen.has(a)) seen.add(b);
      if (seen.has(b)) seen.add(a);
    }
    expect([...seen].sort()).toEqual(Object.keys(SYSTEMS).sort());
  });
  it('jedes System hat Karte, jeder Planet Flugrouten, Zwischenstufen kommen vor', () => {
    for (const id of Object.keys(SYSTEMS)) expect(SYSTEM_MAPS.find((s) => s.id === id)).toBeTruthy();
    const L = lanes();
    for (const p of SECTOR.planets.filter((x) => x.system !== 's1')) expect(L.some(([a, b]) => a === p.id || b === p.id) || Object.values(JUMPS).some((j) => j.from === p.id || j.to === p.id)).toBe(true);
    const tiers = new Set(SECTOR.planets.map((p) => p.tier));
    for (const t of [1.5, 2.5, 3.5, 4.5]) expect(tiers.has(t)).toBe(true);
    expect(LANES.length).toBeGreaterThan(8);
  });
  it('Systeme halten Abstand zu allen Startwelten (Karte bleibt lesbar)', () => {
    for (const s of SYSTEM_MAPS.slice(1)) for (const w of START_WORLDS) expect(Math.hypot(s.pos.x - w.pos.x, s.pos.y - w.pos.y)).toBeGreaterThan(0.1);
  });
});
