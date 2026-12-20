// Gezielte Proben für Wechselwirkungen, die ein normaler Bot-Lauf nicht von selbst zeigt:
// Zeitdehnung gegen echte Zeit, Doppel-Abholungen, Schrittweiten-Unabhängigkeit. Jede Probe liefert Tabellenzeilen für den Bericht
// und optional Befunde (gleiches Format wie die Bot-Läufe).
import * as G from '../../src/game/engine.js';
import { BOTS } from './bots.js';
import { runOne, W, WD } from './sim.js';
const WD_JUMPS = WD?.JUMPS;
import { install, restore } from './rng.js';
import { claimDaily, dailyList, syncDaily } from '../../src/game/daily.js';
import { runProbesV6 } from './probes-v6.js';
import * as BK from '../../src/game/barracks.js';
import { sendMission, claimExpedition, expStatus, freeCompanies, suggestCrew, missionBlock } from '../../src/game/base.js';

const fmt = (n) => {
  const a = Math.abs(n);
  if (a >= 1e12) return (n / 1e12).toFixed(2) + ' Bio';
  if (a >= 1e9) return (n / 1e9).toFixed(2) + ' Mrd';
  if (a >= 1e6) return (n / 1e6).toFixed(2) + ' Mio';
  if (a >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n));
};

/** Spielstand eines Optimierers nach `hours` Spielstunden (Bot-Lauf, reproduzierbar). */
function stateAt(hours, seed = 1, bot = 'optimizer') {
  const run = runOne(BOTS[bot], seed, { hours, dt: 0.5 });
  restore();
  return { state: run.finalState, now: hours * 3600 * 1000 };
}

/** Läuft sec Sekunden im Kampf, ohne Bot-Aktionen. */
function advance(state, sec, dt = 0.25, seed = 5) {
  install(seed);
  let s = state;
  let credits = 0, kills = 0;
  for (let t = 0; t < sec; t += dt) {
    const r = (G.tickSteps ?? G.tick)(s, dt, Math.random); // wie die App: lange Schritte werden geteilt
    s = r.state;
    credits += r.events.credits;
    kills += r.events.kills;
  }
  restore();
  return { s, credits, kills };
}

const withSkills = (s, skills) => ({ ...s, command: { ...(s.command ?? W.newCommand()), skills: { ...(s.command?.skills ?? {}), ...skills } } });
const ready = (s) => ({ ...s, battle: { ...s.battle, teamHp: G.teamStats(s).hp } });

