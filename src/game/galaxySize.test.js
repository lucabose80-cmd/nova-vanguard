import { describe, it, expect, afterEach } from 'vitest';
import * as G from './engine.js';
import * as S from './season.js';
import * as GS from './galaxySize.js';
import { SECTOR, SYSTEMS, JUMPS, LANES, ALL_SYSTEMS } from './warData.js';
import { lanes, applyWorld, setGalaxyPlan, collapsePreview, worldShape } from './world.js';
import { START_WORLDS, rollStart } from './startWorld.js';
import { SYSTEM_MAPS } from '../components/map/mapLayout.js';

const NOW = Date.UTC(2026, 11, 10);
afterEach(() => { GS.setPlayerCountSource(GS.DEFAULT_PLAYERS); GS.setOccupiedSystemsSource([]); setGalaxyPlan(null); applyWorld([]); });

const sync = (g) => S.syncWorld(g);
const gameWith = (n) => { GS.setPlayerCountSource(n); return sync(G.newGame(NOW)); };
const edgeSystems = () => Object.keys(SYSTEMS).filter((k) => GS.EDGE_ORDER.includes(k)).sort();

/** Alle Planeten der Karte von p1 aus über Flugrouten und Sprungpunkte erreichbar? */
function connected() {
  const ids = new Set(SECTOR.planets.map((p) => p.id));
  const adj = {};
  const link = (a, b) => { (adj[a] ??= []).push(b); (adj[b] ??= []).push(a); };
  for (const [a, b] of lanes()) link(a, b);
  for (const j of Object.values(JUMPS)) link(j.from, j.to);
  const seen = new Set(['p1']);
  const q = ['p1'];
  while (q.length) for (const n of adj[q.pop()] ?? []) if (!seen.has(n)) { seen.add(n); q.push(n); }
  return [...ids].filter((id) => !seen.has(id));
}

describe('Galaxiegröße nach Spielerzahl', () => {
  it('Standard ohne Quelle: 8 Spieler, anderthalb Randsysteme je Spieler (alle 12)', () => {
    const g = sync(G.newGame(NOW));
    expect(g.account.galaxy.hist[0][1]).toEqual(GS.EDGE_ORDER.slice(0, 12));
    expect(edgeSystems()).toEqual([...GS.EDGE_ORDER].sort());
    expect(SYSTEM_MAPS.length).toBe(4 + 5 + 12);
  });
  it('edgeCountFor: 1,5 je Spieler, mindestens 3, höchstens 12', () => {
    expect([1, 2, 3, 5, 6, 8, 12, 40].map(GS.edgeCountFor)).toEqual([3, 3, 5, 8, 9, 12, 12, 12]);
  });
  it('ungültige Quelle fällt auf den Standard zurück', () => {
    GS.setPlayerCountSource(() => NaN);
    expect(GS.getPlayerCount()).toBe(GS.DEFAULT_PLAYERS);
    GS.setPlayerCountSource(() => 0);
    expect(GS.getPlayerCount()).toBe(GS.DEFAULT_PLAYERS);
  });
  it('kleine Galaxie: nur passende Randsysteme, alles bleibt erreichbar, keine toten Routen', () => {
    gameWith(2);
    expect(edgeSystems().length).toBe(3);
    expect(SYSTEM_MAPS.length).toBe(4 + 5 + 3);
    expect(connected()).toEqual([]);
    const ids = new Set(SECTOR.planets.map((p) => p.id).concat('p1'));
    for (const [a, b] of lanes()) { expect(ids.has(a) && ids.has(b)).toBe(true); }
    for (const j of Object.values(JUMPS)) { expect(ids.has(j.from) && ids.has(j.to)).toBe(true); }
    expect(SECTOR.planets.every((p) => SYSTEMS[p.system])).toBe(true);
  });
  it('volle Galaxie mit 12 Spielern: alle Reservesysteme erreichbar, Startwelten auf Abstand', () => {
    gameWith(12);
    expect(edgeSystems().length).toBe(12);
    expect(connected()).toEqual([]);
    const pts = [...START_WORLDS.map((w) => w.pos), ...SYSTEM_MAPS.filter((s) => s.id !== 's1').map((s) => s.pos)];
    for (const w of START_WORLDS) for (const s of SYSTEM_MAPS.filter((x) => x.id !== 's1')) expect(Math.hypot(w.pos.x - s.pos.x, w.pos.y - s.pos.y)).toBeGreaterThan(0.1);
    expect(pts.length).toBeGreaterThan(20);
  });
  it('rollStart: nur freigegebene Startwelten', () => {
    const ids = (n) => new Set(Array.from({ length: 300 }, (_, i) => rollStart(i / 300, n)));
    expect(ids(3).size).toBe(8);
    expect(ids(12).size).toBe(12);
  });
});

