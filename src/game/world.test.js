import { describe, it, expect, afterEach } from 'vitest';
import * as G from './engine.js';
import * as W from './war.js';
import * as S from './season.js';
import * as D from './dev.js';
import { WORLD } from './data.js';
import { PLAYER, SECTOR, JUMPS } from './warData.js';
import { PLANET_TYPES, MOONS as ALL_MOONS, DORMANT, ORBIT } from './planetData.js';
import { SECTOR as SEC } from './warData.js';
// Monde der aktuellen Karte (Randsysteme kommen und gehen mit der Spielerzahl)
const MOONS = ALL_MOONS.filter((m) => SEC.planets.some((p) => p.id === m.id));
import { applyWorld, worldShape, typeOf, typeFx, lanes, orbitOwner, normalizeSector, collapsePreview, isMoon, collapseChain, quakeMult } from './world.js';
import { PURGE_KINDS, KIND_ROTATION } from './purgeKinds.js';

const NOW = Date.UTC(2026, 11, 10);

function veteranGame(level = 200) {
  let s = G.newGame();
  const zones = {};
  for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
  const roster = [0, 1, 2, 3, 4, 5].map((i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'soldier', 'guardian'][i], 'rare'), level }));
  return { ...s, zones, roster, team: roster.slice(0, 4).map((c) => c.id), fleet: { ship: true } };
}
function joinOpen(level) {
  const s = W.joinWar(veteranGame(level));
  return { ...s, war: { ...s.war, jumps: Object.fromEntries(Object.keys(JUMPS).map((j) => [j, 'gate'])) } };
}
const setOwner = (s, pid, owners) => ({ ...s, war: { ...s.war, sector: { ...s.war.sector, [pid]: { ...s.war.sector[pid], owners } } } });

afterEach(() => applyWorld([]));

describe('Planetentypen', () => {
  it('jeder Planet hat einen bekannten Typ, Myrr ist ein Gasriese mit Ringen', () => {
    for (const p of SECTOR.planets) expect(PLANET_TYPES[p.type]).toBeTruthy();
    expect(typeOf('w4')).toBe('gas');
    expect(PLANET_TYPES.gas.look.rings).toBeTruthy();
  });

  it('Gasriese: längere Operation, mehr Beute als eine Felswelt gleicher Stufe', () => {
    const s = joinOpen();
    // Myrr (gas) und Thal-9 (jungle) sind beide Stufe 2: Zeit und Beute über den Typfaktor vergleichen
    // Reisezeit (Systemsprung) herausrechnen, sie hängt nicht vom Typ ab
    const ratioTime = (W.opDuration(s, 'w4') - W.opTravel(s, 'w4')) / (W.opDuration(s, 'w3') - W.opTravel(s, 'w3'));
    expect(ratioTime).toBeCloseTo(typeFx('w4').time / typeFx('w3').time, 5);
    expect(W.captureLoot('w4', s)).toBeGreaterThan(W.captureLoot('w3', s));
  });

  it('Typ wirkt auf die Abwehr (Eiswelt zäher als Wüstenwelt)', () => {
    expect(typeFx('h2').def).toBeGreaterThan(typeFx('w1').def);
  });
});

