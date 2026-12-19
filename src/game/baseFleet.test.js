// Basis und Missionen im Flottenmodus (0.9.177): Kompanien und Begleitschiffe statt Figuren und Fahrzeuge
import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as B from './base.js';
import * as BK from './barracks.js';
import * as FL from './flagship.js';
import { WORLD } from './data.js';

const T0 = Date.UTC(2026, 11, 19, 12);
const H = 3600e3;

function setup({ regions = 1, companies = 3, escorts = ['frigate', 'bomber', 'fighter', 'destroyer'] } = {}) {
  let s = G.newGame(T0);
  const zones = { ...s.zones };
  for (const r of WORLD[0].regions.slice(0, regions)) for (let i = 1; i <= 20; i++) zones[G.zoneKey(WORLD[0].id, r.id, i)] = { kills: 999, cleared: true };
  s = { ...s, zones, lastTick: T0, credits: 1e15 };
  const f = FL.getFlagship(s);
  s = { ...s, flagship: { ...f, escorts: escorts.map((type, i) => ({ id: `e${i}`, type, level: 1 + i })) } };
  const types = ['assault', 'shield', 'medic'];
  s = { ...s, barracks: { level: 1, companies: Array.from({ length: companies }, (_, i) => ({ id: `k${i}`, type: types[i % 3], origin: null, level: 1 + i, readyAt: 0, loaded: null })) } };
  return s;
}

describe('Basis im Flottenmodus', () => {
  it('Verteidiger sind freie Kompanien; wer auf Mission ist, fehlt', () => {
    let s = setup();
    expect(B.defenders(s).map((c) => c.id).sort()).toEqual(['k0', 'k1', 'k2']);
    expect(B.sceneGuards(s)).toEqual([]);
    s = B.sendMission(s, 'recon', ['k0'], 1);
    expect(B.expList(s)).toHaveLength(1);
    expect(B.defenders(s).map((c) => c.id)).not.toContain('k0');
    expect(B.atBase(s, 'k0')).toBe(false);
  });

  it('Soldaten werden nicht gebraucht und nicht gezählt', () => {
    const s = { ...setup(), roster: [], team: [] };
    expect(B.defenders(s)).toHaveLength(3);
    expect(B.missionBlock(s, 'recon', ['k0'])).toBeNull();
    expect(B.raidClash(s).chance).toBeGreaterThan(0);
  });

  it('ohne Kompanie keine Verteidigung', () => {
    const s = setup({ companies: 0 });
    expect(B.raidClash(s).chance).toBe(0);
    expect(B.raidClash(s).defenders).toBe(0);
  });

  it('mehr Kompanien, höhere Abwehrchance; eine weniger senkt sie', () => {
    const full = setup({ companies: 4 });
    const less = B.sendMission(full, 'recon', ['k3'], 1);
    expect(B.raidClash(full).chance).toBeGreaterThan(B.raidClash(less).chance);
    expect(B.raidClash(full).chance).toBeGreaterThan(0.3);
  });

  it('Wache einteilen funktioniert mit Kompanien', () => {
    let s = setup({ companies: 4 });
    s = B.toggleGuard(s, 'k0');
    expect(B.guardIds(s)).toEqual(['k0']);
    expect(B.defenders(s)[0].id).toBe('k0');
    expect(B.suggestCrew(s, 'supply')).not.toContain('k0');
  });
});

describe('Missionen im Flottenmodus', () => {
  it('jede Mission braucht ihr Begleitschiff, belegt es und gibt es zurück', () => {
    let s = setup({ regions: WORLD[0].regions.length });
    expect(B.missionBlock(setup({ escorts: [] }), 'supply', ['k0'])).toMatch(/fehlt/);
    s = B.sendMission(s, 'supply', ['k0'], 1);
    expect(B.expList(s)[0].ship).toBe('e0');
    expect(B.missionBlock(s, 'supply', ['k1'])).toMatch(/schon unterwegs/);
    s = { ...s, lastTick: T0 + 2 * H };
    s = B.claimExpedition(s, 0);
    expect(B.freeShip(s, 'frigate')?.id).toBe('e0');
    expect(s.credits).toBeGreaterThan(1e15);
  });

  it('Schiffs-Level kürzt die Dauer', () => {
    const s = setup();
    const lvl1 = B.missionHours(s, 'strike', 3);
    const hi = { ...s, flagship: { ...s.flagship, escorts: s.flagship.escorts.map((e) => (e.type === 'destroyer' ? { ...e, level: 10 } : e)) } };
    expect(B.missionHours(hi, 'strike', 3)).toBeLessThan(lvl1);
  });

  it('Vorstoß: Bresche, Luftschlag: Überfallschutz, Drill: Kompanie-Stufe, Bergung: neue Kompanie', () => {
    let s = setup({ regions: WORLD[0].regions.length, companies: 3 });
    s = { ...s, barracks: { ...s.barracks, level: 2 } };
    s = B.sendMission(s, 'assault', ['k0', 'k1'], 4);
    s = B.sendMission(s, 'strike', ['k2'], 3);
    s = { ...s, lastTick: T0 + 5 * H };
    s = B.claimExpedition(s, 0);
    expect(B.getBase(s).breach).toBeGreaterThan(0);
    s = B.claimExpedition(s, 0);
    expect(B.getBase(s).shield).toBeGreaterThan(0);
    s = B.sendMission(s, 'calibrate', ['k0'], 3);
    s = { ...s, lastTick: s.lastTick + 4 * H };
    s = B.claimExpedition(s, 0);
    expect(BK.companies(s).find((c) => c.id === 'k0').level).toBe(2);
    s = B.sendMission(s, 'rescue', ['k1'], 6);
    s = { ...s, lastTick: s.lastTick + 7 * H };
    s = B.claimExpedition(s, 0, s.lastTick, () => 0.1);
    expect(BK.companies(s)).toHaveLength(4);
  });

  it('Bergung scheitert an voller Kaserne', () => {
    const s0 = setup({ regions: WORLD[0].regions.length, companies: 3 });
    const s = { ...s0, barracks: { ...s0.barracks, level: 2 } };
    expect(B.missionBlock(s, 'rescue', ['k0'])).toBeNull();
    const full = { ...s, barracks: { ...s.barracks, level: 2, companies: [...s.barracks.companies, ...[3, 4].map((i) => ({ id: `k${i}`, type: 'assault', origin: null, level: 1, readyAt: 0, loaded: null }))] } };
    expect(B.missionBlock(full, 'rescue', ['k0'])).toBe('Kaserne voll');
  });

  it('Kompanie auf Mission lässt sich nicht in einen Träger laden', () => {
    const s = B.sendMission(setup(), 'recon', ['k0'], 1);
    expect(BK.loadLock(s, 'k0', 'x', 5)).toBe('Auf Mission');
  });

  it('Überfall im Flottenmodus läuft ohne Soldaten durch', () => {
    const s = { ...setup({ regions: 1 }), roster: [], team: [] };
    const r = B.resolveRaid(s, () => 0.5);
    expect(r.result.defenders).toBe(3);
    expect(r.state.base.log).toHaveLength(1);
  });
});
