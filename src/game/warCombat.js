// Kriegskampf: kurze, feste Rechnung zwischen zwei Seiten (Einsatzteam, Garnison, KI-Wache).
// Nutzt dieselben Teamwerte, Konter und Bonus-Mechaniken wie der Planetenkampf,
// damit Synergien, Fahrzeuge und Herrschaftsboni auch im Krieg (und später im PvP) zählen.
//
// Jede Seite hat: dps (gegen Bosse, ohne Credit-/Kleinvieh-Boni), hp, Angriffsmuster (ATTACKS-IDs)
// und ein Werte-Objekt ts wie teamStats (Panzerung, Konter, Heilung, Barriere, ...).
// Ergebnis: Zeit, bis jede Seite die andere besiegt. Das Verhältnis ergibt die Siegchance.
import { teamStats, teamDefense, threatReport, BURST, RUSH, EXECUTE } from './engine.js';
import { WAR, FACTION_TACTICS, CLASS_ATTACK } from './warData.js';

/** Typische Gefechtsdauer, über die Sturmangriff & Co. gemittelt werden. */
const FIGHT_TIME = 60;
// Als Funktion: engine.js und war.js importieren sich gegenseitig, teamDefense steht beim Laden noch nicht bereit
const emptyTs = () => ({ hp: 0, armor: 0, heal: 0, barrier: 0, stim: 0, reflect: 0, dodge: 0, slow: 0, burst: 0, rush: false, execute: false, staggerMult: 1, defense: teamDefense([]) });

/** Seite aus Kadermitgliedern (Einsatzteam oder Garnison). */
export function squadSide(state, ids, opts = {}) {
  const members = ids.map((id) => state.roster.find((c) => c.id === id)).filter(Boolean);
  if (!members.length) return { kind: 'squad', empty: true, dps: 0, hp: 0, pattern: ['claw'], atkValue: 0, ts: emptyTs(), size: 0 };
  const ts = teamStats({ ...state, team: members.map((c) => c.id) }, { ...opts, ground: true });
  // Angriffsmuster aus den Klassen: jede Klasse steuert ihre typische Angriffsart bei
  const pattern = [...new Set(members.map((c) => CLASS_ATTACK[c.classId] ?? 'burst'))];
  // Grundwert so wählen, dass das Muster ohne Konter genau bossAtk Schaden/s macht
  const rawPerAtk = threatReport(pattern, 1, emptyTs()).rawDps || 1;
  return { kind: 'squad', dps: ts.bossAtk, hp: ts.hp, pattern, atkValue: ts.bossAtk / rawPerAtk, ts, size: members.length };
}

/**
 * Seite der Flotte (Flottenmodus): Outlander mit Begleitern wie im Raumkampf (teamStats ohne ground).
 * Ersetzt im Krieg den Trupp bei Operationen im Raum (Tore, Blockaden) und bei Abwehrwellen der Invasion.
 */
export function fleetSide(state, opts = {}) {
  const ts = teamStats(state, { ...opts, ground: false });
  if (!ts.fleet || ts.hp <= 0) return { kind: 'fleet', empty: true, dps: 0, hp: 0, pattern: ['burst'], atkValue: 0, ts: emptyTs(), size: 0 };
  const pattern = ['burst'];
  const rawPerAtk = threatReport(pattern, 1, emptyTs()).rawDps || 1;
  return { kind: 'fleet', dps: ts.bossAtk, hp: ts.hp, pattern, atkValue: ts.bossAtk / rawPerAtk, ts, size: 1 };
}

/** Seite für einen Spielerkampf: ewige Boni (Kommando, Ausbilder) nur gedeckelt, damit Späteinsteiger mithalten. */
export const pvpSide = (state, ids) => squadSide(state, ids, { pvp: true });

/**
 * KI-Wache (Garnison, Blockade, Torwache) wie ein Gebietsboss: Leben/Angriff im Verhältnis
 * des Kepler-7-Endbosses, Angriffsmuster der Fraktion.
 */
export function aiSide(power, faction, bossShape) {
  const r = Math.sqrt(bossShape.hp / bossShape.atk);
  const tac = FACTION_TACTICS[faction] ?? FACTION_TACTICS.rust;
  const ts = { ...emptyTs(), armor: tac.armor ?? 0, defense: { ...teamDefense([]), interrupt: 0 } };
  return { kind: 'ai', dps: power / r, hp: power * r, pattern: tac.attacks, atkValue: power / r, ts: { ...ts, hp: power * r } };
}

