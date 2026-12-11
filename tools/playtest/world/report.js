// Bericht zur Mehr-Saisons-Simulation: Kennzahlen je Spieler und Saison, Spielleiter-Entscheidungen,
// PvP-Vergleich an Tag 20, Funde und die Story, wie sie die Spieler gelesen haben.
//   node tools/playtest/world/report.js --out playtest-report/world
import fs from 'node:fs';
import path from 'node:path';

const realNow = Date.now;
let NOW = 0;
Date.now = () => NOW;
const G = await import('../../../src/game/engine.js');
const SE = await import('../../../src/game/season.js');
const W = await import('../../../src/game/war.js');
const WC = await import('../../../src/game/warCombat.js');
const FL = await import('../../../src/game/flotilla.js');
const SB = await import('../../../src/game/spaceBattle.js');
const ST = await import('../../../src/game/story.js');
const { PLAYERS } = await import('./players.js');

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(arg('out', 'playtest-report/world'));
const world = JSON.parse(fs.readFileSync(path.join(OUT, 'world.json'), 'utf8'));
// Welt anwenden (gleich wie chunk.js)
const CH = await import('../../../src/game/chronicleData.js');
const PK = await import('../../../src/game/purgeKinds.js');
for (const [id, e] of Object.entries(world.plan ?? {})) SE.SEASON_PLAN[id] = { ...(SE.SEASON_PLAN[id] ?? {}), ...e };
for (const [id, e] of Object.entries(world.chronicle ?? {})) CH.WORLD_CHRONICLE[id] = e;
for (const [id, e] of Object.entries(world.extra ?? {})) CH.STORY_EXTRA[id] = e;
if (Object.keys(world.custom ?? {}).length) { Object.assign(CH.CUSTOM_KINDS, world.custom); Object.assign(SE.KINDS, PK.allKinds(CH.CUSTOM_KINDS)); }