describe('nextGalaxy: Wachsen immer, Schrumpfen nur im Sternbruch', () => {
  const base = { hist: [[1, GS.ORIGINAL_EDGE]] };
  it('wächst am Saisonwechsel um die neuen Randsysteme (in fester Reihenfolge)', () => {
    const r = GS.nextGalaxy(base, { peak: 7, collapse: false, newId: 5 });
    expect(r.grown).toEqual(['s18', 's19', 's20']);
    expect(GS.activeEdgeAt(r.galaxy)).toHaveLength(11);
    expect(GS.activeEdgeAt(r.galaxy, 4)).toEqual(GS.ORIGINAL_EDGE);
  });
  it('schrumpft ohne Sternbruch nicht', () => {
    const r = GS.nextGalaxy(base, { peak: 2, collapse: false, newId: 5 });
    expect(r.vanished).toEqual([]);
    expect(GS.activeEdgeAt(r.galaxy)).toEqual(GS.ORIGINAL_EDGE);
  });
  it('5 auf 3 Randsysteme: Sternbruch räumt die jüngsten Randsysteme ab, nie unter 3', () => {
    const five = GS.nextGalaxy({ hist: [[1, GS.EDGE_ORDER.slice(0, 5)]] }, { peak: 2, collapse: true, newId: 7 });
    expect(five.vanished).toEqual(['s17', 's14']);
    expect(GS.activeEdgeAt(five.galaxy)).toEqual(['s13', 's16', 's10']);
    expect(GS.nextGalaxy(base, { peak: 1, collapse: true, newId: 7 }).galaxy.hist.at(-1)[1]).toHaveLength(3);
  });
  it('Systeme mit Stationen aktiver Spieler bleiben stehen', () => {
    GS.setOccupiedSystemsSource(['s17']);
    const r = GS.nextGalaxy({ hist: [[1, GS.EDGE_ORDER.slice(0, 5)]] }, { peak: 2, collapse: true, newId: 7 });
    expect(GS.activeEdgeAt(r.galaxy)).toContain('s17');
    expect(r.vanished).not.toContain('s17');
  });
  it('unverändert: gleiche Galaxie, kein neuer Eintrag', () => {
    const r = GS.nextGalaxy(base, { peak: 5, collapse: true, newId: 5 });
    expect(r.galaxy).toBe(base);
  });
});

describe('Saisonwechsel mit Galaxiegröße', () => {
  const season = (g, kind) => S.devPurgeNow({ ...g, season: { ...g.season, devKind: kind } }, NOW);
  it('Spitze der Saison zählt: kurzer Einbruch schrumpft nicht', () => {
    let g = gameWith(3);
    GS.setPlayerCountSource(3);
    g = sync(g);
    GS.setPlayerCountSource(1);
    const s = season(g, 'collapse');
    expect(s.account.galaxy.hist).toHaveLength(1);
    expect(edgeSystems().length).toBe(5);
  });
  it('dauerhaft weniger Spieler: Sternbruch verkleinert die Karte, Bericht nennt die Systeme', () => {
    let g = gameWith(3);
    GS.setPlayerCountSource(2);
    g = { ...g, season: { ...g.season, peakPlayers: 2 } };
    const s = season(g, 'collapse');
    expect(s.season.report.galaxyVanished).toHaveLength(2);
    expect(edgeSystems()).toHaveLength(3);
    expect(connected()).toEqual([]);
    expect(SECTOR.planets.every((p) => s.war.sector[p.id])).toBe(true);
    expect(Object.keys(s.war.sector).every((id) => SECTOR.planets.some((p) => p.id === id))).toBe(true);
    // Laden danach ist stabil
    expect(S.syncWorld(s).war.sector).toEqual(s.war.sector);
  });
  it('anderer Saisontyp: bei weniger Spielern bleibt die Karte, bei mehr wächst sie', () => {
    let g = gameWith(3);
    GS.setPlayerCountSource(2);
    g = { ...g, season: { ...g.season, peakPlayers: 2 } };
    expect(season(g, 'swarm').account.galaxy.hist).toHaveLength(1);
    const five = gameWith(3);
    GS.setPlayerCountSource(5);
    const grown = season(five, 'swarm');
    expect(grown.season.report.galaxyGrown).toHaveLength(3);
    expect(edgeSystems()).toHaveLength(8);
    expect(Object.keys(grown.war.sector).length).toBe(SECTOR.planets.length);
  });
  it('Sternbruch-Verlauf bleibt nach Größenwechsel stabil: Vorschau gleich dem späteren Ereignis', () => {
    setGalaxyPlan({ hist: [[1, GS.EDGE_ORDER.slice(0, 8)], [4, GS.EDGE_ORDER.slice(0, 4)]] });
    const ev = worldShape([2, 8]).events;
    expect(collapsePreview(8, [2])).toEqual(ev[1]);
    expect(collapsePreview(2, [])).toEqual(ev[0]);
  });
  it('alter Spielstand ohne Galaxieplan wird ergänzt, Station im verschwundenen System kehrt heim', () => {
    GS.setPlayerCountSource(3);
    let g = G.newGame(NOW);
    g = { ...g, account: { ...g.account, galaxy: { hist: [[1, GS.EDGE_ORDER.slice(0, 3)]] } }, fleet: { ship: true, plans: {}, cruisers: [], station: { system: 's17', level: 1, moving: null } } };
    const s = S.syncWorld(g);
    expect(s.fleet.station.system).toBe('s1');
    expect(Object.keys(SYSTEMS)).not.toContain('s17');
    expect(ALL_SYSTEMS.s17).toBeTruthy();
    expect(LANES.every(([a, b]) => a && b)).toBe(true);
  });
});
