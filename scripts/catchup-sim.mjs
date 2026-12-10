// Späteinsteiger-Simulation: Wie gut kann jemand, der Monate später einsteigt, gegen Veteranen bestehen?
//
//   node scripts/catchup-sim.mjs
//
// 1) Krieg/PvP: gleicher Trupp (gleiches Level), nur die ewigen Boni unterscheiden sich
//    (Kommando-Baum, Ausbilder). Vergleich ohne Aufhol-Regeln ("vorher") und mit (catchup.js).
// 2) Kampagne: Kepler-7 für einen Neuen mit Frontzulage gegen einen Neuen der ersten Stunde.
import * as G from '../src/game/engine.js';
import { seasonStart } from '../src/game/season.js';
import { CATCHUP, archiveFloor, mentorFloor } from '../src/game/catchup.js';
import { COMMAND_TREE } from '../src/game/warData.js';
import { squadSide, pvpSide, clash, sidePower } from '../src/game/warCombat.js';
import { canTargetPlayer } from '../src/game/war.js';
import { simulateRun } from '../src/game/balance.js';

const DAY = 864e5;
const pct = (x) => `${Math.round(x * 100)} %`.padStart(6);

/** Punkte wie ein Spieler ausgeben: immer die billigste Stufe von Feuerkraft/Panzerplatten. */
function spend(points) {
  const skills = { firepower: 0, plating: 0 };
  for (;;) {
    const id = skills.firepower <= skills.plating ? 'firepower' : 'plating';
    const t = COMMAND_TREE[id];
    if (skills[id] >= t.max) break;
    const c = t.cost(skills[id] + 1);
    if (c > points) break;
    points -= c;
    skills[id]++;
  }
  return skills;
}

/** Trupp mit festem Level, damit nur ewige Boni zählen. */
function squad(g) {
  const picks = [['soldier', 'terran'], ['guardian', 'terran'], ['medic', 'terran'], ['sniper', 'terran'], ['engineer', 'terran']];
  const roster = picks.map(([cl, o], i) => ({ ...G.makeCharacter(cl, 'rare', `S${i}`, { origin: o }), level: 120 }));
  return { ...g, roster, team: roster.map((c) => c.id), vehicles: { owned: {}, active: null } };
}

function player(seasonId, { earned, mentors }) {
  const g = squad(G.newGame(seasonStart(seasonId) + DAY));
  const pts = Math.max(earned, g.command.earned);
  const m = Object.fromEntries(['soldier', 'guardian', 'medic', 'sniper', 'engineer'].map((c) => [c, mentors]));
  return { ...g, command: { ...g.command, earned: pts, points: 0, skills: spend(pts), mentors: m } };
}

console.log('1) Galaxiekrieg: Neuer (eben eingestiegen) gegen Veteran (seit Saison 1), gleicher Trupp\n');
console.log('Saison | Veteran verdient/Saison | Stärke Neu/Vet vorher -> nachher | Siegchance Neu greift an vorher -> nachher | Veteran darf Neuen angreifen (70 %)');
const saved = { ...CATCHUP };
for (const sid of [2, 4, 7, 13]) {
  for (const rate of [6, 12, 20]) {
    const vetEarned = rate * (sid - 1);
    const vetMentors = Math.min(5, sid - 1);
    // vorher: keine Sockel, kein PvP-Deckel (squadSide wie bisher im Krieg)
    Object.assign(CATCHUP, { archiveShare: 0, mentorFloorMax: 0 });
    const nB = player(sid, { earned: 0, mentors: 0 });
    const vB = player(sid, { earned: vetEarned, mentors: vetMentors });
    const sideNB = squadSide(nB, nB.team), sideVB = squadSide(vB, vB.team);
    Object.assign(CATCHUP, saved);
    const nA = player(sid, { earned: 0, mentors: 0 });
    const vA = player(sid, { earned: vetEarned, mentors: vetMentors });
    const sideNA = pvpSide(nA, nA.team), sideVA = pvpSide(vA, vA.team);
    const rB = sidePower(sideNB) / sidePower(sideVB), rA = sidePower(sideNA) / sidePower(sideVA);
    const cB = clash(sideNB, sideVB).chance, cA = clash(sideNA, sideVA).chance;
    const tB = canTargetPlayer(sidePower(sideVB), sidePower(sideNB)), tA = canTargetPlayer(sidePower(sideVA), sidePower(sideNA));
    console.log(`${String(sid).padStart(6)} | ${String(rate).padStart(23)} | ${pct(rB)} -> ${pct(rA)}${''.padEnd(16)} | ${pct(cB)} -> ${pct(cA)}${''.padEnd(29)} | ${tB ? 'ja' : 'nein'} -> ${tA ? 'ja' : 'nein'}`);
  }
}
console.log(`\nSockel: Kriegsarchiv ${[2, 4, 7, 13].map((s) => `S${s}=${archiveFloor(s)}`).join(' ')} Punkte, Leih-Ausbilder ${[2, 4, 7, 13].map((s) => `S${s}=${mentorFloor(s)}`).join(' ')}`);

console.log('\n2) Kampagne Kepler-7 (aktiv, Mittel aus 3 Seeds): Frontzulage');
const fmt = (sec) => (sec == null ? 'nicht fertig' : `${(sec / 3600).toFixed(1)} h`);
for (const [label, sid, days] of [['Erste Stunde (Saison 1, Tag 0)', 1, 0], ['Saison 1, Tag 15', 1, 15], ['Saison 3, Tag 0', 3, 0], ['Saison 6, Tag 10', 6, 10]]) {
  const t0 = seasonStart(sid) + days * DAY;
  const runs = [1, 2, 3].map((seed) => simulateRun({ every: 10, seed, start: { ...G.newGame(t0), market: G.rollMarket(G.newGame(t0)) }, clockMs: t0, maxTime: 30 * 3600 }));
  const times = runs.map((r) => (r.done ? r.time : null)).filter((x) => x != null);
  const mean = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;
  console.log(`${label.padEnd(32)} ${fmt(mean)}`);
}
