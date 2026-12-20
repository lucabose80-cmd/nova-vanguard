import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as S from './season.js';
import * as C from './catchup.js';
import { commandBonus, mentorMult } from './war.js';
import { squadSide, pvpSide, sidePower } from './warCombat.js';
import { makeCharacter } from './engine.js';

const DAY = 864e5;
const start = (id) => S.seasonStart(id);

/** Neues Spiel, das `days` Tage nach Beginn von Saison `id` startet. */
const joinAt = (id, days = 0) => G.newCrewGame(start(id) + days * DAY);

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

describe('Leih-Ausbilder', () => {
  it('Sockel je Klasse: einer pro zwei Saisons, höchstens drei', () => {
    expect([1, 2, 3, 5, 7, 20].map((i) => C.mentorFloor(i))).toEqual([0, 0, 1, 2, 3, 3]);
  });
  it('wirkt auf Neue, eigene Ausbilder darüber zählen voll (PvP gedeckelt)', () => {
    const late = joinAt(7);
    expect(mentorMult(late, 'soldier')).toBeCloseTo(1.09);
    const vet = { ...late, command: { ...late.command, mentors: { soldier: 5 } } };
    expect(mentorMult(vet, 'soldier')).toBeCloseTo(1.15);
    expect(mentorMult(vet, 'soldier', { pvp: true })).toBeCloseTo(1.09);
  });
});

describe('Frontzulage', () => {
  it('Spieler der ersten Stunde bekommen keine', () => {
    expect(C.frontBonus(joinAt(1))).toBe(0);
  });
  it('wächst mit verpassten Saisons (gedeckelt) und läuft über 14 Tage aus', () => {
    const g = joinAt(3);
    expect(C.frontBonus(g)).toBeCloseTo(0.5);
    expect(C.frontBonus(g, start(3) + 7 * DAY)).toBeCloseTo(0.25);
    expect(C.frontBonus(g, start(3) + 15 * DAY)).toBe(0);
    expect(C.frontBonus(joinAt(12))).toBeCloseTo(1);
  });
  it('zählt Tage der laufenden Saison anteilig und steckt im Credit-Faktor', () => {
    const g = joinAt(1, 15);
    expect(C.frontBonus(g)).toBeCloseTo(0.125);
    const ts0 = G.teamStats(joinAt(1)).creditMult;
    expect(G.teamStats(g).creditMult - ts0).toBeCloseTo(0.125);
  });
});

describe('Schonfrist bei der Verheerung', () => {
  const crew = (g, n, level) => {
    const extra = Array.from({ length: n - 1 }, (_, i) => ({ ...makeCharacter('guardian', 'rare', `Neu${i}`), level }));
    return { ...g, roster: [{ ...g.roster[0], level }, ...extra] };
  };
  it('Wer kurz vor dem Ende einsteigt, bekommt das volle Kontingent und höhere Level', () => {
    const g = crew(joinAt(2, 25), 16, 90);
    expect(C.inGrace(g)).toBe(true);
    const plan = S.planPurge(g);
    expect(plan.quota.total).toBe(9);
    expect(plan.survivors.length).toBe(8); // mindestens die Hälfte fällt weiterhin
    const after = S.checkSeason(g, start(3) + 1000).state;
    expect(after.roster.every((c) => c.level === Math.min(90, S.SEASON.bunkerCap))).toBe(true);
    expect(after.season.report.grace).toBe(true);
  });
  it('gilt nicht für Spieler, die lange vorher kamen', () => {
    const g = crew(joinAt(2, 3), 16, 90);
    expect(C.inGrace(g)).toBe(false);
    expect(S.planPurge(g).quota.total).toBe(4);
    const after = S.checkSeason(g, start(3) + 1000).state;
    expect(Math.max(...after.roster.map((c) => c.level))).toBe(S.SEASON.levelCap);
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
    expect(sidePower(pvpSide(vet, vet.team))).toBeLessThan(sidePower(squadSide(vet, vet.team)));
  });
  it('Neue mit Kriegsarchiv liegen im PvP gleichauf mit Veteranen (gleicher Trupp)', () => {
    const late = joinAt(10);
    // Späteinsteiger setzt seine Archivpunkte in Feuerkraft/Panzerplatten (je 5 Stufen = 30 Punkte von 54)
    const n = { ...late, command: { ...late.command, skills: { firepower: 5, plating: 5 } } };
    const vet = { ...late, command: { ...late.command, skills: { firepower: 10, plating: 10 }, mentors: { soldier: 5 } } };
    const r = sidePower(pvpSide(n, n.team)) / sidePower(pvpSide(vet, vet.team));
    expect(r).toBeGreaterThan(0.95);
  });
});
