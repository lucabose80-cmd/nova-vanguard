// Gezielte Proben für Wechselwirkungen, die ein normaler Bot-Lauf nicht von selbst zeigt:
// Zeitdehnung gegen echte Zeit, Auto-Upgrade gegen andere Käufe, Expeditionen gegen Kampfeinkommen,
// Doppel-Abholungen, Schrittweiten-Unabhängigkeit. Jede Probe liefert Tabellenzeilen für den Bericht
// und optional Befunde (gleiches Format wie die Bot-Läufe).
import * as G from '../../src/game/engine.js';
import { BOTS } from './bots.js';
import { runOne, W, WD } from './sim.js';
const WD_JUMPS = WD?.JUMPS;
import { install, restore } from './rng.js';
import { claimDaily, dailyList, syncDaily } from '../../src/game/daily.js';
import { runProbesV6 } from './probes-v6.js';
import { sendExpedition, canSendExpedition, claimExpedition, expStatus, expReward, EXP_OPTIONS, EXP_SLOTS } from '../../src/game/expedition.js';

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
  // Expeditionen/Garnisonen des Bots entfernen, damit die Proben die Bank frei sehen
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

  // ---- 2. Auto-Upgrade gegen andere Käufe ----
  {
    const base = ready(withSkills({ ...mid, autoAdvance: false, rally: { left: 0, cooldown: 1e9 } }, { autopilot: 1 }));
    const manual = { ...base, autoUpgrade: false };
    const auto = { ...base, autoUpgrade: true };
    // Handarbeit: alles Guthaben ins günstigste Teammitglied (wie spendOnUpgrades, 100 %)
    const spendAll = (s) => {
      for (let g = 0; g < 400; g++) {
        const c = G.teamMembers(s).reduce((a, b) => (G.upgradeCost(a) <= G.upgradeCost(b) ? a : b));
        if (s.credits < G.upgradeCost(c)) break;
        s = G.upgrade(s, c.id, 1);
      }
      return s;
    };
    let m = manual, a = auto;
    let peakAuto = 0, peakManual = 0;
    install(9);
    const steps = 2 * 3600 / 0.5;
    for (let i = 0; i < steps; i++) {
      m = G.tick(m, 0.5, Math.random).state;
      a = G.tick(a, 0.5, Math.random).state;
      if (i % 20 === 0) { m = spendAll(m); }
      peakAuto = Math.max(peakAuto, a.credits);
    }
    restore();
    const lv = (s) => G.teamMembers(s).reduce((x, c) => x + c.level, 0);
    const cheapestUp = Math.min(...G.teamMembers(a).map((c) => G.upgradeCost(c)));
    const offers = (a.market?.offers ?? []).filter(Boolean).map((o) => G.offerPrice(a, o));
    const gate = W?.gateCost ? Math.min(...Object.keys((WD_JUMPS ?? {})).map((j) => W.gateCost(j))) : null;
    const gates = W?.gateCost && WD_JUMPS ? Object.keys(WD_JUMPS).map((j) => W.gateCost(j)) : [];
    const veh = G.activeVehicle(a);
    const vehUp = veh ? G.vehicleUpgradeCost(veh.id, veh.level) : null;
    const rows = [
      `| Teamlevel-Summe nach 2 h | ${lv(m)} (von Hand, alle 10 s) | ${lv(a)} (Auto-Upgrade) | ${(lv(a) / lv(m)).toFixed(3)} |`,
      `| Höchstes Guthaben mit Auto-Upgrade | ${fmt(peakAuto)} | günstigstes Upgrade ${fmt(cheapestUp)} | ${(peakAuto / cheapestUp).toFixed(2)}× |`,
      `| Günstigster Rekrut im Markt | ${offers.length ? fmt(Math.min(...offers)) : '–'} | erreichbar: ${offers.length && peakAuto >= Math.min(...offers) ? 'ja' : 'nein'} | |`,
      `| Sprungtor (günstigstes) | ${gates.length ? fmt(Math.min(...gates)) : '–'} | erreichbar: ${gates.length && peakAuto >= Math.min(...gates) ? 'ja' : 'nein'} | |`,
      `| Fahrzeug-Upgrade | ${vehUp ? fmt(vehUp) : '–'} | erreichbar: ${vehUp && peakAuto >= vehUp ? 'ja' : 'nein'} | |`,
    ];
    if (lv(a) / lv(m) < 0.97) find('autoupgrade-slow', 'Balancing', `Auto-Upgrade bringt nach 2 h ${((1 - lv(a) / lv(m)) * 100).toFixed(1)} % weniger Level als Handarbeit (20 % Rücklage bleiben liegen)`);
    if (offers.length && peakAuto < Math.min(...offers)) find('autoupgrade-starves-market', 'UX', `Mit Auto-Upgrade erreicht das Guthaben nie den Preis des günstigsten Rekruten (${fmt(Math.min(...offers))}), Anwerben ist nur nach Ausschalten möglich`);
    if (vehUp && peakAuto < vehUp) find('autoupgrade-starves-vehicle', 'UX', `Mit Auto-Upgrade bleibt das Guthaben unter den Kosten fürs nächste Fahrzeug-Upgrade (${fmt(vehUp)}), Fahrzeuge lassen sich nur nach Ausschalten aufrüsten`);
    out.sections.push({ title: 'Auto-Upgrade gegen Handarbeit und andere Käufe (2 h, Spielstand nach 6 h)', md: ['| Messwert | Wert | Vergleich | Verhältnis |', '|---|---|---|---|', ...rows].join('\n') });
  }

  // ---- 3. Expeditionen gegen Kampfeinkommen ----
  {
    const base = ready({ ...mid, autoAdvance: false, rally: { left: 0, cooldown: 1e9 }, drop: { in: 1e9, left: 0 } });
    const online = advance(base, 3600);
    const offline = G.simulateOffline(base, 3600).summary;
    const bench = base.roster.filter((c) => canSendExpedition(base, c.id)).sort((x, y) => y.level - x.level).slice(0, EXP_SLOTS);
    const rows = [];
    for (const opt of EXP_OPTIONS) {
      const perHour = bench.reduce((a, c) => a + expReward(base, c.id, opt.hours) / opt.hours, 0);
      rows.push(`| ${opt.label} | ${fmt(perHour)} | ${(perHour / online.credits).toFixed(2)}× | ${(perHour / Math.max(1, offline.credits)).toFixed(2)}× |`);
      if (opt.hours === 8 && perHour / Math.max(1, offline.credits) > 0.5) find('expedition-strong', 'Balancing', `Expeditionen (8 Std., ${bench.length} Figuren) bringen ${(perHour / offline.credits * 100).toFixed(0)} % des Offline-Kampfeinkommens des Trupps (Ziel laut Code: deutlich darunter)`);
    }
    out.sections.push({ title: `Expeditionen gegen Kampfeinkommen (${bench.length} Bank-Figuren, Level ${bench.map((c) => c.level).join('/')}, Spielstand nach 6 h)`, md: [`Kampf online x1: ${fmt(online.credits)} Credits/h, offline: ${fmt(offline.credits)} Credits/h`, '', '| Dauer | Expeditionen pro Stunde (alle Plätze) | vs. Kampf online | vs. Kampf offline |', '|---|---|---|---|', ...rows].join('\n') });
  }

  // ---- 4. Schrittweiten-Unabhängigkeit ----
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

  // ---- 5. Doppel-Abholungen und Uhr ----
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
    // Expedition doppelt
    const c = s.roster.find((x) => canSendExpedition(s, x.id));
    if (c) {
      const sent = sendExpedition(s, c.id, 1, now);
      const again = sendExpedition(sent, c.id, 1, now);
      lines.push(`- Dieselbe Figur zweimal losschicken: ${again === sent ? 'abgelehnt ✓' : 'ANGENOMMEN ✗'}`);
      if (again !== sent) find('exp-double-send', 'hart', 'Dieselbe Figur lässt sich auf zwei Expeditionen schicken');
      const c1 = claimExpedition(sent, 0, now + 3600e3 + 1);
      const c2 = claimExpedition(c1, 0, now + 3600e3 + 1);
      lines.push(`- Expedition doppelt abholen: ${c2.credits === c1.credits ? 'zweites Mal ins Leere ✓' : 'DOPPELT ✗'}`);
      if (c2.credits !== c1.credits) find('exp-double-claim', 'hart', 'Expedition lässt sich doppelt abholen');
      const dismissed = G.dismiss(sent, c.id);
      lines.push(`- Figur auf Expedition entlassen: ${dismissed === sent ? 'abgelehnt ✓' : 'ENTLASSEN ✗'}`);
      if (dismissed !== sent) find('exp-dismiss', 'hart', 'Figur auf Expedition lässt sich entlassen (Belohnung geht verloren/Geisterfigur)');
      const back = expStatus(sent, now - 5 * 3600e3)[0];
      lines.push(`- Uhr zurückgestellt (−5 h): Expedition zeigt ${(back.left / 3600).toFixed(1)} Std. Rest, Fortschritt ${(back.progress * 100).toFixed(0)} %${back.progress < 0 ? ' ✗ negativ' : ''}`);
      if (back.progress < 0) find('exp-clock-back', 'UX', `Uhr zurückgestellt: Expeditions-Fortschritt ist negativ (${(back.progress * 100).toFixed(0)} %), Restzeit länger als die Dauer`);
      const fwd = claimExpedition(sent, 0, now + 365 * 24 * 3600e3);
      lines.push(`- Uhr ein Jahr vorgestellt: Expedition sofort abholbar (${fwd.credits > sent.credits ? 'ja' : 'nein'}) – Gerätezeit ist manipulierbar, online später serverseitig prüfen`);
    }
    out.sections.push({ title: 'Doppel-Abholungen und Gerätezeit', md: lines.join('\n') });
  }
  const v6 = runProbesV6();
  out.sections.push(...v6.sections);
  out.findings.push(...v6.findings);
  return out;
}