export function runProbes() {
  const out = { sections: [], findings: [] };
  const find = (code, severity, msg) => out.findings.push({ code, severity, msg, count: 1 });
  const { state: mid0 } = stateAt(6);
  // Missionen/Garnisonen des Bots entfernen, damit die Proben die Kompanien frei sehen
  const mid = { ...mid0, expeditions: [], war: mid0.war && { ...mid0.war, garrisons: {} } };

  // ---- 1. Zeitdehnung gegen echte Zeit ----
  {
    const base = withSkills(ready({ ...mid, rally: { left: 0, cooldown: 600 }, drop: { in: 600, left: 0 }, autoAdvance: false }), { timewarp: 2 });
    const rows = [];
    const ref = advance({ ...base, warp: 1 }, 600);
    for (const f of [1, 2, 4]) {
      const r = advance({ ...base, warp: f }, 600);
      const incomeRatio = r.credits / Math.max(1, ref.credits);
      const killsRatio = r.kills / Math.max(1, ref.kills);
      rows.push(`| x${f} | ${fmt(r.credits)} | ${r.kills} | ${incomeRatio.toFixed(2)} | ${(600 - r.s.rally.cooldown).toFixed(0)} s | ${(600 - r.s.drop.in).toFixed(0)} s |`);
      if (Math.abs(600 - r.s.rally.cooldown - 600) > 1 && r.s.rally.cooldown > 0) find('warp-rally-clock', 'hart', `Zeitdehnung x${f} verändert den Sturmbefehl-Abklingtimer (${(600 - r.s.rally.cooldown).toFixed(0)} s statt 600 s)`);
      if (r.s.drop.in !== undefined && r.s.drop.left === 0 && Math.abs(600 - r.s.drop.in - 600) > 1) find('warp-drop-clock', 'hart', `Zeitdehnung x${f} verändert den Abwurf-Timer`);
      if (incomeRatio > f * 1.1) find(`warp-income-${f}`, 'Balancing', `Zeitdehnung x${f} bringt ${incomeRatio.toFixed(2)}× Einkommen (mehr als der Faktor)`);
    }
    const off = G.simulateOffline({ ...base, warp: 4 }, 600);
    const offRatio = off.summary.credits / Math.max(1, ref.credits);
    rows.push(`| offline (trotz x4) | ${fmt(off.summary.credits)} | ${off.summary.kills} | ${offRatio.toFixed(2)} | – | – |`);
    if (offRatio < 0.7) find('offline-quantization', 'Balancing', `Offline-Einkommen ist nur ${(offRatio * 100).toFixed(0)} % des Online-Einkommens x1 statt ${G.OFFLINE_RATE * 100} %: Offline läuft in 1-s-Schritten, pro Schritt höchstens ein Abschuss, plus Spawn-Wartezeit (kürzere Schritte würden ~30 % mehr bringen)`);
    if (offRatio > 0.9) find('warp-offline', 'hart', `Offline-Einkommen ist ${offRatio.toFixed(2)}× des Online-Einkommens x1 (erwartet 0,75): Zeitdehnung wirkt offline`);
    out.sections.push({ title: 'Zeitdehnung gegen echte Zeit (10 Min. Kampf, Spielstand nach 6 h)', md: ['| Faktor | Credits | Abschüsse | Einkommen vs. x1 | Sturmbefehl-Zeit | Abwurf-Zeit |', '|---|---|---|---|---|---|', ...rows].join('\n') });
  }

  // ---- 2. Schrittweiten-Unabhängigkeit ----
  {
    const base = ready(withSkills({ ...mid, autoAdvance: false, rally: { left: 0, cooldown: 1e9 }, drop: { in: 1e9, left: 0 } }, { timewarp: 2 }));
    const rows = [];
    let lo = Infinity, hi = 0;
    for (const warp of [1, 4]) for (const dt of [0.1, 0.5, 1, 2]) {
      const r = advance({ ...base, warp }, 3600, dt);
      rows.push(`| x${warp} | ${dt} s | ${fmt(r.credits)} | ${r.kills} |`);
      if (warp === 1) { lo = Math.min(lo, r.credits); hi = Math.max(hi, r.credits); }
    }
    if (hi / Math.max(1, lo) > 1.2) find('tick-dt', 'Balancing', `Einkommen hängt von der Schrittweite ab (${fmt(lo)} bis ${fmt(hi)} in 1 h): schnelle Handys/Tab-Wechsel verändern den Fortschritt`);
    out.sections.push({ title: 'Schrittweite: Einkommen in 1 Std. bei verschiedenen Tick-Längen', md: ['| Zeitdehnung | Schritt | Credits | Abschüsse |', '|---|---|---|---|', ...rows].join('\n') });
  }

  // ---- 3. Doppel-Abholungen und Uhr ----
  {
    const lines = [];
    let s = ready({ ...mid });
    const now = 1000 * 3600 * 24 * 50;
    s = syncDaily({ ...s, lastTick: now }, now);
    // Auftrag abholen, ohne dass er fertig ist
    const before = s.credits;
    const early = claimDaily(s, 0);
    lines.push(`- Tagesauftrag vor Fertigstellung abholen: ${early === s ? 'abgelehnt ✓' : 'ANGENOMMEN ✗'}`);
    if (early !== s) find('daily-early-claim', 'hart', 'Tagesauftrag lässt sich vor Fertigstellung abholen');
    // Abwurf doppelt
    const dropped = { ...s, drop: { in: 0, left: 20 } };
    const d1 = G.claimDrop(dropped);
    const d2 = G.claimDrop(d1);
    lines.push(`- Abwurf doppelt abholen: ${d2.credits === d1.credits ? 'zweites Mal abgelehnt ✓' : 'DOPPELT ✗'}`);
    if (d2.credits !== d1.credits) find('drop-double', 'hart', 'Versorgungsabwurf lässt sich doppelt abholen');
    // Mission doppelt
    const crew = suggestCrew(s, 'recon');
    if (crew.length && !missionBlock(s, 'recon', crew)) {
      const sent = sendMission(s, 'recon', crew, 1, now);
      const again = sendMission(sent, 'recon', crew, 1, now);
      lines.push(`- Dieselbe Kompanie zweimal losschicken: ${again === sent ? 'abgelehnt ✓' : 'ANGENOMMEN ✗'}`);
      if (again !== sent) find('exp-double-send', 'hart', 'Dieselbe Kompanie lässt sich auf zwei Missionen schicken');
      const c1 = claimExpedition(sent, 0, now + 3600e3 + 1);
      const c2 = claimExpedition(c1, 0, now + 3600e3 + 1);
      lines.push(`- Mission doppelt abholen: ${c2.credits === c1.credits ? 'zweites Mal ins Leere ✓' : 'DOPPELT ✗'}`);
      if (c2.credits !== c1.credits) find('exp-double-claim', 'hart', 'Mission lässt sich doppelt abholen');
      const dismissed = BK.dismissCompany(sent, crew[0]);
      lines.push(`- Kompanie auf Mission entlassen: ${dismissed === sent ? 'abgelehnt ✓' : 'ENTLASSEN ✗'}`);
      if (dismissed !== sent) find('exp-dismiss', 'hart', 'Kompanie auf Mission lässt sich entlassen (Belohnung geht verloren/Geisterkompanie)');
      const back = expStatus(sent, now - 5 * 3600e3)[0];
      lines.push(`- Uhr zurückgestellt (−5 h): Mission zeigt ${(back.left / 3600).toFixed(1)} Std. Rest, Fortschritt ${(back.progress * 100).toFixed(0)} %`);
      if (back.progress < 0) find('exp-clock-back', 'UX', `Uhr zurückgestellt: Missions-Fortschritt ist negativ (${(back.progress * 100).toFixed(0)} %), Restzeit länger als die Dauer`);
    } else lines.push('- Keine freie Kompanie für die Mission-Proben');
    out.sections.push({ title: 'Doppel-Abholungen und Gerätezeit', md: lines.join('\n') });
  }
  const v6 = runProbesV6();
  out.sections.push(...v6.sections);
  out.findings.push(...v6.findings);
  return out;
}
