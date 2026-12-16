// Proben für die Systeme ab 0.9.44: Fahrzeug-Vergleich, Basis-Überfälle, Saison/Purge-Randfälle.
// Gleiches Format wie probes.js (sections + findings), wird dort angehängt.
import * as G from '../../src/game/engine.js';
import { VEHICLES } from '../../src/game/data.js';
import { BOTS, scout } from './bots.js';
import { runOne, SE } from './sim.js';
import { install, restore } from './rng.js';
import { checkState, checkRoundtrip } from './invariants.js';
import * as B from '../../src/game/base.js';

const fmt = (n) => {
  const a = Math.abs(n);
  if (a >= 1e12) return (n / 1e12).toFixed(2) + ' Bio';
  if (a >= 1e9) return (n / 1e9).toFixed(2) + ' Mrd';
  if (a >= 1e6) return (n / 1e6).toFixed(2) + ' Mio';
  if (a >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n));
};

function stateAt(hours, seed = 1, bot = 'optimizer') {
  const run = runOne(BOTS[bot], seed, { hours, dt: 0.5 });
  restore();
  return run.finalState;
}

function advance(state, sec, dt = 0.25, seed = 5) {
  install(seed);
  let s = state;
  let credits = 0, kills = 0;
  for (let t = 0; t < sec; t += dt) {
    const r = (G.tickSteps ?? G.tick)(s, dt, Math.random);
    s = r.state; credits += r.events.credits; kills += r.events.kills;
  }
  restore();
  return { s, credits, kills };
}

// Schwelle für 'zu stark': Stufe 10 kostet viel und soll sich lohnen; Platz-Fahrzeuge (+1 Figur) liegen bewusst höher.
const STRONG_VEHICLE = 2;

