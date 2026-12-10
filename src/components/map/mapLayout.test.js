import { describe, expect, it } from 'vitest';
import { WORLD } from '../../game/data.js';
import { liberation, planetHexes, starLayout, zoneLayout } from './mapLayout.js';

describe('Kartenlayout', () => {
  it('legt 20 Zonen innerhalb der Karte an, Boss am Ende', () => {
    for (const wide of [false, true]) {
      const [w, h] = wide ? [640, 360] : [360, 460];
      const nodes = zoneLayout('p1-r1', w, h, wide);
      expect(nodes).toHaveLength(20);
      for (const n of nodes) {
        expect(n.x).toBeGreaterThan(0);
        expect(n.x).toBeLessThan(w);
        expect(n.y).toBeGreaterThan(0);
        expect(n.y).toBeLessThan(h);
      }
      // Zonen überlappen sich nicht
      for (let i = 0; i < nodes.length; i++)
        for (let j = i + 1; j < nodes.length; j++)
          expect(Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y)).toBeGreaterThan(24);
      expect(nodes[19].u).toBeGreaterThan(nodes[0].u);
    }
  });

  it('ist deterministisch', () => {
    expect(zoneLayout('p1-r2', 360, 460, false)).toEqual(zoneLayout('p1-r2', 360, 460, false));
  });

  it('teilt jeden Planeten in alle seine Gebiete', () => {
    for (const p of WORLD) {
      const geo = planetHexes(p.id, p.regions.map((r) => r.id));
      for (const r of geo.regions) expect(r.cells).toBeGreaterThan(10);
      expect(geo.borders.length).toBeGreaterThan(0);
    }
  });

  it('platziert Planeten im Bild', () => {
    const pos = starLayout(WORLD.map((p) => p.id), 360, 380);
    pos.forEach((p) => {
      expect(p.x).toBeGreaterThan(30);
      expect(p.x).toBeLessThan(330);
    });
  });

  it('berechnet die Befreiung', () => {
    expect(liberation(() => ({ kills: 0, cleared: false }), 15)).toBe(0);
    expect(liberation(() => ({ cleared: true }), 15)).toBe(1);
    expect(liberation((i) => (i <= 10 ? { cleared: true } : { kills: 0 }), 15)).toBe(0.5);
  });
});

describe('Galaxien', () => {
  it('jeder Planet aus WORLD liegt auf einer Umlaufbahn', async () => {
    const { GALAXIES } = await import('./mapLayout.js');
    const placed = GALAXIES.flatMap((g) => (g.systems ?? []).flatMap((s) => s.orbits)).map((o) => o.planet).filter(Boolean);
    for (const p of WORLD) expect(placed).toContain(p.id);
  });

  it('jeder umkämpfte Planet liegt in seinem System auf einer Umlaufbahn', async () => {
    const { SYSTEM_MAPS } = await import('./mapLayout.js');
    const { SECTOR } = await import('../../game/warData.js');
    const { DORMANT } = await import('../../game/planetData.js');
    // Monde kreisen um ihren Mutterplaneten, der auf einer Umlaufbahn liegt
    for (const p of SECTOR.planets) {
      const body = p.moonOf ?? p.id;
      const sys = SYSTEM_MAPS.find((s) => s.orbits.some((o) => o.war === body));
      expect(sys?.id).toBe(p.system);
    }
    // Staubwolken für neue Welten (Sternbruch) haben schon ihren Platz
    for (const d of DORMANT) expect(SYSTEM_MAPS.find((s) => s.orbits.some((o) => o.war === d.id))?.id).toBe(d.system);
  });
});

describe('Globus', () => {
  it('verteilt Felder auf alle Gebiete, deterministisch', async () => {
    const { globeCells, globeProject } = await import('./mapLayout.js');
    for (const p of WORLD) {
      const ids = p.regions.map((r) => r.id);
      const g = globeCells(p.id, ids);
      for (const id of ids) expect(g.cells.some((c) => c.region === id)).toBe(true);
      expect(g.regions).toHaveLength(ids.length);
      expect(globeCells(p.id, ids).cells.map((c) => c.region)).toEqual(g.cells.map((c) => c.region));
    }
    const front = globeProject(0, 0, 0, 0, 100, 0, 0);
    expect(front.z).toBeCloseTo(1);
    expect(globeProject(0, 180, 0, 0, 100, 0, 0).z).toBeLessThan(0);
  });
});
