// Die laufende Geschichte der Galaxie: Zeitrechnung, Chronik, Kapitel je Saisonphase, Lagebericht und
// Einordnung neuer Spieler. Reine Anzeige (keine Kampfwerte). Texte kurz fürs Handy.
//
// Zeitrechnung: NZ = "nach dem Zusammenbruch" der alten Republik. Eine Saison ist ein Jahr, Saison 1 = Jahr 412 NZ.
// Ein Jahr hat 12 Monate, ein Monat sind also 2,5 echte Tage (bei 30-Tage-Saison).
//
// Weltgeschichte: WORLD_CHRONICLE (chronicleData.js) hält das gemeinsame Ergebnis jeder Saison für alle Spieler.
// Die Einträge schreibt der Spielleiter (geplante Aufgabe, liest die Online-Daten). Fehlt ein Eintrag, zählt
// das eigene Ergebnis aus dem Saison-Archiv; sonst bleibt die Geschichte offen formuliert.
import * as S from './season.js';
import { WORLD_CHRONICLE, PREHISTORY, STORY_EXTRA } from './chronicleData.js';
import { SECTOR } from './warData.js';
import { withHome } from './startWorld.js';
import { PLAYER_ID, hqOwner } from './war.js';
import { RIVALS } from './siege.js';
import { STATION_NAME } from './fleet.js';
import { SYSTEMS } from './warData.js';

export const YEAR_ZERO = 411; // Jahr vor Saison 1
export const MONTHS = ['Frostmond', 'Saatmond', 'Sturmmond', 'Blütmond', 'Glutmond', 'Erntemond', 'Rostmond', 'Nebelmond', 'Aschmond', 'Schattmond', 'Eismond', 'Wendmond'];
export const OUTCOMES = ['Überrannt', 'Gehalten', 'Zurückgeschlagen'];

export const yearOf = (seasonId) => YEAR_ZERO + seasonId;

/** Weltdatum zu einem Zeitpunkt (Saisonuhr): { year, month (0-11), monthName, label }. */
export function worldDate(ms) {
  const id = S.seasonIdAt(ms);
  const start = S.seasonStart(id);
  const frac = Math.max(0, Math.min(0.9999, (ms - start) / S.seasonLength(id)));
  const month = Math.floor(frac * 12);
  const year = yearOf(id);
  return { seasonId: id, year, month, monthName: MONTHS[month], label: `${MONTHS[month]} ${year} NZ` };
}

/** Monate zwischen zwei Weltdaten (für "liegt 7 Monate zurück"). */
const monthsBetween = (a, b) => (b.year - a.year) * 12 + (b.month - a.month);

// Namen mit Artikel ("Der Sternbruch", "Die Große Stille") im Satz richtig beugen (Mehr-Saisons-Sim: "Nach Der Sternbruch").
const ARTICLES = { Die: { dat: 'der', acc: 'die' }, Der: { dat: 'dem', acc: 'den' }, Das: { dat: 'dem', acc: 'das' } };
/** Name im Dativ ("nach der Großen Stille") oder Akkusativ ("gegen den Tauben Himmel"); andere Namen bleiben. */
export function decline(name, kase) {
  const words = String(name ?? '').split(' ');
  const art = ARTICLES[words[0]];
  if (!art || words.length < 2) return name;
  // Adjektive vor dem Hauptwort ("Große", "Schwarze") bekommen ein n (Dativ immer, Akkusativ nur bei "der")
  const bend = kase === 'dat' || words[0] === 'Der';
  const rest = words.slice(1);
  for (let i = 0; i < rest.length - 1 && bend && /e$/.test(rest[i]) && /^[A-ZÄÖÜ]/.test(rest[i + 1]); i++) rest[i] += 'n';
  return [art[kase], ...rest].join(' ');
}
/** Platzhalter füllen; ein Name mit Artikel mitten im Satz beginnt klein ("trieben die Verheerer zurück"). */
const fill = (t, v) => withHome(String(t ?? '')).replace(/\{(\w+)\}/g, (_, k, at, str) => {
  const x = String(v[k] ?? '');
  const head = str.slice(0, at).trimEnd();
  const midSentence = head.length > 0 && !/[.!?:]$/.test(head);
  return midSentence && /^(Die|Der|Das) /.test(x) ? x[0].toLowerCase() + x.slice(1) : x;
});

