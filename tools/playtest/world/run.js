// Mehr-Saisons-Simulation einer gemeinsamen Galaxie: mehrere Spieler (Bots) laufen Saison für Saison,
// dazwischen liest der Spielleiter die Ergebnisse und schreibt die Weltgeschichte fort.
//   node tools/playtest/world/run.js --seasons 4 --jobs 4 --out playtest-report/world
// Danach: node tools/playtest/world/report.js --out playtest-report/world (Bericht und Story-Rückblick)
// Läuft lange (jede Saison sind 30 Tage Spielzeit je Spieler, ~10-20 Min. Rechenzeit je Spieler und Saison).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PLAYERS } from './players.js';
import { spielleiter } from './spielleiter.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const SEASONS = Number(arg('seasons', 4));
const JOBS = Number(arg('jobs', 4));
const FROM = Number(arg('from', 1)); // Fortsetzen ab Saison (Zustände liegen im Ordner)
const OUT = path.resolve(arg('out', 'playtest-report/world'));
const ONLY = arg('players', null)?.split(',');
fs.mkdirSync(OUT, { recursive: true });
const worldPath = path.join(OUT, 'world.json');
if (FROM === 1) {
  for (const f of fs.readdirSync(OUT)) fs.rmSync(path.join(OUT, f));
  fs.writeFileSync(worldPath, JSON.stringify({ plan: {}, chronicle: {}, extra: {}, custom: {}, decisions: [] }, null, 1));
}

function runChunk(pid, season) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(here, 'chunk.js'), pid, String(season), OUT], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => { process.stdout.write(out.trim().split('\n').slice(-3).join('\n') + (code ? ` (Code ${code})` : '') + '\n'); resolve(code); });
  });
}

async function pool(tasks, n) {
  const queue = [...tasks];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await queue.shift()(); }));
}

const t0 = Date.now();
for (let season = FROM; season <= SEASONS; season++) {
  const players = PLAYERS.filter((p) => p.join.season <= season && (!ONLY || ONLY.includes(p.id)));
  console.log(`\n=== Saison ${season}: ${players.map((p) => p.name).join(', ')} (${Math.round((Date.now() - t0) / 60000)} Min.) ===`);
  // Langsame (aktive) Spieler zuerst starten
  const order = [...players].sort((a, b) => (a.bot.schedule?.online ?? 1e9) / (a.bot.schedule?.offline || 1) < (b.bot.schedule?.online ?? 1e9) / (b.bot.schedule?.offline || 1) ? 1 : -1);
  await pool(order.map((p) => () => runChunk(p.id, season)), JOBS);
  // Spielleiter in der Funkstille der nächsten Saison
  const world = JSON.parse(fs.readFileSync(worldPath, 'utf8'));
  const results = players.map((p) => {
    const m = JSON.parse(fs.readFileSync(path.join(OUT, `${p.id}.s${season}.json`), 'utf8'));
    const entry = (m.final.account.seasons ?? []).find((a) => a.id === season) ?? null;
    const state = JSON.parse(fs.readFileSync(path.join(OUT, `${p.id}.state.json`), 'utf8'));
    return { player: p.id, name: p.name, entry: entry && { ...entry, stats: state.account?.seasons?.find((a) => a.id === season)?.stats }, joinedSeason: state.account?.joinedSeason ?? 1, metrics: m };
  });
  const next = spielleiter(world, season, results, (d) => console.log(`Spielleiter: Saison ${d.done} ${d.outcomeLabel} (Stufen ${d.tiers.join('/')}), Saison ${d.target}: ${d.kind} – ${d.why}${d.patch ? `, Patch ${d.patch}` : ''}`));
  fs.writeFileSync(worldPath, JSON.stringify(next, null, 1));
}
console.log(`\nFertig in ${Math.round((Date.now() - t0) / 60000)} Min. Bericht: node tools/playtest/world/report.js --out ${path.relative(process.cwd(), OUT)}`);
