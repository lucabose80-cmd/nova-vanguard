// Späteinsteiger: Wer Monate nach dem Start der Galaxie einsteigt, soll im Galaxiekrieg und bei der Verheerung
// echte Chancen haben. Reine Logik, alle Zahlen stehen in CATCHUP.
//
// Vier Bausteine (Namen auch für die Story):
// - Kriegsarchiv: Sockel an Kommandopunkten, der mit jeder vergangenen Saison für ALLE wächst. Wer weniger verdient
//   hat, wird beim Saisonwechsel/Einstieg aufgefüllt. Veteranen über dem Sockel merken nichts.
// - Leih-Ausbilder: Sockel an Ausbildern je Klasse, wächst ebenfalls mit den Saisons.
// - Frontzulage: Credit-Schub für Neue, umso stärker, je mehr Saisons (und Tage der laufenden Saison) sie verpasst
//   haben; läuft über CATCHUP.front.days linear aus.
// - Schonfrist: Wer erst kurz vor der Verheerung kam, bekommt das volle Überlebens-Kontingent, die Überlebenden
//   behalten Bunker-Level. Die Owner-Regel "mindestens die Hälfte fällt" gilt weiter.
// Dazu im Krieg gegen Spieler: Ewigkeits-Deckel (Kommando + Ausbilder zählen dort gedeckelt, siehe war.js), und die
// Beitragsstufen der Abwehr sinken für alle, die erst während des Ereignisses einsteigen (lateEvent).
import { SEASON, seasonStart, seasonEnd, seasonLength, getSeason, getAccount } from './season.js';

const DAY = 24 * 3600 * 1000;

export const CATCHUP = {
  // Kriegsarchiv: Bezug = Kommandopunkte, die ein aktiver Veteran grob pro Saison verdient (Beitragsstufen 2-6,
  // Planeten aufgeben, Veteranen in Ruhestand). Sockel = share davon je vergangener Saison.
  archivePerSeason: 10,
  archiveShare: 0.6,
  // Leih-Ausbilder: alle `mentorEvery` Saisons einer mehr je Klasse, höchstens mentorFloorMax (eigenes Maximum: WAR.mentorMax)
  mentorEvery: 2,
  mentorFloorMax: 3,
  // Frontzulage: +perSeason Credits je verpasster Saison (Teile zählen anteilig), höchstens max, läuft über days aus
  front: { perSeason: 0.25, max: 1.0, days: 14 },
  // Schonfrist: Einstieg weniger als so viele Tage vor dem Ende der Saison
  graceDays: 10,
  // Im Spielerkampf: Kommando-Kampfboni (plus ewige Boni aus Forschung/Relikten) zusammen höchstens so viel,
  // Ausbilder höchstens so viele je Klasse
  pvpEternalCap: 0.25,
  pvpMentorCap: 3,
  // Einstieg während des Ereignisses: Beitragsstufen schrumpfen mit der verbleibenden Zeit, aber nie unter diesen Anteil
  lateEventMin: 0.35,
};

/** Saison, in der der Spieler eingestiegen ist (Bestandsspieler ohne Eintrag: Saison 1). */
export const joinedSeason = (state) => getAccount(state).joinedSeason ?? 1;
/** Einstiegszeit (ms, echte Zeit). Bestandsspieler ohne Eintrag zählen ab Start der Galaxie. */
export const joinedAt = (state) => getAccount(state).joinedAt ?? SEASON.epoch;

/** Felder für ein neues Konto (in newGame). */
export const joinStamp = (seasonId, now) => ({ joinedSeason: seasonId, joinedAt: now });

/** Verpasste Saisons beim Einstieg: volle Saisons davor plus der Anteil der laufenden (0 für Spieler der ersten Stunde). */
export function seasonsMissed(state) {
  const js = joinedSeason(state);
  const into = Math.max(0, Math.min(1, (joinedAt(state) - seasonStart(js)) / seasonLength(js)));
  return js - 1 + into;
}

// ---------- Kriegsarchiv ----------

/** Kommandopunkte-Sockel zu Beginn von Saison `seasonId` (für alle gleich). */
export const archiveFloor = (seasonId, C = CATCHUP) => Math.round(C.archivePerSeason * C.archiveShare * Math.max(0, seasonId - 1));

/**
 * Füllt verdiente Kommandopunkte bis zum Sockel der laufenden Saison auf (idempotent).
 * Gutgeschriebene Punkte stehen in command.archive (für Anzeige und Auswertung).
 */
export function applyArchive(state) {
  const cmd = state.command;
  if (!cmd) return state;
  const floor = archiveFloor(getSeason(state).id);
  const gap = floor - (cmd.earned ?? 0);
  if (gap <= 0) return state;
  return { ...state, command: { ...cmd, points: (cmd.points ?? 0) + gap, earned: (cmd.earned ?? 0) + gap, archive: (cmd.archive ?? 0) + gap } };
}

// ---------- Leih-Ausbilder ----------

/** Ausbilder-Sockel je Klasse in Saison `seasonId`. */
export const mentorFloor = (seasonId, C = CATCHUP) => Math.min(C.mentorFloorMax, Math.floor(Math.max(0, seasonId - 1) / C.mentorEvery));

// ---------- Frontzulage ----------

/** Credit-Bonus (additiv wie rebuildBonus) zum Zeitpunkt state.lastTick. */
export function frontBonus(state, now = state.lastTick ?? Date.now()) {
  const C = CATCHUP.front;
  const peak = Math.min(C.max, C.perSeason * seasonsMissed(state));
  if (peak <= 0) return 0;
  const t = (now - joinedAt(state)) / (C.days * DAY);
  if (t >= 1) return 0;
  return peak * (1 - Math.max(0, t));
}

export const frontDaysLeft = (state, now = Date.now()) => Math.max(0, CATCHUP.front.days - (now - joinedAt(state)) / DAY);

// ---------- Schonfrist ----------

/** Kam der Spieler erst kurz vor dem Ende dieser Saison? Dann gilt beim Purge die Schonfrist. */
export function inGrace(state) {
  const s = getSeason(state);
  return joinedAt(state) > seasonEnd(s.id) - CATCHUP.graceDays * DAY;
}

// ---------- Später Einstieg ins Ereignis ----------

/**
 * Faktor auf die Beitragsstufen: 1, außer der Spieler ist erst nach Beginn der Abwehr (Vorboten) dieser Saison eingestiegen.
 * Dann zählt der Anteil der noch verbleibenden Ereigniszeit, mindestens lateEventMin.
 */
export function lateEventFactor(state, phases) {
  const s = getSeason(state);
  const open = seasonStart(s.id) + phases[0].days * DAY;
  const end = seasonEnd(s.id);
  const j = joinedAt(state);
  if (j <= open) return 1;
  return Math.max(CATCHUP.lateEventMin, Math.min(1, (end - j) / (end - open)));
}

/** Übersicht für Anzeige und Story-Texte. */
export function catchupSummary(state, now = Date.now()) {
  const id = getSeason(state).id;
  return {
    seasonsBehind: Math.round(seasonsMissed(state) * 10) / 10,
    archivePoints: state.command?.archive ?? 0,
    archiveFloor: archiveFloor(id),
    mentorFloor: mentorFloor(id),
    frontBonus: frontBonus(state, now),
    frontDaysLeft: frontBonus(state, now) > 0 ? frontDaysLeft(state, now) : 0,
    grace: inGrace(state),
  };
}