/** Art des Ereignisses der Saison id: Texte, Name dieses Auftritts, Anführer, wievielter Auftritt. */
export function kindOf(id, devKind) {
  const C = S.seasonConfig(id, devKind);
  const k = S.KINDS[C.kind] ?? S.KINDS.swarm;
  return { id: C.kind, ...k, eventName: C.eventName, enemyName: C.enemyName, leader: C.leader, count: C.kindCount };
}

/** Name des Ereignisses dieser Saison (beim ersten Auftritt der Grundname, danach ein eigener). */
export const eventTitle = (id, devKind) => S.seasonConfig(id, devKind).eventName;

/** Ergebnis einer vergangenen Saison: gemeinsames Ergebnis der Welt, sonst das eigene, sonst null. */
export function outcomeOf(state, id) {
  const w = WORLD_CHRONICLE[id];
  if (w && Number.isInteger(w.outcome)) return { outcome: w.outcome, source: 'world', note: w.note ?? null };
  const own = (S.getAccount(state).seasons ?? []).find((x) => x.id === id);
  if (own) return { outcome: Math.max(0, Math.min(2, own.galaxyTier ?? 0)), source: 'own', note: null };
  return null;
}

/** Chronik: Vorgeschichte und alle vergangenen Saisons, neueste zuerst. */
export function chronicle(state, now = Date.now()) {
  const cur = S.getSeason(state).id;
  const joined = S.getAccount(state).joinedSeason ?? 1;
  const out = [];
  for (let id = cur - 1; id >= 1; id--) {
    const k = kindOf(id);
    const o = outcomeOf(state, id);
    const w = WORLD_CHRONICLE[id] ?? {};
    out.push({
      year: yearOf(id),
      seasonId: id,
      title: eventTitle(id),
      kind: k.id,
      outcome: o?.outcome ?? null,
      outcomeLabel: o ? OUTCOMES[o.outcome] : 'Ungewiss',
      leader: k.leader,
      text: [k.story.chronicle, k.leader ? `Ihr Anführer: ${k.leader}.` : null, o ? fill(k.story.after[o.outcome], { enemy: k.enemyName }) : null, w.note].filter(Boolean).join(' '),
      witnessed: id >= joined,
    });
  }
  return [...out, ...PREHISTORY.map((p) => ({ ...p, prehistory: true }))];
}

/** Zahlen zum Stand der Welt (Galaxiekrieg): gehaltene Planeten, Nester, KI. */
export function worldState(state) {
  const sector = state.war?.sector ?? {};
  let held = 0, nests = 0, ai = 0;
  for (const p of SECTOR.planets) {
    const sp = sector[p.id];
    if (!sp) continue;
    const owner = hqOwner(sp);
    if (owner === PLAYER_ID || sp.owners.includes(PLAYER_ID)) held++;
    else if (owner === 'purge') nests++;
    else ai++;
  }
  return { held, nests, ai, planets: SECTOR.planets.length };
}

