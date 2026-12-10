#!/usr/bin/env node
// Automatischer Playtest: mehrere Bot-Spieler spielen headless über die Engine im Zeitraffer.
//
//   npm run playtest                         # alle Bots, 24 Spielstunden, 2 Seeds
//   npm run playtest -- --hours 72 --seeds 4 --bots optimizer,chaos
//   npm run playtest -- --quick              # kurzer Lauf (2 h), z. B. vor einem PR
//
// Ergebnis: playtest-report/report.md (lesbar) und report.json (Rohdaten).
// Exit-Code 1, wenn Abstürze oder harte Invarianten-Verletzungen gefunden wurden.
import fs from 'node:fs';
import path from 'node:path';
import { BOTS } from './bots.js';
import { runOne, W, REGION_LIST, fmtH } from './sim.js';
import { scanMatchups } from './matchup-scan.js';
import { runProbes } from './probes.js';

// ---------- Argumente ----------
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const quick = args.includes('--quick');
const HOURS = Number(opt('hours', quick ? 2 : 24));
const SEEDS = Number(opt('seeds', quick ? 1 : 2));
const DT = Number(opt('dt', 0.5));
const BOT_IDS = String(opt('bots', Object.keys(BOTS).join(','))).split(',');
const OUT = opt('out', 'playtest-report');
const STALL_H = Number(opt('stall', 4)); // so lange ohne neue Zone = "hängt"

// ---------- Fairness im Krieg (PvP-Vorschau) ----------
// Echte Spielerkämpfe gibt es noch nicht. Wir vergleichen die Bots so, als würden sie sich
// gegenseitig angreifen: Angreifer = Einsatzteam, Verteidiger = bestes Team des anderen.
function pvpMatrix(runs) {
  if (!W) return null;
  const firstSeed = runs.filter((r) => r.seed === 1);
  const rows = [];
  for (const a of firstSeed) {
    const row = { bot: a.bot, vs: {} };
    for (const b of firstSeed) {
      const atk = W.teamPower(a.finalState);
      const def = W.teamPower(b.finalState);
      if (W.canTargetPlayer && a !== b && !W.canTargetPlayer(atk, def)) row.vs[b.bot] = null; // Ziel zu schwach: gesperrt
      else row.vs[b.bot] = W.winChance(atk, def * (W.underdogFactor ? W.underdogFactor(atk, def) : 1));
    }
    rows.push(row);
  }
  return rows;
}