const seasons = [...new Set(fs.readdirSync(OUT).map((f) => f.match(/\.s(\d+)\.json$/)?.[1]).filter(Boolean).map(Number))].sort((a, b) => a - b);
const M = (pid, n) => { const f = path.join(OUT, `${pid}.s${n}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const pct = (x) => `${Math.round(x * 100)} %`;
const lines = [];
const out = (...x) => lines.push(...x);

out(`# Mehr-Saisons-Simulation (${seasons.length} Saisons, ${PLAYERS.length} Kompanien)`, '');
out('| Kompanie | Spielweise | Einstieg |', '|---|---|---|');
for (const p of PLAYERS) out(`| ${p.name} | ${p.note} | Saison ${p.join.season}, Tag ${p.join.day} |`);
out('');

const findings = new Map();
for (const n of seasons) {
  const kind = SE.seasonConfig(n);
  out(`## Saison ${n} (Jahr ${ST.yearOf(n)} NZ): ${kind.eventName} (Art ${kind.kind})`, '');
  out('| Kompanie | Front Tag 20 | Planeten max (HQ) | Systeme max | Hyperion fertig | Flotte | Kepler-7 (neu) | Punkte | Stufe | Galaxie | Überlebende | Kommando | Rechenzeit |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const p of PLAYERS) {
    const m = M(p.id, n);
    if (!m) continue;
    for (const f of m.findings ?? []) {
      const k = `${f.code}`;
      const e = findings.get(k) ?? { ...f, count: 0, where: [] };
      e.count += f.count; e.where.push(`${p.id} S${n}`);
      findings.set(k, e);
    }
    const d20 = m.phases.day20 ?? m.phases.omens ?? {};
    const fin = m.phases.final ?? {};
    const rep = m.purge?.report;
    const fl = fin.fleet ?? d20.fleet;
    const flStr = fl ? `${fl.ship ? 'Schiff' : '–'}${fl.station ? `, Station ${fl.station}` : ''}${fl.cruisers ? `, ${fl.cruisers} Kreuzer` : ''}` : '–';
    // Erstes Mal Kepler-7 nur für neue Kompanien (Stunden ab Einstieg); Veteranen siehe Erholung nach dem Purge
    const k7 = m.joined && m.k7Cleared != null ? `${(m.k7Cleared - (Date.parse(m.joined) - SE.seasonStart(n)) / 3600e3).toFixed(1)} h` : '–';
    if (m.phases.calm == null && m.final?.season === n && !m.purge) { out(`| ${m.name} | (ausgesetzt) | | | | | | | | | | | |`); continue; }
    out(`| ${m.name} | ${d20.frontier ?? '–'} | ${m.maxPlanets} (${m.maxClaimed}) | ${m.maxSystems ?? '–'} | ${m.hyperionCleared != null ? `Tag ${(m.hyperionCleared / 24).toFixed(1)}` : '–'} | ${flStr} | ${k7} | ${rep?.points != null ? Math.round(rep.points) : fin.points ?? '–'} | ${rep?.tier ?? fin.tier ?? '–'} | ${rep?.galaxyTier ?? fin.galaxyTier ?? '–'} | ${rep ? `${rep.kept}/${rep.crew}${rep.grace ? ' (Schonfrist)' : ''}` : '–'} | ${m.final.command} | ${m.wallSec} s |`);
  }
  out('');
  // Erholung nach dem Purge (Kepler-7 erneut frei)
  const rec = PLAYERS.map((p) => ({ p, m: M(p.id, n) })).filter((x) => x.m?.k7ClearedAfterPurge != null);
  if (rec.length) out(`Erholung nach dem Purge (Kepler-7 wieder frei): ${rec.map((x) => `${x.p.name} ${x.m.k7ClearedAfterPurge} h`).join(', ')}.`, '');
  const cu = PLAYERS.map((p) => ({ p, m: M(p.id, n) })).filter((x) => x.m?.catchUp);
  for (const x of cu) out(`Rückkehr: ${x.p.name} kam nach ${x.m.catchUp.awayDays} Tagen zurück (Saison ${x.m.catchUp.from} → ${x.m.catchUp.to}), Bericht: ${x.m.catchUp.report?.kept}/${x.m.catchUp.report?.crew} überlebt, Punkte ${Math.round(x.m.catchUp.report?.points ?? 0)}.`, '');
  const intros = PLAYERS.map((p) => ({ p, m: M(p.id, n) })).filter((x) => x.m?.intro && n > 1);
  for (const x of intros) out(`Einstieg ${x.p.name}: „${x.m.intro}“`, '');

  // PvP an Tag 20: Siegchance Zeile gegen Spalte (gedeckelte ewige Boni), 70-%-Regel, Raumschlacht
  const snaps = PLAYERS.map((p) => {
    const f = path.join(OUT, `${p.id}.s${n}.day20.json`);
    return fs.existsSync(f) ? { p, s: G.deserialize(fs.readFileSync(f, 'utf8')) } : null;
  }).filter(Boolean);
  if (snaps.length > 1) {
    NOW = SE.seasonStart(n) + 20 * 86400e3;
    out('PvP an Tag 20 (Siegchance Angreifer Zeile gegen Verteidiger Spalte; * = darf nach 70-%-Regel nicht angreifen):', '');
    out(`| | ${snaps.map((x) => x.p.name).join(' | ')} |`, `|---|${snaps.map(() => '---').join('|')}|`);
    for (const a of snaps) {
      const row = snaps.map((b) => {
        if (a === b) return '–';
        const sa = WC.pvpSide(a.s, a.s.team), sb = WC.pvpSide(b.s, b.s.team);
        const ch = WC.clash(sa, sb).chance;
        const ok = W.canTargetPlayer(W.teamPower(a.s), W.teamPower(b.s));
        return `${pct(ch)}${ok ? '' : '*'}`;
      });
      out(`| ${a.p.name} | ${row.join(' | ')} |`);
    }
    out('');
    const fleets = snaps.map((x) => ({ ...x, c: FL.getCruisers(x.s)[0] })).filter((x) => x.c);
    if (fleets.length > 1) {
      out('Raumschlacht an Tag 20 (bester Kreuzer, Siegchance Zeile gegen Spalte):', '');
      out(`| | ${fleets.map((x) => x.p.name).join(' | ')} |`, `|---|${fleets.map(() => '---').join('|')}|`);
      for (const a of fleets) {
        const row = fleets.map((b) => (a === b ? '–' : pct(SB.battleChance(SB.pvpFleet(FL.cruiserFleet(a.s, a.c)), SB.pvpFleet(FL.cruiserFleet(b.s, b.c))))));
        out(`| ${a.p.name} (Stufe ${FL.cruiserLevel(a.c)}) | ${row.join(' | ')} |`);
      }
      out('');
    }
  }
  const d = (world.decisions ?? []).find((x) => x.done === n);
  if (d) out(`**Spielleiter** (Funkstille ${ST.yearOf(n + 1)} NZ): Ergebnis ${d.outcomeLabel} (Galaxie-Stufen der aktiven Kompanien: ${d.tiers.join(', ')}). Chronik: „${d.note}“ Für Saison ${d.target}: ${d.kind} (${d.why})${d.patch ? `, Patch ${d.patch}` : ''}.`, '');
}

out('## Funde', '');
if (!findings.size) out('Keine harten Funde (Invarianten, Speichern/Laden, Abstürze).');
for (const f of findings.values()) out(`- **${f.severity}** ${f.msg} (${f.count}x, ${f.where.join(', ')})${f.first?.stack ? `\n\n\`\`\`\n${f.first.stack}\n\`\`\`` : ''}`);
out('');

out('## Story, wie die Kompanien sie gelesen haben', '');
for (const n of seasons) {
  const m = M('sturm', n) ?? M(PLAYERS.find((p) => M(p.id, n))?.id, n);
  if (!m) continue;
  out(`### Jahr ${ST.yearOf(n)} NZ`, '');
  for (const k of ['calm', 'reconquest', 'omens', 'final']) {
    const c = m.story[k];
    if (c) out(`**${c.title}** (${c.date}): ${c.text}${c.rule ? ` _Regel: ${c.rule}_` : ''}`, '', `> Lage: ${c.sitrep}`, '');
  }
}
// Chronik am Ende aus Sicht des Veteranen
const last = path.join(OUT, 'sturm.state.json');
if (fs.existsSync(last)) {
  const s = G.deserialize(fs.readFileSync(last, 'utf8'));
  NOW = s.lastTick;
  out('### Chronik am Ende', '');
  for (const e of ST.chronicle(s, NOW)) out(`- ${e.prehistory ? '' : `**${e.year} NZ, ${e.title}** (${e.outcomeLabel}): `}${e.text}`);
  out('', `> ${ST.newcomerIntro(s, NOW)}`);
}
fs.writeFileSync(path.join(OUT, 'report.md'), lines.join('\n'));
console.log(`Bericht: ${path.join(OUT, 'report.md')} (${Math.round((realNow() - realNow()) / 1000)})`);