/** Lagebericht in einem Satz (Weltzustand jetzt). */
export function sitrep(state, now = Date.now()) {
  const ph = S.phaseAt(state, now);
  const w = worldState(state);
  const k = kindOf(S.getSeason(state).id, S.getSeason(state).devKind);
  const yours = w.held === 0 ? 'Deine Kompanie hält noch keinen Planeten.' : `Deine Kompanie hält ${w.held} von ${w.planets} Planeten.`;
  if (ph.id === 'calm') return 'Die Sprungnetze sind dunkel. Lageberichte kommen erst wieder, wenn die Relais laufen.';
  if (ph.id === 'reconquest') return `${yours} ${w.ai === 0 ? 'Keine Welt ist mehr in fremder Hand.' : w.ai === 1 ? 'Eine Welt ist in der Hand einer anderen Fraktion.' : `${w.ai} Welten sind in der Hand anderer Fraktionen.`} Noch ist der Himmel ruhig.`;
  // Keine Nester: Entweder gesäubert oder nie gelandet, weil deine Garnisonen die Nest-Welten halten (seedNests)
  if (w.nests === 0) return fill(w.held > 0 ? `${yours} {enemy} finden keinen Landeplatz: Deine Garnisonen halten die Welten, auf die sie zielen. Die Front hält.` : `${yours} Alle Nester sind gesäubert, die Front hält.`, { enemy: k.enemyName });
  return fill(`${yours} {enemy} halten ${w.nests} ${w.nests === 1 ? 'Nest' : 'Nester'}. Die Front rückt vor.`, { enemy: k.enemyName });
}

/**
 * Kapitel der laufenden Saison und Phase. Die Rückeroberung erzählt, wie die letzte Saison ausging
 * (und passt sich so dem Ergebnis der Spieler an). Vorboten und Invasion erzählen die Art des Ereignisses.
 * Gibt { key, title, date, text, rule } zurück. key dient dem "ungelesen"-Punkt.
 */
export function chapter(state, now = Date.now()) {
  const id = S.getSeason(state).id;
  const ph = S.phaseAt(state, now);
  const dk = S.getSeason(state).devKind;
  const k = kindOf(id, dk);
  const date = worldDate(S.seasonNow(state, now));
  const w = worldState(state);
  // {doomed}: Planet, den der Sternbruch zerreißen wird (nur Art 'collapse', ab den Vorboten)
  const doom = S.collapseOutlook(state, now)?.shattered;
  const v = { year: date.year, enemy: k.enemyName, leader: k.leader, event: eventTitle(id, dk), nests: Math.max(w.nests, S.cfg(state).nests.length), held: w.held, doomed: doom?.name ?? 'eine der Welten' };
  const extra = STORY_EXTRA[id]?.[ph.id];
  if (ph.id === 'calm') {
    const text = id === 1 ? CALM_FIRST : fill(CALM, { ...v, prevDat: decline(eventTitle(id - 1), 'dat') });
    return { key: `${id}-${ph.index}`, title: `Jahr ${date.year} NZ: Funkstille`, date: date.label, text: [text, situationLine(state, 'calm'), extra].filter(Boolean).join(' '), calm: true };
  }
  if (ph.id === 'reconquest') {
    const prev = id > 1 ? outcomeOf(state, id - 1) : null;
    const pk = id > 1 ? kindOf(id - 1) : null;
    let text;
    if (id === 1) text = RECONQUEST_FIRST;
    else if (!prev) text = fill(RECONQUEST_UNKNOWN, { ...v, prevDat: decline(eventTitle(id - 1), 'dat') });
    else text = fill(RECONQUEST[prev.outcome], { ...v, prev: eventTitle(id - 1), prevAcc: decline(eventTitle(id - 1), 'acc'), prevEnemy: pk.enemyName });
    return { key: `${id}-${ph.index}`, title: `Jahr ${date.year} NZ: Rückeroberung`, date: date.label, text: [text, situationLine(state, 'reconquest'), extra].filter(Boolean).join(' ') };
  }
  const base = ph.id === 'purge' ? k.story.finale : k.story.omens;
  return {
    key: `${id}-${ph.index}`,
    title: `${eventTitle(id, dk)}: ${ph.label}`,
    date: date.label,
    text: [fill(base, v), k.leader && !base.includes('{leader}') ? (ph.id === 'purge' ? `An ihrer Spitze: ${k.leader}.` : `Funker fangen einen Namen auf: ${k.leader}.`) : null, situationLine(state, ph.id), extra].filter(Boolean).join(' '),
    rule: k.rule,
  };
}