// ---------- Bericht ----------
function report(runs) {
  const L = [];
  L.push(`# Playtest-Bericht`, '');
  L.push(`${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${HOURS} Spielstunden je Lauf · ${SEEDS} Seed(s) · Schritt ${DT} s · Bots: ${BOT_IDS.join(', ')}${W ? ' · Galaxiekrieg aktiv' : ''}`, '');

  // Befunde zusammenführen
  const all = new Map();
  const scan = scanMatchups();
  if (scan) for (const f of scan.findings) {
    const prev = all.get(f.code);
    if (prev) prev.count++;
    else all.set(f.code, { ...f, count: 1, runs: new Set(['matchup']), first: { bot: 'matchup', seed: 1, t: 0, location: null } });
  }
  const probes = process.env.NO_PROBES ? null : runProbes();
  if (probes) for (const f of probes.findings) {
    if (!all.has(f.code)) all.set(f.code, { ...f, count: 1, runs: new Set(['probe']), first: { bot: 'probe', seed: 1, t: 0, location: null } });
  }
  for (const r of runs) for (const f of r.findings) {
    const k = f.code;
    const prev = all.get(k);
    if (prev) { prev.count += f.count; prev.runs.add(`${r.bot}#${r.seed}`); }
    else all.set(k, { ...f, runs: new Set([`${r.bot}#${r.seed}`]) });
  }
  const order = { hart: 0, Balancing: 1, UX: 2 };
  const list = [...all.values()].sort((a, b) => order[a.severity] - order[b.severity] || b.count - a.count);
  L.push(`## Befunde (${list.length})`, '');
  if (!list.length) L.push('Keine Auffälligkeiten.', '');
  for (const f of list) {
    L.push(`### [${f.severity}] ${f.msg}`);
    L.push(`- Code \`${f.code}\`, ${f.count}× in ${[...f.runs].join(', ')}`);
    if (!['matchup', 'probe'].includes(f.first.bot)) L.push(`- Erstes Auftreten: ${f.first.bot} Seed ${f.first.seed} bei ${fmtH(f.first.t)}, Ort ${JSON.stringify(f.first.location)}`);
    if (f.first.stall) L.push(`- Lage: \`${JSON.stringify(f.first.stall)}\``);
    if (f.first.stack) L.push('```', f.first.stack, '```');
    if (f.first.lastActions?.length) L.push(`- Letzte Aktionen: ${f.first.lastActions.map((a) => `\`${a}\``).join(' · ')}`);
    if (f.first.bot === 'matchup') { L.push('- Repro: Abschnitt „Krieg/PvP-Aufstellungen“ unten, `tools/playtest/matchup-scan.js`', ''); continue; }
    if (f.first.bot === 'probe') { L.push('- Repro: Abschnitt „Proben“ unten, `tools/playtest/probes.js`', ''); continue; }
    L.push(`- Repro: \`npm run playtest -- --bots ${f.first.bot} --seeds ${f.first.seed} --hours ${Math.ceil(f.first.t / 3600)}\``, '');
  }

  L.push('## Fortschritt je Bot', '');
  L.push('| Bot | Seed | Ende bei | Gebiete | Max-Level | Kader | Fahrzeuge | Niederlagen (Boss) | Credits verdient (davon offline) | Inhalt durch nach | Krieg |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of runs) {
    const f = r.final;
    L.push(`| ${BOTS[r.bot].label} | ${r.seed} | ${f.frontierLabel} | ${Object.keys(r.regionClears).length} | ${f.maxLevel} | ${f.roster} | ${f.vehicles.join(', ') || '–'} | ${r.defeats} (${r.bossFails}) | ${fmtN(r.earned)} (${fmtN(r.offlineEarned)}) | ${r.contentEnd ? fmtH(r.contentEnd) : '–'} | ${f.war ? `${f.war.regions} Geb., ${f.war.planets} Pl., ${f.war.points} P.` : '–'} |`);
  }
  L.push('');
  L.push('## Einkommensquellen (Anteil der gebuchten Credits, ohne Kriegsbeute)', '');
  const sources = ['Kampf', 'Abwürfe', 'Tagesaufträge', 'Expeditionen', 'Entlassen (Abfindung)'];
  L.push(`| Lauf | ${sources.join(' | ')} |`);
  L.push(`|---|${sources.map(() => '---').join('|')}|`);
  for (const r of runs) {
    const inc = r.income ?? {};
    const total = sources.reduce((a, k) => a + (inc[k] ?? 0), 0) || 1;
    L.push(`| ${r.bot}#${r.seed} | ${sources.map((k) => `${((100 * (inc[k] ?? 0)) / total).toFixed(1)} %`).join(' | ')} |`);
  }
  L.push('');
  L.push('## Zeit bis Gebietsboss besiegt', '');
  L.push(`| Gebiet | ${runs.map((r) => `${r.bot}#${r.seed}`).join(' | ')} |`);
  L.push(`|---|${runs.map(() => '---').join('|')}|`);
  for (const reg of REGION_LIST) {
    const key = `${reg.planet}-${reg.region}`;
    if (!runs.some((r) => r.regionClears[key])) continue;
    L.push(`| ${reg.name} | ${runs.map((r) => (r.regionClears[key] ? fmtH(r.regionClears[key]) : '–')).join(' | ')} |`);
  }
  L.push('');
  L.push('## Verlauf (Zone pro Stunde)', '');
  const hours = [1, 2, 4, 8, 12, 24, 48, 72, 96].filter((h) => h <= HOURS);
  L.push(`| Bot | ${hours.map((h) => `${h} h`).join(' | ')} |`);
  L.push(`|---|${hours.map(() => '---').join('|')}|`);
  for (const r of runs) L.push(`| ${r.bot}#${r.seed} | ${hours.map((h) => r.checkpoints[h - 1]?.frontierLabel ?? '–').join(' | ')} |`);
  L.push('');

  const pvp = pvpMatrix(runs);
  if (pvp) {
    L.push('## Fairness: wer schlägt wen? (Siegchance Angreifer → Verteidiger inkl. Underdog-Bonus, „gesperrt“ = Ziel zu schwach; Seed 1, Spielende)', '');
    L.push(`| Angreifer \\ Verteidiger | ${pvp.map((r) => r.bot).join(' | ')} |`);
    L.push(`|---|${pvp.map(() => '---').join('|')}|`);
    for (const row of pvp) L.push(`| ${row.bot} | ${pvp.map((c) => (row.vs[c.bot] == null ? 'gesperrt' : `${Math.round(row.vs[c.bot] * 100)} %`)).join(' | ')} |`);
    L.push('', 'Kampfkraft am Ende: ' + runs.filter((r) => r.seed === 1).map((r) => `${r.bot} ${fmtN(r.final.power)}`).join(', '), '');
  }

  if (runs.some((r) => r.warEvents)) {
    L.push('## Krieg-Ereignisse', '');
    L.push('| Lauf | Ereignisse | Maut gezahlt | Maut / verdient |');
    L.push('|---|---|---|---|');
    for (const r of runs) if (r.warEvents) L.push(`| ${r.bot}#${r.seed} | ${Object.entries(r.warEvents).map(([k, v]) => `${k} ${v}`).join(', ')} | ${r.tolls ?? 0}× ${fmtN(r.tollPaid ?? 0)} | ${((100 * (r.tollPaid ?? 0)) / Math.max(1, r.earned)).toFixed(2)} % |`);
    L.push('');
  }
  if (scan) {
    L.push(`## Krieg/PvP-Aufstellungen (${scan.teams} Trupps, Level 100, selten; Kampfkraft × Gefechtsvorteil)`, '');
    L.push('| Trupp | Siegquote | knappstes Duell | gegen | Kraft roh |');
    L.push('|---|---|---|---|---|');
    for (const r of scan.rows.slice(0, 12)) L.push(`| ${r.name} | ${Math.round(r.winRate * 100)} % | ${r.worst.r.toFixed(2)} | ${r.worst.by} | ${fmtN(r.raw)} |`);
    L.push('| … | | | | |');
    for (const r of scan.rows.slice(-5)) L.push(`| ${r.name} | ${Math.round(r.winRate * 100)} % | ${r.worst.r.toFixed(2)} | ${r.worst.by} | ${fmtN(r.raw)} |`);
    L.push('');
  }
  if (probes) {
    L.push('## Proben (gezielte Wechselwirkungs-Tests)', '');
    for (const sec of probes.sections) L.push(`### ${sec.title}`, '', sec.md, '');
  }
  L.push('## Aktionen (ausgeführt / davon ohne Wirkung)', '');
  for (const r of runs) {
    L.push(`- **${r.bot}#${r.seed}**: ${Object.entries(r.actions).map(([k, v]) => `${k} ${v}/${r.noops[k] ?? 0}`).join(', ')}`);
  }
  if (runs.some((r) => r.recruitBlocked.count)) {
    L.push('', '## Rekrutieren nach Entlassen blockiert', '');
    for (const r of runs) if (r.recruitBlocked.count) L.push(`- ${r.bot}#${r.seed}: ${r.recruitBlocked.count}× Platz frei aber Markt gesperrt, im Schnitt ${Math.round(r.recruitBlocked.waited / r.recruitBlocked.count / 60)} min Wartezeit`);
  }
  return { md: L.join('\n'), findings: list.map((f) => ({ ...f, runs: [...f.runs] })) };
}