describe('Monde', () => {
  it('stehen im Sektor mit einem Gebiet und starten in KI-Hand', () => {
    const war = W.newWar();
    for (const m of MOONS) {
      expect(W.planetDef(m.id).regions.length).toBe(1);
      expect(war.sector[m.id].owners).toEqual([m.owner]);
    }
  });

  it('sind vom Nachbarn des Mutterplaneten aus erreichbar (vorher einnehmen)', () => {
    let s = joinOpen();
    // Korr (w2) ist Nachbar von Vesta Prime (w1). Mit Fuß auf w1 ist der Korr-Mond erreichbar.
    s = setOwner(s, 'w1', [PLAYER, 'rust', 'rust']);
    expect(W.reachable(s, 'w2m')).toBe(true);
    expect(lanes().some(([a, b]) => (a === 'w1' && b === 'w2m') || (a === 'w2m' && b === 'w1'))).toBe(true);
  });

  it('Orbitalhoheit: Mond halten senkt die Abwehr des Mutterplaneten', () => {
    let s = joinOpen();
    s = setOwner(s, 'w1', [PLAYER, 'rust', 'rust']);
    const before = W.defensePower(s, 'w2', 0);
    const chBefore = W.attackChance(s, 'w2', 0);
    s = setOwner(s, 'w2m', [PLAYER]);
    expect(orbitOwner(s.war, 'w2')).toBe(PLAYER);
    expect(W.defensePower(s, 'w2', 0)).toBeCloseTo(before * ORBIT.attack, 5);
    expect(W.attackChance(s, 'w2', 0)).toBeGreaterThanOrEqual(chBefore);
  });

  it('zählen nicht zur Überdehnung', () => {
    let s = joinOpen();
    const base = W.overextension(s);
    for (const m of MOONS) s = setOwner(s, m.id, [PLAYER]);
    expect(W.overextension(s)).toBe(base);
    expect(W.heldPlanets(s).filter(isMoon).length).toBe(MOONS.length);
  });

  it('alte Spielstände ohne Monde werden ergänzt', () => {
    const war = W.newWar();
    const { w2m: _, ...rest } = war.sector;
    const fixed = normalizeSector({ ...war, sector: rest });
    expect(fixed.sector.w2m.owners).toEqual(['rust']);
    // advanceWar stürzt nicht ab
    const s = { ...joinOpen(), war: { ...joinOpen().war, sector: rest } };
    expect(() => W.advanceWar(s, 60, () => 0.5)).not.toThrow();
  });
});

describe('Sternbruch (Purge-Art collapse)', () => {
  it('ist eine Purge-Art mit Story und kommt in der Rotation vor', () => {
    expect(PURGE_KINDS.collapse.story.omens).toContain('{doomed}');
    expect(KIND_ROTATION).toContain('collapse');
  });

  it('zerbricht einen Planeten, lässt einen neuen aus der Staubwolke entstehen, deterministisch', () => {
    const a = worldShape([6]);
    const b = worldShape([6]);
    expect(a.events).toEqual(b.events);
    const ev = a.events[0];
    expect(ev.born.id).toBe(DORMANT[0].id);
    expect(['debris', 'core']).toContain(ev.shattered.kind);
    const broken = a.planets.find((p) => p.id === ev.shattered.id);
    expect(broken.type).toBe(ev.shattered.kind);
    expect(broken.regions.length).toBe(2);
    // Nie im Heimatsystem, nie ein Mond
    expect(broken.system).not.toBe('s1');
    expect(broken.moonOf).toBeFalsy();
  });

  it('beim nächsten Sternbruch verdichten sich die Trümmer zu einer jungen Welt', () => {
    const first = worldShape([6]).events[0].shattered.id;
    const two = worldShape([6, 12]);
    const p = two.planets.find((x) => x.id === first);
    expect(p.born).toBe(12);
    expect(p.regions.length).toBe(3);
    expect(typeFx(first).bonus).toBeGreaterThan(0); // Funktion bleibt nutzbar
    expect(two.events[1].condensed.id).toBe(first);
  });

  it('applyWorld baut SECTOR um und zurück; normalizeSector passt den Krieg an', () => {
    const n = SECTOR.planets.length;
    applyWorld([6]);
    expect(SECTOR.planets.length).toBe(n + 1);
    expect(W.planetDef('n1')).toBeTruthy();
    const war = normalizeSector(W.newWar());
    for (const p of SECTOR.planets) expect(war.sector[p.id].owners.length).toBe(p.regions.length);
    applyWorld([]);
    expect(SECTOR.planets.length).toBe(n);
    expect(W.planetDef('n1')).toBeFalsy();
  });

  it('Vorschau stimmt mit dem späteren Ergebnis überein', () => {
    expect(collapsePreview(6, [])).toEqual(worldShape([6]).events[0]);
  });

  it('Purge einer Sternbruch-Saison verändert die Karte der neuen Saison', () => {
    let g = G.newGame(NOW);
    g = D.jumpTo(g, 'p1', 'r3', 5);
    g = { ...g, season: { ...g.season, devKind: 'collapse' } };
    const s = S.purgeTransition(g, { now: NOW });
    expect(s.account.seasons[0].kind).toBe('collapse');
    expect(s.season.report.collapse.shattered).toBeTruthy();
    const ev = s.season.report.collapse;
    expect(W.planetDef(ev.shattered.id).type).toBe(ev.shattered.kind);
    expect(s.war.sector[ev.born.id]).toBeTruthy();
    // Laden danach (checkSeason) hält die Karte stabil
    const again = S.syncWorld(s);
    expect(W.planetDef(ev.born.id)).toBeTruthy();
    expect(again.war.sector[ev.shattered.id].owners.length).toBe(W.planetDef(ev.shattered.id).regions.length);
  });
});

