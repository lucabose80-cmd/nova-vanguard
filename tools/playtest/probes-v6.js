// Proben für Basis und Saison: Basis-Überfälle, Saison/Purge-Randfälle (Flotte und Kompanien).
// Gleiches Format wie probes.js (sections + findings), wird dort angehängt.
import * as G from '../../src/game/engine.js';
import { BOTS } from './bots.js';
import { runOne, SE } from './sim.js';
import { install, restore } from './rng.js';
import { checkState, checkRoundtrip } from './invariants.js';
import * as B from '../../src/game/base.js';
import * as BK from '../../src/game/barracks.js';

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

export function runProbesV6() {
  const out = { sections: [], findings: [] };
  const find = (code, severity, msg) => out.findings.push({ code, severity, msg, count: 1 });
  const base0 = stateAt(8);

  // ---- 2. Basis-Überfälle ----
  {
    const lines = ['| Wachen | Chance (Mittel) | Beute pro Sieg | Verteidiger |', '|---|---|---|---|'];
    const s0 = { ...base0, expeditions: [] };
    const free = () => B.freeCompanies(s0).sort((a, b) => b.level - a.level);
    const tier = B.baseTier(s0);
    const bench = free();
    for (const n of [0, 1, 3, tier.defenders]) {
      const guards = bench.slice(0, n).map((c) => c.id);
      const x = { ...s0, base: { ...(s0.base ?? B.newBase()), guards } };
      const c = B.raidClash(x);
      lines.push(`| ${n} | ${(c.chance * 100).toFixed(0)} % | ${fmt(B.RAID.loot * G.frontierReward(x))} | ${c.defenders} |`);
    }
    lines.push('', '| Spielstand | Basisstufe | Verteidiger | Abwehrchance | Freie Kompanien |', '|---|---|---|---|---|');
    for (const h of [1, 2, 3, 5, 14]) {
      const y = { ...stateAt(h), expeditions: [] };
      const c = B.raidClash(y);
      lines.push(`| ${h} h | ${B.baseTier(y).name} | ${c.defenders}/${B.baseTier(y).defenders} | ${(c.chance * 100).toFixed(0)} % | ${B.freeCompanies(y).length} |`);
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
    // a) Invasion mit Mission unterwegs
    {
      let { s, now } = mk(base0);
      const away = BK.companies(s).slice(0, 2).map((c) => c.id);
      if (away.length) s = B.sendMission(s, 'recon', [away[0]], 4, now);
      const r = SE.purgeTransition(s, { toId: 2, now });
      const left = new Set(BK.companies(r).map((c) => c.id));
      L.push(`- Invasion mit laufender Mission: ${r.base?.guards?.length ?? 0} Wachen-IDs übrig, ${check('mission', r)} (Kompanien ${left.size}/${BK.companies(s).length}, Missionen danach ${(r.expeditions ?? []).length})`);
      if (r.base?.guards?.some((id) => !left.has(id))) find('purge-guard-ghost', 'hart', 'Nach der Invasion verweist die Basis auf gefallene Wachen');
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
      L.push(`- 70 Tage offline: Saison ${SE.getSeason(s).id} → ${id}, Kompanien ${BK.companies(a.state).length}, Archiv ${a.state.account.seasons.length} Einträge ${check('lang-offline', a.state)}`);
      const r = G.simulateOffline({ ...a.state, lastTick: now }, 70 * 86400);
      L.push(`  - danach 70 Tage Offline-Fortschritt auf dem Stand nach dem Purge: Credits ${fmt(a.state.credits)} → ${fmt(r.state.credits)}, Abschüsse ${r.summary.kills}`);
      if (id < 3) find('purge-skip', 'Balancing', `70 Tage offline: nur Saison ${id} erreicht, Saisonplan hängt der Uhr hinterher`);
    }
    // d) Winziger Verband: eine oder zwei Kompanien
    {
      let { s, now } = mk(base0, 31);
      const cs = BK.companies(s);
      const keep = (n) => ({ ...s, barracks: { ...s.barracks, companies: cs.slice(0, n) }, expeditions: [], war: s.war && { ...s.war, garrisons: {} }, base: undefined });
      const r = SE.purgeTransition(keep(1), { toId: 2, now });
      L.push(`- Verband aus 1 Kompanie: ${check('tiny', r)} (überlebt: ${BK.companies(r).length})`);
      const r2 = SE.purgeTransition(keep(2), { toId: 2, now });
      L.push(`- Verband aus 2 Kompanien: überleben ${BK.companies(r2).length}, ${check('two', r2)}`);
    }
    // e) Ganze Saison ohne Beitrag: Verluste
    {
      let { s, now } = mk(base0, 22);
      const none = SE.purgeTransition(s, { toId: 2, now });
      const before = BK.companies(base0).length;
      L.push(`- Invasion ohne jeden Beitrag: ${BK.companies(none).length}/${before} Kompanien überleben, Credits ${fmt(none.credits)}, Kreuzer Stufe ${none.flagship?.guns}`);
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
