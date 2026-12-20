import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as S from './season.js';
import * as C from './catchup.js';
import { commandBonus } from './war.js';

const DAY = 864e5;
const start = (id) => S.seasonStart(id);

/** Neues Spiel, das `days` Tage nach Beginn von Saison `id` startet. */
const joinAt = (id, days = 0) => G.newGame(start(id) + days * DAY);

describe('Kriegsarchiv (Kommandopunkte-Sockel)', () => {
  it('wächst mit jeder vergangenen Saison, Saison 1 hat keinen Sockel', () => {
    expect(C.archiveFloor(1)).toBe(0);
    expect(C.archiveFloor(2)).toBe(6);
    expect(C.archiveFloor(5)).toBe(24);
  });
  it('Späteinsteiger starten mit dem Sockel, Spieler der ersten Stunde ohne', () => {
    expect(joinAt(1).command.points).toBe(0);
    const late = joinAt(5, 3);
    expect(late.command.points).toBe(24);
    expect(late.command.archive).toBe(24);
  });
  it('ist idempotent und lässt Veteranen über dem Sockel unberührt', () => {
    const late = joinAt(5);
    expect(C.applyArchive(late)).toBe(late);
    const vet = { ...joinAt(5), command: { ...joinAt(5).command, points: 3, earned: 60, archive: 0 } };
    expect(C.applyArchive(vet)).toBe(vet);
  });
  it('wird beim Saisonwechsel nachgezogen', () => {
    const g = joinAt(1, 2);
    const next = S.checkSeason(g, start(3) + DAY).state;
    expect(next.command.earned).toBeGreaterThanOrEqual(C.archiveFloor(3));
    expect(next.season.report.archive).toBe(C.archiveFloor(3));
  });
});

describe('Schonfrist bei der Verheerung', () => {
  const crew = (g, n, level) => {
    const types = ['assault', 'shield', 'medic', 'armor', 'recon', 'engineers', 'saboteurs', 'airborne'];
    return { ...g, barracks: { level: 3, companies: Array.from({ length: n }, (_, i) => ({ id: `k${i}`, type: types[i % 8], origin: null, level, readyAt: 0, loaded: null })) } };
  };
  it('Wer kurz vor dem Ende einsteigt, bekommt das volle Kontingent und höhere Level', () => {
    const g = crew(joinAt(2, 25), 16, 90);
    expect(C.inGrace(g)).toBe(true);
    const plan = S.planPurge(g);
    expect(plan.quota.total).toBe(9);
    expect(plan.survivors.length).toBe(8); // mindestens die Hälfte fällt weiterhin
    const after = S.checkSeason(g, start(3) + 1000).state;
    expect(after.barracks.companies.length).toBeGreaterThan(0);
    expect(after.season.report.grace).toBe(true);
  });
  it('gilt nicht für Spieler, die lange vorher kamen', () => {
    const g = crew(joinAt(2, 3), 16, 90);
    expect(C.inGrace(g)).toBe(false);
    expect(S.planPurge(g).quota.total).toBe(4);
    const after = S.checkSeason(g, start(3) + 1000).state;
    expect(Math.max(...after.barracks.companies.map((c) => c.level))).toBeLessThanOrEqual(45);
  });
});

describe('Später Einstieg ins Ereignis', () => {
  it('Beitragsstufen schrumpfen anteilig, nie unter 35 %', () => {
    const early = joinAt(1, 2);
    expect(S.cfg(early).contribSteps).toEqual(S.SEASON.contribSteps);
    const mid = joinAt(1, 23 + 3.5); // Hälfte der 7 Ereignistage vorbei
    expect(S.cfg(mid).contribSteps).toEqual(S.SEASON.contribSteps.map((x) => Math.round(x * 0.5)));
    const last = joinAt(1, 29.9);
    expect(S.cfg(last).lateFactor).toBe(C.CATCHUP.lateEventMin);
  });
});

describe('Ewigkeits-Deckel im Spielerkampf', () => {
  it('Kommando-Kampfboni zählen im PvP höchstens +25 %', () => {
    const g = joinAt(1);
    const vet = { ...g, command: { ...g.command, skills: { firepower: 10, plating: 10 } } };
    expect(commandBonus(vet).atk).toBeCloseTo(0.5);
    expect(commandBonus(vet, { pvp: true }).atk).toBeCloseTo(0.25);
  });
});