function fmtN(n) {
  if (n == null) return '–';
  const a = Math.abs(n);
  if (a >= 1e12) return (n / 1e12).toFixed(1) + ' Bio';
  if (a >= 1e9) return (n / 1e9).toFixed(1) + ' Mrd';
  if (a >= 1e6) return (n / 1e6).toFixed(1) + ' Mio';
  if (a >= 1e4) return (n / 1e3).toFixed(0) + 'k';
  return String(Math.round(n));
}

// ---------- Start ----------
const runs = [];
const t0 = Date.now();
for (const id of BOT_IDS) {
  const bot = BOTS[id];
  if (!bot) { console.error(`Unbekannter Bot: ${id} (verfügbar: ${Object.keys(BOTS).join(', ')})`); process.exit(2); }
  for (let seed = 1; seed <= SEEDS; seed++) {
    const t1 = Date.now();
    const r = runOne(bot, seed, { hours: HOURS, dt: DT, stallHours: STALL_H });
    runs.push(r);
    const hard = r.findings.filter((f) => f.severity === 'hart').length;
    console.log(`${id.padEnd(10)} seed ${seed}: ${r.final.frontierLabel.padEnd(28)} Lv ${String(r.final.maxLevel).padStart(4)}  Befunde ${r.findings.length} (hart ${hard})  ${((Date.now() - t1) / 1000).toFixed(1)} s${r.crashed ? '  ABSTURZ: ' + r.crashed.message : ''}`);
  }
}
const { md, findings } = report(runs);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'report.md'), md);
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ hours: HOURS, seeds: SEEDS, dt: DT, findings, runs: runs.map(({ finalState, ...r }) => r) }, null, 1));
console.log(`\nBericht: ${path.join(OUT, 'report.md')} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
const hard = findings.filter((f) => f.severity === 'hart');
if (hard.length) {
  console.log(`${hard.length} harte Befunde:`);
  for (const f of hard) console.log(` - ${f.msg}`);
  process.exitCode = 1;
}
