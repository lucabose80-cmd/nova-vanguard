#!/usr/bin/env node
// Auswertung der anonymen Spiel-Telemetrie (src/online/telemetry.js) gegen Zielkurve und Bot-Profile.
//
//   node scripts/analyze-telemetry.mjs --file sessions.json                       # exportierte Sitzungen (JSON-Array)
//   node scripts/analyze-telemetry.mjs --emulator 127.0.0.1:8080 --project demo-nv  # Firestore-Emulator
//   node scripts/analyze-telemetry.mjs --project MEINE-ID --token "$(gcloud auth print-access-token)"  # echtes Projekt
//
// Optionen: --playtest playtest-report/report.json (Bot-Verläufe, Standard wenn vorhanden)
//           --churn-days 3 (so lange ohne Sitzung = abgesprungen)   --min-players 5 (darunter nur Hinweis)
//           --out bericht.md (zusätzlich in Datei schreiben)
// Lesen geht nur mit Admin-Zugang (Regeln sperren das Lesen für Spieler), z. B. gcloud-Token oder Emulator.
import fs from 'node:fs';
import { WORLD, ZONES_PER_REGION } from '../src/game/data.js';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? (args[i + 1]?.startsWith('--') ? true : args[i + 1] ?? true) : d; };
const CHURN_DAYS = Number(opt('churn-days', 3));
const MIN_PLAYERS = Number(opt('min-players', 5));
const H = 3600;

// Zielkurve (aktiv, Dauer pro Gebiet von Kepler-7, siehe scripts/balance-sim.mjs): 25 min, 40 min, 1,5 h, 2,75 h, 4,5 h
const TARGET_AREA_MIN = [25, 40, 90, 165, 270];
const REGIONS = WORLD.flatMap((p) => p.regions.map((r) => ({ planet: p.id, id: r.id, name: `${p.name}/${r.name}` })));
const ZONES = REGIONS.length * ZONES_PER_REGION;
const zoneName = (n) => { const r = REGIONS[Math.floor((n - 1) / ZONES_PER_REGION)]; return r ? `${r.name} Z${((n - 1) % ZONES_PER_REGION) + 1}` : `#${n}`; };
const targetSec = (n) => {
  let sec = 0;
  for (let a = 0; a < TARGET_AREA_MIN.length; a++) {
    const inArea = Math.min(Math.max(n - a * ZONES_PER_REGION, 0), ZONES_PER_REGION);
    sec += (TARGET_AREA_MIN[a] * 60 * inArea) / ZONES_PER_REGION;
  }
  return n > TARGET_AREA_MIN.length * ZONES_PER_REGION ? null : sec;
};

// ---------- Daten laden ----------
const fromFs = (v) => {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(fromFs);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, fromFs(x)]));
  return null;
};

