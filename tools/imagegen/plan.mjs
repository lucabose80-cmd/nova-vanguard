// Zeigt, wie viele Bilder das Spiel braucht und was sie kosten. Erzeugt nichts, kostet nichts.
// node tools/imagegen/plan.mjs [--batch] [--json]
import { buildJobs, estimate } from './plan-lib.mjs';
import { gameData } from './game-data.mjs';

const batch = process.argv.includes('--batch');
const jobs = buildJobs(gameData());
if (process.argv.includes('--json')) { console.log(JSON.stringify(jobs, null, 1)); process.exit(0); }
const e = estimate(jobs, { batch });
console.log(`Aufträge: ${e.jobs} (${batch ? 'Batch, halber Preis' : 'Standard'})`);
for (const [g, v] of Object.entries(e.groups))
  console.log(`  ${g.padEnd(12)} ${String(v.jobs).padStart(4)} Bilder ${String(v.cells).padStart(5)} Teile  ${v.usd.toFixed(2).padStart(6)} $`);
console.log(`Einmal alles: ${e.onceUsd.toFixed(2)} $, mit ${e.retry}x Nachbessern: ${e.withRetryUsd.toFixed(2)} $`);