export function runProbesV6() {
  const out = { sections: [], findings: [] };
  const find = (code, severity, msg) => out.findings.push({ code, severity, msg, count: 1 });
  const base0 = stateAt(8);
  const early = stateAt(3);

  // ---- 1. Fahrzeug-Vergleich (alle Typen, Stufe 1 und 10) ----
  {
    // Zone 5 im ersten Gebiet ist Bossfrei, Teams stehen dort auf Auto-Weiter AUS, damit nur das Fahrzeug zählt
    let s = { ...early, expeditions: [], autoAdvance: false, rally: { left: 0, cooldown: 1e9 }, drop: { in: 1e9, left: 0 } };
    s = { ...s, war: s.war && { ...s.war, garrisons: {} } };
    const owned = Object.fromEntries(Object.keys(VEHICLES).map((id) => [id, 1]));
    const withVeh = (lvl, id) => {
      const vehicles = { owned: Object.fromEntries(Object.keys(VEHICLES).map((k) => [k, lvl])), active: id };
      let x = { ...s, vehicles };
      x = { ...x, team: G.fitTeam(x) };
      x = { ...x, battle: { ...x.battle, teamHp: G.teamStats(x).hp } };
      return x;
    };
    const bossZone = (x) => {
      const z = G.currentZone(x);
      return z.boss ? x : x;
    };
    const rows = [];
    const resBy = {};
    const sets = [['3 h', early], ['8 h', base0]];
    for (const [label, st0] of sets) {
      let s0 = { ...st0, expeditions: [], autoAdvance: false, rally: { left: 0, cooldown: 1e9 }, drop: { in: 1e9, left: 0 } };
      s0 = { ...s0, war: s0.war && { ...s0.war, garrisons: {} } };
      // Mehrere Zonen hinter der Front messen: an der Grenze entscheidet 1 Abschuss pro 5 Min. (Rauschen, Faktor 8-10),
      // beim üblichen Farmen zählt das Einkommen. Sonst schlugen Fahrzeuge scheinbar um ein Vielfaches durch.
      const loc = s0.location;
      if (loc?.zoneIndex > 4) s0 = G.travel(s0, loc.planet, loc.region, loc.zoneIndex - 3);
      const withV = (lvl, id) => {
        const vehicles = { owned: Object.fromEntries(Object.keys(VEHICLES).map((k) => [k, lvl])), active: id };
        let x = { ...s0, vehicles };
        x = { ...x, team: G.fitTeam(x) };
        return { ...x, battle: { ...x.battle, teamHp: G.teamStats(x).hp } };
      };
      for (const lvl of [1, 10]) {
        const none = advance(withV(lvl, null), 300);
        for (const id of Object.keys(VEHICLES)) {
          const x = withV(lvl, id);
          const a = advance(x, 300);
          const b = scout(x, { boss: true, maxSec: 400 });
          // Ohne Fahrzeug 0 Abschüsse: Verhältnis sinnlos (Teiler ~0), nicht als Ausreißer melden
          const inc = none.kills < 1 ? 1 : a.credits / Math.max(1, none.credits);
          (resBy[`${id}#${lvl}`] ??= []).push({ label, inc, win: b.win });
          rows.push(`| ${VEHICLES[id].name} | ${label} | ${lvl} | ${fmt(VEHICLES[id].cost)} | ${inc.toFixed(2)} | ${a.kills}/${none.kills} | ${b.win ? b.time.toFixed(0) + ' s' : 'Boss hält'} | ${x.team.length} |`);
          for (const v of checkState(a.s)) find(`veh-${id}-${v.code}`, 'hart', `Fahrzeug ${id}: ${v.msg}`);
        }
      }
    }
    out.sections.push({
      title: 'Fahrzeuge im Vergleich (5 Min. Kampf in der vordersten Zone, Einkommen relativ zu „kein Fahrzeug“; Abschüsse mit/ohne)',
      md: '| Fahrzeug | Stand | Stufe | Preis | Einkommen × | Abschüsse | Boss-Zeit | Trupp |\n|---|---|---|---|---|---|---|---|\n' + rows.join('\n'),
    });
    // Ausreißer nur melden, wenn sie in beiden Spielständen auftreten (Kampfausgang schwankt)
    for (const id of Object.keys(VEHICLES)) {
      const r10 = resBy[`${id}#10`];
      if (!VEHICLES[id].slots?.ground && !VEHICLES[id].slots?.air && r10.every((r) => r.inc >= STRONG_VEHICLE)) find(`veh-strong-${id}`, 'Balancing', `Fahrzeug ${VEHICLES[id].name} (Stufe 10) bringt in beiden Spielständen ≥2× Einkommen (${r10.map((r) => r.label + ': ' + r.inc.toFixed(2)).join(', ')})`);
      if (r10.every((r) => r.inc < 0.95)) find(`veh-weak-${id}`, 'Balancing', `Fahrzeug ${VEHICLES[id].name} (Stufe 10) senkt in beiden Spielständen das Einkommen unter das ohne Fahrzeug (${r10.map((r) => r.label + ': ' + r.inc.toFixed(2)).join(', ')})`);
    }
  }

  // ---- 2. Basis-Überfälle ----
  {
    const lines = ['| Wachen | Chance (Mittel) | Beute pro Sieg | Verteidiger |', '|---|---|---|---|'];
    const s0 = { ...base0, expeditions: [] };
    const tier = B.baseTier(s0);
    const bench = s0.roster.filter((c) => B.atBase(s0, c.id)).sort((a, b) => b.level - a.level);
    for (const n of [0, 1, 3, tier.defenders]) {
      const guards = bench.slice(0, n).map((c) => c.id);
      const x = { ...s0, base: { ...(s0.base ?? B.newBase()), guards } };
      const c = B.raidClash(x);
      lines.push(`| ${n} | ${(c.chance * 100).toFixed(0)} % | ${fmt(B.RAID.loot * G.frontierReward(x))} | ${c.defenders} |`);
    }
    lines.push('', '| Spielstand | Basisstufe | Verteidiger | Abwehrchance | Bank-Figuren |', '|---|---|---|---|---|');
    for (const h of [1, 2, 3, 5, 14]) {
      const y = { ...stateAt(h), expeditions: [] };
      const c = B.raidClash(y);
      lines.push(`| ${h} h | ${B.baseTier(y).name} | ${c.defenders}/${B.baseTier(y).defenders} | ${(c.chance * 100).toFixed(0)} % | ${y.roster.filter((x) => B.atBase(y, x.id)).length} |`);
      if (B.raidsActive(y) && c.chance > 0.97) find(`raid-trivial-${h}`, 'Balancing', `Überfälle bei ${h} h Spielzeit praktisch ungefährlich (Abwehr ${(c.chance * 100).toFixed(0)} %)`);
    }
    // 7 Tage Überfälle ohne Eingreifen: Beute gegen Kampfeinkommen
    const x = { ...s0, base: { ...(s0.base ?? B.newBase()), guards: bench.slice(0, tier.defenders).map((c) => c.id) } };
    install(9);
    let st = x, won = 0, lost = 0, loot = 0;
    for (let i = 0; i < 42; i++) {
      const r = B.advanceBase(st, B.RAID.interval, Math.random);
      st = r.state;
      if (r.raid) { r.raid.won ? won++ : lost++; loot += r.raid.loot; }
    }
    restore();
    const income = advance(x, 600).credits * 6 * 24 * 7;
    lines.push('', `- 7 Tage mit voller Wache: ${won} abgewehrt, ${lost} verloren, Beute ${fmt(loot)} (Kampfeinkommen der Woche ≈ ${fmt(income)}, Beute ${(100 * loot / Math.max(1, income)).toFixed(2)} %).`);
    if (loot > income * 0.15) find('raid-loot-high', 'Balancing', `Überfall-Beute ist ${(100 * loot / income).toFixed(0)} % des Kampfeinkommens`);
    if (lost > won) find('raid-lost-more', 'Balancing', `Volle Wache verliert mehr Überfälle (${lost}) als sie abwehrt (${won})`);
    out.sections.push({ title: 'Basis-Überfälle (Spielstand nach 8 h)', md: lines.join('\n') });
  }

  // ---- 3. Saison/Purge: Randfälle ----
  if (SE) {
    const L = [];
    const day = 86400e3;
    const mk = (s0, dayN = 22) => {
      const now = 5e12;
      const skew = SE.seasonStart(1) + dayN * day - now;
      return { s: { ...s0, lastTick: now, season: { ...SE.getSeason(s0), skew, lastSettle: now } }, now };
    };
    const check = (label, st) => {
      const v = [...checkState(st), ...checkRoundtrip(st)];
      for (const x of v) find(`purge-${label}-${x.code}`, 'hart', `${label}: ${x.msg}`);
      return v.length ? `✗ ${v.map((x) => x.code).join(',')}` : '✓';
    };
    // a) Purge mit Mission, Garnison, Fahrzeug unterwegs
    {
      let { s, now } = mk(base0);
      const away = s.roster.filter((c) => !s.team.includes(c.id)).slice(0, 2).map((c) => c.id);
      if (away.length) s = B.sendMission(s, 'recon', [away[0]], 4, now);
      const r = SE.purgeTransition(s, { toId: 2, now });
      L.push(`- Purge mit laufender Mission: ${r.base?.guards?.length ?? 0} Wachen-IDs übrig, ${check('mission', r)} (Besatzung ${r.roster.length}/${s.roster.length}, Missionen danach ${(r.expeditions ?? []).length})`);
      if (r.base?.guards?.some((id) => !r.roster.some((c) => c.id === id))) find('purge-guard-ghost', 'hart', 'Nach dem Purge verweist die Basis auf gefallene Wachen');
    }
    // b) Zweimal prüfen: kein zweiter Purge
    {
      let { s, now } = mk(base0, 31);
      const a = SE.checkSeason(s, now);
      const b = SE.checkSeason(a.state, now);
      L.push(`- Doppelte Prüfung: erster ${a.purged ? 'Purge ✓' : 'kein Purge ✗'}, zweiter ${b.purged ? 'Purge ✗' : 'nichts ✓'}`);
      if (!a.purged || b.purged) find('purge-idempotent', 'hart', 'checkSeason löst Purge nicht genau einmal aus');
    }
    // c) Mehrere Saisons verpasst (offline über 70 Tage)
    {
      let { s, now } = mk(base0, 22);
      const later = now + 70 * day;
      const a = SE.checkSeason(s, later);
      const id = a.state.season.id;
      L.push(`- 70 Tage offline: Saison ${SE.getSeason(s).id} → ${id}, Besatzung ${a.state.roster.length}, Archiv ${a.state.account.seasons.length} Einträge ${check('lang-offline', a.state)}`);
      const r = G.simulateOffline({ ...a.state, lastTick: now }, 70 * 86400);
      L.push(`  - danach 70 Tage Offline-Fortschritt auf dem Stand nach dem Purge: Credits ${fmt(a.state.credits)} → ${fmt(r.state.credits)}, Abschüsse ${r.summary.kills}`);
      if (id < 3) find('purge-skip', 'Balancing', `70 Tage offline: nur Saison ${id} erreicht, Saisonplan hängt der Uhr hinterher`);
    }
    // d) Winziger Kader
    {
      let { s, now } = mk(base0, 31);
      const one = s.roster[0];
      const tiny = { ...s, roster: [one], team: [one.id], expeditions: [], war: s.war && { ...s.war, garrisons: {} }, base: undefined };
      const r = SE.purgeTransition(tiny, { toId: 2, now });
      L.push(`- Kader aus 1 Figur: ${check('tiny', r)} (überlebt: ${r.roster.length})`);
      const two = { ...tiny, roster: s.roster.slice(0, 2), team: [s.roster[0].id] };
      const r2 = SE.purgeTransition(two, { toId: 2, now });
      L.push(`- Kader aus 2 Figuren: überleben ${r2.roster.length}, ${check('two', r2)}`);
    }
    // e) Ganze Saison ohne Beitrag vs. Beitrag: Verluste und Zeit bis Wiederaufbau (aus Saison-Bots)
    {
      let { s, now } = mk(base0, 22);
      const lost = (st) => 1 - st.roster.length / Math.max(1, base0.roster.length);
      const none = SE.purgeTransition(s, { toId: 2, now });
      L.push(`- Purge ohne jeden Beitrag: ${none.roster.length}/${base0.roster.length} überleben (${(100 * lost(none)).toFixed(0)} % Verlust), Credits ${fmt(none.credits)}, Level-Max ${Math.max(...none.roster.map((c) => c.level))}`);
    }
    // f) Dev-Sprung mitten im Finale + Wellen
    {
      let { s, now } = mk(base0, 27.5);
      const w = SE.waveStatus(s, now);
      L.push(`- Finale (Tag 27,5): Phase ${SE.phaseAt(s, now).id}, Welle möglich: ${w.ok}, PvP offen: ${SE.pvpOpen(s, now)}`);
      if (SE.pvpOpen(s, now)) find('finale-pvp', 'hart', 'Im Finale ist PvP noch offen');
      // 20 Wellen an einem Tag: Limit greift?
      let t = now, pts0 = s.season.points ?? 0;
      for (let i = 0; i < 40; i++) { t += 16e3; s = SE.fightWave(s, Math.random, t).state; }
      const gained = (s.season.points ?? 0) - pts0;
      L.push(`- 40 Wellen innerhalb eines Tages: +${gained.toFixed(0)} Punkte (Tageslimit ${SE.SEASON.defense.waveMax ?? '–'})`);
      if (!SE.SEASON.defense.waveMax && gained > 80) find('wave-spam', 'Balancing', `Wellen ohne Tageslimit: 40 Wellen bringen +${gained.toFixed(0)} Punkte (Stufenpunkte 120/350/750)`);
    }
    out.sections.push({ title: 'Saison/Purge: Randfälle (Spielstand nach 8 h)', md: L.join('\n') });
  }
  return out;
}