describe('Systeme gegen den Purge, Kettenreaktion', () => {
  /** Ganzes System halten: alle Planeten (ohne Monde) mit HQ und allen Gebieten. */
  function holdSystem(s, sys) {
    const sector = { ...s.war.sector };
    for (const p of SECTOR.planets.filter((x) => x.system === sys && !x.moonOf)) {
      sector[p.id] = { ...sector[p.id], owners: p.regions.map(() => PLAYER), hq: PLAYER, claimed: true };
    }
    return { ...s, war: { ...s.war, sector } };
  }

  it('Bollwerk: gehaltenes System stärkt Wellen, Bastion und Überlebende', () => {
    let s = joinOpen();
    const q0 = S.survivorQuota(s).total;
    expect(S.systemShield(s).n).toBe(0);
    s = holdSystem(s, 's2');
    const sh = S.systemShield(s);
    expect(sh.n).toBe(1);
    expect(sh.waveChance).toBeGreaterThan(0);
    expect(sh.bastion).toBeGreaterThan(1);
    expect(S.survivorQuota(s).total).toBe(q0 + S.SEASON.systemShield.survivors);
    // gedeckelt
    s = holdSystem(holdSystem(s, 's3'), 's4');
    expect(S.systemShield(s).n).toBe(S.SEASON.systemShield.max);
  });

  it('collapseChain: Planet fällt ganz, Nachbarn verlieren Gebiete, Systembonus bricht weg', () => {
    let s = holdSystem(joinOpen(), 's2');
    expect(W.systemProgress(s, 's2').active).toBe(true);
    const { war, lost } = collapseChain(s.war, 'w1');
    s = { ...s, war };
    expect(war.sector.w1.owners.every((o) => o === 'purge')).toBe(true);
    expect(war.sector.w1.hq).toBe('purge');
    expect(war.sector.w2.owners.filter((o) => o === PLAYER).length).toBe(2);
    expect(lost).toBeGreaterThanOrEqual(4);
    expect(W.systemProgress(s, 's2').active).toBe(false);
    expect(W.systemProgress(s, 's2').broken).toBe(true);
    expect(S.systemShield(s).n).toBe(0);
    // Garnisonen im System erschüttert, anderswo nicht
    expect(quakeMult(war, 'w2')).toBeLessThan(1);
    expect(quakeMult(war, 'w3')).toBe(1);
    // nur einmal
    expect(collapseChain(war, 'w2').lost).toBe(0);
  });

  it('Finale eines Sternbruchs löst die Kettenreaktion einmal aus', () => {
    let s = joinOpen();
    s = { ...s, season: { ...s.season, devKind: 'collapse' } };
    const doom = collapsePreview(s.season.id, []).shattered;
    const sys = W.planetDef(doom.id).system;
    s = holdSystem(s, sys);
    // ins Finale springen (Vorboten, dann Finale)
    s = S.devNextPhase(s);
    while (S.phaseAt(s).index < S.cfg(s).phases.length - 1) s = S.devNextPhase(s);
    s = S.settle(s);
    expect(s.season.quakeDone).toBe(true);
    expect(s.war.quake.sys).toBe(sys);
    expect(s.war.sector[doom.id].owners.every((o) => o === 'purge')).toBe(true);
    const again = S.quakeCheck(s);
    expect(again).toBe(s);
  });
});