/**
 * Schaden/s, den `from` gegen `to` wirklich macht:
 * Muster gegen die Konter von `to`, Panzerung/Taumeln aus dem Muster von `to`,
 * plus Überladung, Sturmangriff und zurückgeworfene Treffer.
 */
function effectiveDps(from, to) {
  if (from.dps <= 0) return 0;
  // Treffer gegen die Konter des Ziels (inkl. Panzerung, Abfangdrohnen, Unterbrechen)
  const hit = threatReport(from.pattern, from.atkValue, to.ts);
  let dps = hit.dps;
  // Wie gut kommt `from` durch Panzerungsphasen von `to`, wie oft taumelt `to`?
  const vs = threatReport(to.pattern, Math.max(to.atkValue, 1e-9), from.ts);
  dps *= vs.dmgFactor;
  // Eigene Bonus-Mechaniken des Angreifers
  if (from.ts.burst > 0) dps += (from.ts.burst / BURST.every) * (1 - (to.ts.armor ?? 0)) * vs.dmgFactor;
  if (from.ts.rush) dps *= 1 + (RUSH.mult - 1) * Math.min(1, RUSH.time / FIGHT_TIME);
  // Gegenschlag nach Ausweichen (Aschenorden), grob ein Treffer alle 2,5 s
  if (from.ts.dodge && from.ts.riposte) dps *= 1 + (from.ts.dodge * from.ts.riposte) / 2.5;
  return dps;
}

/** Eingehender Schaden/s auf `to` nach Heilung (mindestens 10 % bleiben). Sabotage von `to` bremst `from`. */
function incoming(from, to) {
  const raw = effectiveDps(from, to) * (1 - (to.ts.slow ?? 0)) * (1 - (to.ts.dodge ?? 0));
  return Math.max(raw * 0.1, raw - (to.ts.heal ?? 0));
}

/** Effektives Leben: Leben + Barriere + Notfall-Stim. */
function effectiveHp(side) {
  if (side.hp <= 0) return 0;
  return side.hp + (side.ts.barrier ?? 0) + side.hp * (side.ts.stim ?? 0);
}

/**
 * Gefecht A greift B an. Liefert Siegchance für A und die Bausteine für die Anzeige.
 * defMult: Faktor auf die Kampfkraft der Abwehr (HQ x2, Befestigung, Underdog-Bonus).
 * edge: Gefechtsvorteil von A gegen B aus matchup.js (Faktor auf die Kampfkraft von A).
 */
export function clash(att, def, { defMult = 1, edge = 1 } = {}) {
  const dB = def;
  const ehpA = effectiveHp(att);
  const ehpB = effectiveHp(dB) * (att.ts.execute ? 1 - EXECUTE.boss : 1);
  const dpsA = incoming(att, dB);
  const inA = incoming(dB, att);
  // Zurückgeworfene Treffer (Androiden) gehen als Schaden an den Gegner
  const reflA = (att.ts.reflect ?? 0) * inA;
  const reflB = (dB.ts.reflect ?? 0) * dpsA;
  const killB = ehpB / Math.max(1e-9, dpsA + reflA); // Zeit, bis A gewinnt
  const killA = ehpA / Math.max(1e-9, inA + reflB); // Zeit, bis B gewinnt
  if (ehpB <= 0 || dB.dps <= 0) return { chance: ehpA > 0 ? 1 : 0, killA, killB, dpsA, inA };
  if (ehpA <= 0 || att.dps <= 0) return { chance: 0, killA, killB, dpsA, inA };
  // Kampfkraft² ~ Zeitverhältnis, darum geht edge quadratisch ein
  const k = edge / defMult;
  const q = Math.pow((killA / killB) * k * k, WAR.winSteep / 2);
  return { chance: q / (1 + q), killA, killB, dpsA, inA };
}

/** Vergleichbare Kampfkraft einer Seite (für Anzeige und Fairness-Regeln). */
export const sidePower = (side) => Math.sqrt(Math.max(0, side.dps) * effectiveHp(side));

