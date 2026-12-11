// Wie schnell ist ein Veteran nach dem Purge wieder durch den Startplaneten? node scripts/rebuild-sim.mjs
import * as G from '../src/game/engine.js';
import * as S from '../src/game/season.js';
import { simulateRun } from '../src/game/balance.js';

if (process.env.OLD) Object.assign(S.SEASON.rebuild, { base: 0.5, perTier: 0.25, perVeteran: 0 });
const T0 = S.seasonStart(1) + 1000;
const T1 = S.seasonStart(2) + 1000;
function veteran({ seasons, researchLvl, rebuildLvl }) {
  let g = G.newGame(T0);
  const roster = Array.from({ length: 12 }, (_, i) => ({ ...G.makeCharacter('soldier', 'rare', `V${i}`, { origin: 'terran' }), level: 60 }));
  g = { ...g, roster, team: roster.slice(0, 5).map((c) => c.id) };
  g = { ...g, account: { ...g.account, veteran: seasons },
    research: { levels: { logistics: researchLvl, ballistics: researchLvl, plating: researchLvl, rebuild: rebuildLvl }, active: null, spent: 0, bonus: 0 } };
  if (process.env.STRONG) {
    const skills = { firepower: 10, plating: 10, supply: 10, recruiting: 5, autopilot: 1 };
    const mentors = Object.fromEntries(['soldier', 'guardian', 'medic', 'sniper', 'engineer', 'hunter'].map((c) => [c, 10]));
    g = { ...g, command: { ...g.command, skills, mentors, points: 0, earned: 200 } };
  }
  return S.purgeTransition(g, { toId: 2, now: T1 });
}
const fmt = (s) => (s == null ? '–' : `${(s / 3600).toFixed(2)} h`);
const cases = [
  ['Erstes Mal (neu)', null],
  ['nach Saison 1, keine Forschung', { seasons: 1, researchLvl: 0, rebuildLvl: 0 }],
  ['nach Saison 3, Forschung 5/Wiederaufbau 2', { seasons: 3, researchLvl: 5, rebuildLvl: 2 }],
  ['nach Saison 6, Forschung 10/Wiederaufbau 5', { seasons: 6, researchLvl: 10, rebuildLvl: 5 }],
];
for (const [label, v] of cases) {
  const times = [1, 2, 3].map((seed) => {
    const start = v ? veteran(v) : null;
    const r = simulateRun({ every: 10, seed, maxTime: 20 * 3600, start, clockMs: start ? T1 : null });
    return r.done ? r.time : null;
  });
  console.log(label.padEnd(46), times.map(fmt).join('  '), start0(v));
}
function start0(v) { return v ? `bonus ${veteran(v).season.rebuild.bonus.toFixed(2)}` : ''; }