async function loadDocs() {
  const file = opt('file');
  if (file) { const j = JSON.parse(fs.readFileSync(file, 'utf8')); return Array.isArray(j) ? j : j.docs ?? []; }
  const project = opt('project');
  if (!project || project === true) throw new Error('Quelle fehlt: --file, --emulator oder --project (+ --token)');
  const emu = opt('emulator');
  const base = emu ? `http://${emu === true ? '127.0.0.1:8080' : emu}` : 'https://firestore.googleapis.com';
  const headers = { Authorization: `Bearer ${emu ? 'owner' : opt('token', '')}` };
  const docs = [];
  let pageToken = '';
  do {
    const url = `${base}/v1/projects/${project}/databases/(default)/documents/telemetry?pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Firestore ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const j = await res.json();
    for (const d of j.documents ?? []) docs.push(fromFs({ mapValue: { fields: d.fields } }));
    pageToken = j.nextPageToken ?? '';
  } while (pageToken);
  return docs;
}

// ---------- Hilfen ----------
const median = (xs) => { const a = xs.filter((x) => x != null).sort((p, q) => p - q); return a.length ? a[Math.floor((a.length - 1) / 2)] : null; };
const pct = (xs, p) => { const a = xs.filter((x) => x != null).sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : null; };
const fmtT = (s) => (s == null ? '–' : s >= 2 * H ? `${(s / H).toFixed(1)} h` : `${Math.round(s / 60)} min`);
const share = (n, d) => (d ? `${Math.round((100 * n) / d)} %` : '–');
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

// ---------- Spieler bilden ----------
export function buildPlayers(docs) {
  const by = new Map();
  for (const d of docs) {
    if (!d?.cid || !d.startedAt) continue;
    if (!by.has(d.cid)) by.set(d.cid, { cid: d.cid, sessions: [] });
    by.get(d.cid).sessions.push(d);
  }
  const players = [...by.values()];
  for (const p of players) {
    p.sessions.sort((a, b) => a.startedAt - b.startedAt);
    p.first = p.sessions[0].startedAt;
    p.lastSeen = Math.max(...p.sessions.map((s) => s.updatedAt ?? s.startedAt));
    p.active = Math.max(...p.sessions.map((s) => s.activeTotalEnd ?? s.activeTotal ?? 0));
    p.frontier = Math.max(0, ...p.sessions.map((s) => s.end?.frontier ?? 0), ...p.sessions.flatMap((s) => (s.milestones ?? []).map((m) => m.n)));
    p.reach = new Map(); // Zone -> [sinceInstall, active]
    for (const s of p.sessions) for (const { n, t, a } of s.milestones ?? []) if (!p.reach.has(n) || p.reach.get(n)[1] > a) p.reach.set(n, [t, a]);
    p.last = p.sessions[p.sessions.length - 1];
    p.counters = {};
    p.features = {};
    p.bossLosses = {};
    for (const s of p.sessions) {
      for (const [k, v] of Object.entries(s.counters ?? {})) p.counters[k] = (p.counters[k] ?? 0) + v;
      for (const [k, v] of Object.entries(s.features ?? {})) p.features[k] = (p.features[k] ?? 0) + v;
      for (const [k, v] of Object.entries(s.bossLosses ?? {})) p.bossLosses[k] = (p.bossLosses[k] ?? 0) + v;
    }
    p.days = new Set(p.sessions.map((s) => Math.floor((s.startedAt - p.first) / 86400e3)));
  }
  return players;
}

/** Referenzkurven aus dem Bot-Playtest: Zeit bis Zone n (stündliche Kontrollpunkte, linear dazwischen). */
function botCurves(path) {
  if (!path || !fs.existsSync(path)) return [];
  let rep;
  try { rep = JSON.parse(fs.readFileSync(path, 'utf8')); } catch { return []; }
  const by = new Map();
  for (const r of rep.runs ?? []) {
    if (!by.has(r.bot)) by.set(r.bot, []);
    by.get(r.bot).push(r);
  }
  return [...by].map(([bot, runs]) => ({
    bot,
    timeTo: (n) => median(runs.map((r) => {
      const cps = r.checkpoints ?? [];
      const i = cps.findIndex((c) => c.frontier >= n);
      if (i < 0) return null;
      const prev = i > 0 ? cps[i - 1] : { t: 0, frontier: 0 };
      const f = (n - prev.frontier) / Math.max(1, cps[i].frontier - prev.frontier);
      return prev.t + f * (cps[i].t - prev.t);
    })),
  }));
}

// ---------- Auswertung ----------
export function analyze(docs, { playtest = null, churnDays = CHURN_DAYS, minPlayers = MIN_PLAYERS } = {}) {
  const players = buildPlayers(docs);
  const L = [];
  const findings = [];
  const now = Math.max(0, ...docs.map((d) => d.updatedAt ?? 0));
  L.push('# Telemetrie-Auswertung', '');
  if (!players.length) { L.push('Keine Daten.'); return { md: L.join('\n'), findings }; }
  const small = players.length < minPlayers;
  if (small) L.push(`> Nur ${players.length} Spieler: Werte sind Anekdoten, keine Statistik (ab ${minPlayers} aussagekräftiger).`, '');

  // 1. Überblick
  const sess = players.flatMap((p) => p.sessions);
  const ver = {};
  for (const p of players) ver[p.last.appVersion] = (ver[p.last.appVersion] ?? 0) + 1;
  const ret = (day) => {
    const old = players.filter((p) => now - p.first >= day * 86400e3);
    return old.length ? share(old.filter((p) => [...p.days].some((d) => d >= day)).length, old.length) : '–';
  };
  L.push('## Überblick', '');
  L.push(`- Spieler: **${players.length}**, Sitzungen: **${sess.length}** (Ø ${(sess.length / players.length).toFixed(1)} pro Spieler)`);
  L.push(`- Aktive Spielzeit je Sitzung (Median): **${fmtT(median(sess.map((s) => s.activeSec)))}**, je Spieler gesamt (Median): **${fmtT(median(players.map((p) => p.active)))}**`);
  L.push(`- Wiederkehr: Tag 1 ${ret(1)}, Tag 7 ${ret(7)} (nur Spieler, die lange genug dabei sind)`);
  L.push(`- Geräte: ${share(players.filter((p) => p.last.platform === 'touch').length, players.length)} Handy, Rest PC; Versionen: ${Object.entries(ver).map(([v, n]) => `${v} (${n})`).join(', ')}`, '');

  // 2. Fortschritt vs. Ziel und Bots
  const bots = botCurves(playtest);
  L.push('## Fortschritt gegen Zielkurve', '');
  L.push('Zeit = aktiv gespielte Zeit bis zur ersten Zone-abgeschlossen-Meldung, Median über Spieler. Ziel = Zielkurve (aktiv). Optimizer = Bot, spielt aktiv und perfekt (obere Schranke); Casual/Idler laufen in Wanduhrzeit seit Installation.', '');
  const head = ['Gebiet-Ende', 'Spieler', 'Ist (aktiv)', 'Ziel', 'Faktor', 'Ist (Wanduhr)', ...bots.map((b) => b.bot)];
  L.push(`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`);
  const slow = [];
  for (let a = 0; a < REGIONS.length; a++) {
    const n = (a + 1) * ZONES_PER_REGION;
    const who = players.filter((p) => p.reach.has(n));
    const act = median(who.map((p) => p.reach.get(n)[1]));
    const wall = median(who.map((p) => p.reach.get(n)[0]));
    const tgt = targetSec(n);
    const factor = act != null && tgt ? act / tgt : null;
    if (factor != null && who.length >= Math.min(minPlayers, 3) && factor > 1.5) slow.push({ n, factor });
    if (factor != null && who.length >= Math.min(minPlayers, 3) && factor < 0.5) findings.push({ kind: 'zu-leicht', zone: n, text: `${zoneName(n)}: Spieler brauchen nur ${Math.round(factor * 100)} % der Zielzeit (zu leicht oder Abkürzung)` });
    const row = [REGIONS[a].name, `${who.length}/${players.length}`, fmtT(act), fmtT(tgt), factor ? `x${factor.toFixed(1)}` : '–', fmtT(wall), ...bots.map((b) => fmtT(b.timeTo(n)))];
    L.push(`| ${row.join(' | ')} |`);
  }
  for (const s of slow) findings.push({ kind: 'engstelle', zone: s.n, text: `Engstelle: bis ${zoneName(s.n)} brauchen Spieler x${s.factor.toFixed(1)} der Zielzeit` });
  L.push('');

  // 3. Verweildauer pro Zone
  const dwell = [];
  for (let n = 2; n <= ZONES; n++) {
    const d = players.filter((p) => p.reach.has(n) && p.reach.has(n - 1)).map((p) => p.reach.get(n)[1] - p.reach.get(n - 1)[1]).filter((x) => x >= 0);
    if (d.length >= Math.min(minPlayers, 3)) dwell.push({ n, med: median(d), p90: pct(d, 0.9), count: d.length });
  }
  const dMed = median(dwell.map((d) => d.med)) ?? 0;
  const stuck = dwell.filter((d) => d.med > Math.max(3 * dMed, 600)).sort((a, b) => b.med - a.med).slice(0, 8);
  L.push('## Zonen mit langer Verweildauer', '');
  if (stuck.length) {
    L.push('| Zone | Median | P90 | Spieler |', '|---|---|---|---|');
    for (const [i, d] of stuck.entries()) {
      L.push(`| ${zoneName(d.n)} | ${fmtT(d.med)} | ${fmtT(d.p90)} | ${d.count} |`);
      if (i < 3) findings.push({ kind: 'verweildauer', zone: d.n, text: `${zoneName(d.n)}: Spieler bleiben im Median ${fmtT(d.med)} (Ø aller Zonen ${fmtT(dMed)})` });
    }
  } else L.push('Keine auffälligen Zonen.');
  L.push('');

  // 4. Bossniederlagen
  const losses = {};
  for (const p of players) for (const [k, n] of Object.entries(p.bossLosses)) { (losses[k] ??= []).push(n); }
  const lossRows = Object.entries(losses).map(([k, v]) => ({ k, players: v.length, total: sum(v), avg: sum(v) / v.length })).sort((a, b) => b.total - a.total).slice(0, 8);
  L.push('## Bossniederlagen', '');
  if (lossRows.length) {
    L.push('| Zone | Spieler betroffen | Niederlagen | Ø je Spieler |', '|---|---|---|---|');
    for (const r of lossRows) {
      L.push(`| ${r.k} | ${r.players} | ${r.total} | ${r.avg.toFixed(1)} |`);
      if (r.avg >= 3 && r.players >= Math.min(minPlayers, 3)) findings.push({ kind: 'boss-wand', zone: r.k, text: `Boss-Wand bei ${r.k}: ${r.players} Spieler verlieren im Schnitt ${r.avg.toFixed(1)}x` });
    }
  } else L.push('Keine Niederlagen gemeldet.');
  L.push('');

  // 5. Abbruchpunkte
  const gone = players.filter((p) => now - p.lastSeen > churnDays * 86400e3);
  L.push(`## Abbruchpunkte (seit ${churnDays} Tagen keine Sitzung)`, '');
  const churnBy = {};
  for (const p of gone) { const k = p.frontier; churnBy[k] = (churnBy[k] ?? 0) + 1; }
  const reachedAtLeast = (n) => players.filter((p) => p.frontier >= n).length;
  L.push(`Abgesprungen: **${gone.length} von ${players.length}** (${share(gone.length, players.length)}), Median aktive Zeit bis dahin: ${fmtT(median(gone.map((p) => p.active)))}.`, '');
  const churnRows = Object.entries(churnBy).map(([n, c]) => ({ n: Number(n), c, rate: c / Math.max(1, reachedAtLeast(Number(n))) })).sort((a, b) => b.c - a.c).slice(0, 8);
  if (churnRows.length) {
    L.push('| Letzte Zone | Abgesprungen | Anteil der dort Angekommenen |', '|---|---|---|');
    for (const r of churnRows) {
      L.push(`| ${r.n ? zoneName(r.n) : 'Start (noch keine Zone)'} | ${r.c} | ${share(r.c, reachedAtLeast(r.n))} |`);
      if (r.c >= Math.min(minPlayers, 3) && r.rate >= 0.3) findings.push({ kind: 'abbruch', zone: r.n, text: `Abbruchpunkt: ${r.c} Spieler hören bei ${r.n ? zoneName(r.n) : 'den ersten Minuten'} auf (${share(r.c, reachedAtLeast(r.n))})` });
    }
  }
  L.push('');

  // 6. Funktionen
  const feats = [
    ['Sturmbefehl', (p) => p.counters.rallies > 0], ['Versorgungsabwürfe', (p) => p.counters.drops > 0],
    ['Tagesaufträge', (p) => p.counters.daily > 0], ['Expeditionen', (p) => p.features.expeditionStarts > 0],
    ['Auto-Upgrade', (p) => p.features.autoUpgradeOn > 0], ['Zeitdehnung', (p) => p.features.warp > 0],
    ['Fahrzeug gekauft', (p) => p.features.vehicleBought > 0], ['Galaxiekrieg', (p) => p.features.warJoined > 0],
    ['Prestige (Planet aufgegeben)', (p) => p.features.prestige > 0],
  ];
  L.push('## Genutzte Funktionen', '', '| Funktion | Spieler | Anteil | Bei Abgesprungenen |', '|---|---|---|---|');
  const rare = [];
  for (const [name, f] of feats) {
    const users = players.filter(f);
    L.push(`| ${name} | ${users.length} | ${share(users.length, players.length)} | ${share(gone.filter(f).length, gone.length)} |`);
    if (players.length >= minPlayers && users.length / players.length < 0.1) rare.push(name);
  }
  if (rare.length) findings.push({ kind: 'ungenutzt', text: `Unter 10 % Nutzung: ${rare.join(', ')} (Freischaltung noch nicht erreicht oder schwer auffindbar? Gegen Fortschritt prüfen)` });
  L.push('');

  // 6b. Saison / Event (Purge): pro Saison-ID Beteiligung und Verluste, damit jede Runde für die nächste angepasst werden kann
  const seasons = new Map();
  for (const p of players) {
    const e = p.last.end?.season;
    if (!e) continue;
    const row = seasons.get(e.id) ?? { players: 0, withPoints: 0, tiers: [0, 0, 0, 0], waves: 0, bastionH: 0, expect: [] };
    row.players++;
    if (e.points > 0) row.withPoints++;
    row.tiers[Math.min(3, e.tier ?? 0)]++;
    row.waves += p.counters.waves ?? 0;
    row.bastionH += p.counters.bastionH ?? 0;
    row.expect.push(e.expectLoss ?? 0);
    seasons.set(e.id, row);
  }
  const ended = players.map((p) => p.last.end?.season?.last).filter(Boolean);
  if (seasons.size || ended.length) {
    L.push('## Saison und Event', '', '| Saison | Spieler | Mit Beitrag | Stufen 0/1/2/3 | Wellen | Bastion-Std | Median erwartete Verluste |', '|---|---|---|---|---|---|---|');
    for (const [id, r] of [...seasons].sort((a, b) => a[0] - b[0])) {
      L.push(`| ${id} | ${r.players} | ${share(r.withPoints, r.players)} | ${r.tiers.join('/')} | ${r.waves} | ${r.bastionH} | ${median(r.expect)} % |`);
    }
    if (ended.length) {
      const byId = new Map();
      for (const e of ended) byId.set(e.id, [...(byId.get(e.id) ?? []), e]);
      L.push('', '| Beendete Saison | Spieler | Median Beitrag | Median Verlust | Galaxie-Stufe (Median) |', '|---|---|---|---|---|');
      for (const [id, list] of [...byId].sort((a, b) => a[0] - b[0])) {
        L.push(`| ${id} | ${list.length} | ${median(list.map((e) => e.points))} | ${median(list.map((e) => (e.crew ? Math.round((e.fallen / e.crew) * 100) : 0)))} % | ${median(list.map((e) => e.galaxy))} |`);
      }
    }
    L.push('', 'Einstellen: `SEASON_PLAN[id]` in `src/game/season.js` überschreibt für die nächste Saison Verluste, Kontingent, Deckel, Wellen, Bastion, Spenden und Phasenlängen.', '');
  }

  // 7. Teams
  const origin = {}, cls = {};
  for (const p of players) for (const sig of p.last.team ?? []) {
    const [o, c] = sig.split(':');
    origin[o] = (origin[o] ?? 0) + 1;
    cls[c] = (cls[c] ?? 0) + 1;
  }
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ');
  L.push('## Teams (letzte Aufstellung je Spieler)', '', `- Fraktionen (Plätze): ${top(origin) || '–'}`, `- Klassen (Plätze): ${top(cls) || '–'}`, '');

  // Zusammenfassung vorn
  const sumry = ['## Auffällig', '', ...(findings.length ? findings.map((f) => `- ${f.text}`) : ['- Nichts Auffälliges (oder zu wenig Daten).']), ''];
  L.splice(small ? 4 : 2, 0, ...sumry);
  return { md: L.join('\n'), findings };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pt = opt('playtest', fs.existsSync('playtest-report/report.json') ? 'playtest-report/report.json' : null);
  const docs = await loadDocs();
  const { md } = analyze(docs, { playtest: pt === true ? null : pt });
  console.log(md);
  const out = opt('out');
  if (out && out !== true) fs.writeFileSync(out, md);
}