/**
 * Lage der eigenen Kompanie, passend zu den Systemen, die sie gerade hat: Station, Schiff, andere Kompanien.
 * Hängt an den Kapiteltext; leer, wenn es nichts zu sagen gibt.
 */
export function situationLine(state, phaseId) {
  const parts = [];
  const real = RIVALS.filter((r) => r.real).length;
  const st = state.fleet?.station;
  const sys = st ? SYSTEMS[st.system]?.name : null;
  const ship = !!(state.fleet?.ship ?? state.fleet?.flagship);
  if (phaseId === 'calm') {
    if (real > 0) parts.push(real === 1 ? 'Eine andere Kompanie landet zur selben Stunde auf ihrer eigenen Heimatwelt.' : `${real} andere Kompanien landen zur selben Stunde auf ihren eigenen Heimatwelten.`);
  } else if (phaseId === 'reconquest') {
    if (st) parts.push(`${STATION_NAME} wacht über ${sys ?? 'dein System'}.`);
    else if (ship) parts.push('Dein Schiff wartet auf eine Station, die den Orbit sichert.');
    if (real > 0) parts.push(real === 1 ? 'Eine andere Kompanie kämpft um dieselben Welten, ein Rivale, der Stationen stürmen kann.' : `${real} andere Kompanien kämpfen um dieselben Welten, Rivalen, die Stationen stürmen können.`);
  } else if (phaseId === 'omens') {
    if (st) parts.push(`${STATION_NAME} geht in Alarmbereitschaft, die Kreuzer laufen warm.`);
    if (real > 0) parts.push('Auch die anderen Kompanien rüsten, und alle Funker sprechen vom selben Himmel.');
  } else if (phaseId === 'purge') {
    if (st) parts.push(`${STATION_NAME} steht im Feuer, und die Kreuzer fliegen, bis nichts mehr übrig ist.`);
    if (real > 0) parts.push('Die Kompanien kämpfen Seite an Seite, keine Rivalität gilt mehr.');
  }
  return parts.join(' ');
}

// Funkstille (Ruhephase am Saisonstart): Niemand weiß noch, wie die letzte Saison ausging.
const CALM_FIRST = 'Die Landefähren setzen die Kompanien auf Kepler-7 ab. Die Sprungnetze werden noch kalibriert, kein Schiff verlässt das Heimatsystem. Jede Kompanie landet auf einer eigenen Heimatwelt am Rand der Karte. Zwei Tage, dann sind die Routen offen. Nutze sie: Crew sammeln, Ausrüstung prüfen, Kepler-7 sichern.';
const CALM = 'Funkstille. Nach {prevDat} fahren die Systeme von Kepler-7 neu hoch. Die Sprungtore sind dunkel, die Relais schweigen. Niemand weiß, wie es den anderen Kompanien ergangen ist, oder ob es sie noch gibt. In zwei Tagen sind die Netze wiederhergestellt. Bis dahin verlässt niemand das Heimatsystem: Wunden versorgen, Crew sammeln, die Heimat sichern.';

