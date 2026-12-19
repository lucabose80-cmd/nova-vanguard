// Krieg/PvP: Monokulturen und gemischte Trupps gegeneinander (Gefechtsvorteile aus matchup.js).
// Kampfkraft = powerOfStats(teamStats) × matchupFactor(A, B), wie im Galaxiekrieg.
import * as G from '../../src/game/engine.js';
import { CLASSES, subclassesOf, ORIGINS } from '../../src/game/data.js';
import { mulberry32 } from './rng.js';

let M = null, W = null;
try {
  M = await import('../../src/game/matchup.js');
  W = await import('../../src/game/war.js');
} catch { /* vor 0.9.8 */ }

const LEVEL = 100;
const mk = (cls, origin, i, traits = ['overcharge']) => ({ ...G.makeCharacter(cls, 'rare', 'X', { origin, traits, subclassId: subclassesOf(cls)[i % 2] }), level: LEVEL });
const power = (t) => W.powerOfStats(G.teamStats({ ...G.newGame(0), roster: t, team: t.map((c) => c.id) }, { ground: true }));
const ratio = (A, B) => (power(A) * M.matchupFactor(A, B)) / power(B);

/** Liefert null, wenn matchup.js fehlt, sonst { rows, findings }. */
export function scanMatchups({ randomMixed = 40, seed = 1 } = {}) {
  if (!M || !W) return null;
  const classes = Object.keys(CLASSES);
  const origins = Object.keys(ORIGINS);
  const teams = [];
  // Monokulturen je Fraktion (Unterklassen abwechselnd)
  for (const cls of classes) for (const o of origins) teams.push({ name: `5× ${CLASSES[cls].name} (${ORIGINS[o].short ?? o})`, mono: cls, origin: o, members: [0, 1, 2, 3, 4].map((i) => mk(cls, o, i)) });
  // Gemischte Trupps: Referenz + zufällige 5er aus verschiedenen Klassen
  const rng = mulberry32(seed);
  const ref = ['guardian', 'medic', 'sniper', 'engineer', 'soldier'];
  for (const o of origins) teams.push({ name: `gemischt Referenz (${ORIGINS[o].short ?? o})`, mixed: true, origin: o, members: ref.map((c, i) => mk(c, o, i)) });
  for (let k = 0; k < randomMixed; k++) {
    const pool = [...classes].sort(() => rng() - 0.5).slice(0, 3 + Math.floor(rng() * 3));
    const o = origins[Math.floor(rng() * origins.length)];
    const comp = [0, 1, 2, 3, 4].map((i) => pool[i % pool.length]);
    teams.push({ name: `gemischt ${comp.map((c) => CLASSES[c].name.slice(0, 4)).join('/')} (${ORIGINS[o].short ?? o})`, mixed: true, origin: o, members: comp.map((c, i) => mk(c, o, i)) });
  }
  const findings = [];
  // Je Team: schwächstes Duell (wer schlägt mich am deutlichsten) und Bilanz
  const rows = teams.map((A) => {
    let worst = { r: Infinity, by: null }, wins = 0;
    for (const B of teams) {
      if (A === B) continue;
      const r = ratio(A.members, B.members);
      if (r < worst.r) worst = { r, by: B.name };
      if (r > 1) wins++;
    }
    return { name: A.name, mono: A.mono, mixed: A.mixed, origin: A.origin, raw: power(A.members), worst, winRate: wins / (teams.length - 1) };
  });
  // Regeln des Balancing-Threads, je Fraktion gleich (Fraktionsring ausgeklammert)
  for (const cls of classes) {
    if (cls === 'medic') continue;
    for (const o of origins) {
      const me = teams.find((t) => t.mono === cls && t.origin === o).members;
      const same = teams.filter((t) => t.origin === o && t.mono !== cls);
      const best = same.map((t) => ({ t, r: ratio(t.members, me) })).sort((a, b) => b.r - a.r)[0];
      if (best.r <= 1.15) findings.push({ code: `pvp-no-counter-${cls}`, severity: 'Balancing', msg: `PvP: 5× ${CLASSES[cls].name} hat keinen Konter > 1,15 (bester: ${best.t.name} ${best.r.toFixed(2)})` });
      const mixedRef = teams.find((t) => t.mixed && t.origin === o).members;
      const vs = ratio(me, mixedRef);
      if (vs >= 1.03) findings.push({ code: `pvp-mono-beats-mixed-${cls}`, severity: 'Balancing', msg: `PvP: 5× ${CLASSES[cls].name} schlägt den gemischten Referenztrupp um ${Math.round((vs - 1) * 100)} %` });
    }
  }
  const dominant = rows.filter((r) => r.worst.r > 1);
  for (const d of dominant) findings.push({ code: 'pvp-dominant', severity: 'Balancing', msg: `PvP: ${d.name} verliert gegen keine getestete Aufstellung (knappstes Duell ${d.worst.r.toFixed(2)} gegen ${d.worst.by})` });
  rows.sort((a, b) => b.winRate - a.winRate);
  return { rows, findings, teams: teams.length };
}
