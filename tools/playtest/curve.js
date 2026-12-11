#!/usr/bin/env node
// Fortschrittskurve über mehrere Tage: ein Bot spielt, jede Stunde ein Messpunkt
// (Front, Kampfkraft gegen Kepler-7-Endboss, erreichbare Kriegsstufe, Planeten, ganze Systeme).
//
//   node tools/playtest/curve.js --bot optimizer --hours 72 --seed 1 [--every 6] [--json out.json]
//
// Leitplanken der Zielkurve: docs/progress-curve.md
import fs from 'node:fs';
import { BOTS } from './bots.js';
import { runOne, W, WD, fmtH } from './sim.js';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const bot = BOTS[opt('bot', 'optimizer')];
const hours = Number(opt('hours', 72));
const seed = Number(opt('seed', 1));
const every = Number(opt('every', 6));

const t0 = Date.now();
const run = runOne(bot, seed, { hours, dt: Number(opt('dt', 0.5)) });
const rows = run.checkpoints.filter((c, i) => (i + 1) % every === 0 || i === run.checkpoints.length - 1);
console.log(`# ${bot.label} · Seed ${seed} · ${hours} h · Rechenzeit ${Math.round((Date.now() - t0) / 1000)} s`);
console.log('Stunde | Front | Kraft/Anker | Stufe ok | Planeten | Systeme | Kommando');
for (const c of rows) {
  console.log(`${fmtH(c.t).padStart(7)} | ${c.frontierLabel.padEnd(34)} | ${String(c.anchorRatio ?? '-').padStart(7)} | ${String(c.tierReach ?? '-').padStart(4)} | ${String(c.war?.planets ?? 0).padStart(3)} (max ${c.war?.maxPlanets ?? 0}) | ${String(c.war?.systems ?? 0).padStart(2)} (max ${c.war?.maxSystems ?? 0}) | ${c.war?.points ?? 0}`);
}
const clears = Object.entries(run.regionClears).map(([k, t]) => `${k} ${fmtH(t)}`).join(', ');
console.log(`Gebiete: ${clears}`);
if (run.milestones) console.log(`Meilensteine: ${Object.entries(run.milestones).map(([k, t]) => `${k} ${fmtH(t)}`).join(', ')}`);
if (run.crashed) console.log('ABSTURZ', run.crashed.message);
const out = opt('json');
if (out) fs.writeFileSync(out, JSON.stringify({ bot: bot.id, seed, hours, checkpoints: run.checkpoints, regionClears: run.regionClears, milestones: run.milestones }, null, 1));