// Rückeroberung: hängt vom Ausgang der letzten Saison ab ({prev} = Name, {prevEnemy} = Gegner)
const RECONQUEST_FIRST = 'Kepler-7, Jahr 412 NZ. Seit dem Zusammenbruch der Republik gehört die Galaxie dem, der sie halten kann. Legion, Konzerne, Piraten und Schlimmeres teilen die Welten unter sich auf. Deine Kompanie ist klein, aber sie hat einen Kommandanten. Sammle Söldner, baue ein Schiff und eine Station, erobere Planeten, und rechne damit, dass andere Kompanien dasselbe wollen. Und hör auf die Alten, wenn sie vom Himmel sprechen.';
const RECONQUEST_UNKNOWN = 'Jahr {year} NZ. Von {prevDat} erzählt man sich Verschiedenes, aber alle sind sich einig: Es war nicht das letzte Mal. Die Fraktionen sammeln sich, die Karte ist offen.';
const RECONQUEST = [
  // 0 Überrannt
  'Jahr {year} NZ. {prev} hat die Galaxie überrannt. {prevEnemy} hausen noch in den Ruinen, die Fraktionen sind zersplittert, und auf Kepler-7 steht nur noch ein Gebiet. Wer jetzt Planeten zurückholt, holt sie aus Asche. Aber jede Welt, die wieder eine Fahne trägt, zählt doppelt in den Liedern.',
  // 1 Gehalten
  'Jahr {year} NZ. Die Linien gegen {prevAcc} haben gehalten, aber der Preis war hoch. Die Kompanien sind dünn, die Ehrenmale voll. Die Fraktionen nutzen die Ruhe und greifen nach freien Welten. Wer schnell ist, steckt sich die besten Planeten ab.',
  // 2 Zurückgeschlagen
  'Jahr {year} NZ. Die Galaxie hat {prevAcc} zurückgeschlagen. Billig war der Sieg nicht: Die halbe Kompanie steht auf den Ehrenmalen, die eroberten Welten sind verloren, und doch feiern die Überlebenden. Auf Kepler-7 warnen die Alten: Ein Gegner, der verliert, kommt anders wieder. Die Karte ist offen, sie gehört den Mutigen.',
];

/**
 * Einordnung für neue Spieler (und für alle als Kopfzeile der Chronik):
 * "Wir schreiben den Saatmond 418 NZ. Die letzte Verheerung, Der Glutsturm, liegt 4 Monate zurück ..."
 */
export function newcomerIntro(state, now = Date.now()) {
  const id = S.getSeason(state).id;
  const date = worldDate(S.seasonNow(state, now));
  const parts = [`Wir schreiben den ${date.label}.`];
  if (id <= 1) {
    parts.push('Seit über hundert Jahren hat niemand eine Verheerung erlebt. Nur Legenden erzählen vom Himmel, der Feuer regnete.');
  } else {
    const prevEnd = worldDate(S.seasonEnd(id - 1) - 1);
    const ago = Math.max(1, monthsBetween(prevEnd, date));
    const o = outcomeOf(state, id - 1);
    const prevName = eventTitle(id - 1);
    // "Die letzte Verheerung, die Verheerung, ..." vermeiden, wenn der Name schon so heißt
    const named = /verheerung$/i.test(prevName) ? '' : `, ${fill('x {e}', { e: prevName }).slice(2)},`;
    parts.push(`Die letzte Verheerung${named} liegt ${ago === 1 ? 'einen Monat' : `${ago} Monate`} zurück${o ? ` (${OUTCOMES[o.outcome]})` : ''}.`);
    const n = id - 1;
    parts.push(n === 1 ? 'Es war die erste seit Menschengedenken.' : `Die Galaxie hat seit 412 NZ schon ${n} Verheerungen überstanden.`);
  }
  const acc = S.getAccount(state);
  const joined = acc.joinedSeason ?? 1;
  if (joined === id && id > 1) parts.push(fill('Du kommst spät, aber nicht zu spät: Das Kriegsarchiv der Gefallenen steht dir offen, die Frontzulage hilft beim Aufbau, und {enemy} haben dich noch auf keiner Liste.', { enemy: kindOf(id).enemyName }));
  else if (joined < id) parts.push(`Deine Kompanie kämpft seit ${yearOf(joined)} NZ.`);
  return parts.join(' ');
}

/** Ist das aktuelle Kapitel noch ungelesen? */
export const storyUnread = (state, now = Date.now()) => S.getAccount(state).storyRead !== chapter(state, now).key;

export function markStoryRead(state, now = Date.now()) {
  const key = chapter(state, now).key;
  const acc = S.getAccount(state);
  return acc.storyRead === key ? state : { ...state, account: { ...acc, storyRead: key } };
}
