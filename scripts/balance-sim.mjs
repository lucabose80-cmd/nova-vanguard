// Balancing-Simulation für Kepler-7: spielt das Spiel mit einem Bot (src/game/balance.js) durch und
// misst Zeit pro Gebiet, Idle gegen aktiv und wie gut verschiedene Team-Ideen abschneiden.
//
//   node scripts/balance-sim.mjs            # alles (dauert ~1-2 Min.)
//   node scripts/balance-sim.mjs --quick    # nur aktiver Spieler
//
// Zielkurve (aktiv): Gebiet 1 ~25 Min., 2 ~40 Min., 3 ~1,5 Std., 4 ~2,5-3 Std., 5 ~4,5 Std.
import { simulateRun, ARCHETYPES } from '../src/game/balance.js';

const quick = process.argv.includes('--quick');
const SEEDS = [1, 2, 3, 4];
const fmt = (sec) => (sec == null ? '   –   ' : sec >= 3600 ? `${(sec / 3600).toFixed(1)} h` : `${Math.round(sec / 60)} min`);
const median = (xs) => { const a = xs.filter((x) => x != null).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };

/** Mehrere Läufe, Median der Dauer pro Gebiet (nicht kumuliert). */
function runMany(opts, seeds = SEEDS) {
  const runs = seeds.map((seed) => simulateRun({ ...opts, seed }));
  const per = [0, 1, 2, 3, 4].map((i) => median(runs.map((r) => (r.regions[i] ? r.regions[i].clearedAt - (r.regions[i - 1]?.clearedAt ?? 0) : null))));
  const total = median(runs.map((r) => (r.done ? r.time : null)));
  const stuck = runs.filter((r) => !r.done).map((r) => r.stuckAt);
  const tries = runs.flatMap((r) => r.regions.map((x) => x.bossTries));
  return { per, total, stuck, maxTries: Math.max(...tries), runs };
}

function line(label, m) {
  const cells = m.per.map((x) => fmt(x).padStart(7)).join(' | ');
  console.log(`${label.padEnd(30)} ${cells} | gesamt ${fmt(m.total)}${m.stuck.length ? `  hängt: ${m.stuck.join(', ')}` : ''}  (Boss-Versuche max ${m.maxTries})`);
}

console.log(`${''.padEnd(30)} ${['Gebiet 1', 'Gebiet 2', 'Gebiet 3', 'Gebiet 4', 'Gebiet 5'].map((x) => x.padStart(7)).join(' | ')}`);
line('Aktiv (alle 10 s)', runMany({ every: 10 }));
if (!quick) {
  line('Gelegentlich (alle 30 min)', runMany({ every: 1800, maxTime: 60 * 3600 }));
  line('Selten (alle 4 h)', runMany({ every: 4 * 3600, maxTime: 120 * 3600 }));
  console.log('\nArchetypen (aktiv, feste Teamidee, Markt zeigt nur passende Figuren):');
  for (const [id, a] of Object.entries(ARCHETYPES)) line(a.name, runMany({ every: 10, archetype: id, maxTime: 30 * 3600 }, [1, 2]));
}
