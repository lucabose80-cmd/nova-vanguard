// Die Annalen der Galaxie: das Story-Archiv. Alle Kapitel (Vorgeschichte, jede Saison mit Art, Anführer, Ausgang,
// eigenen Gefallenen und Ehrentiteln) an einem Ort, jede Saison als Zwischensequenz erneut abspielbar.
// Reine Zusammenstellung aus story.js, honors.js und dem Saison-Archiv; speichert nichts.
import * as S from './season.js';
import * as ST from './story.js';
import { honorsOf } from './honors.js';
import { build } from './cutscenes.js';
import { withHome, homeName } from './startWorld.js';

export const ANNALS_NAME = 'Annalen der Galaxie';
const OUTCOME_THEME = ['ruins', 'dawn', 'victory'];

/** Eigene Bilanz einer Saison aus dem Archiv (null, wenn du nicht dabei warst). */
export function ownRecord(state, seasonId) {
  const a = (S.getAccount(state).seasons ?? []).find((x) => x.id === seasonId);
  if (!a) return null;
  return { crew: a.crew ?? 0, fallen: a.fallen ?? 0, kept: a.kept ?? 0, title: a.title ?? null };
}

/** Satz zu den eigenen Gefallenen (ohne Zahlenlisten, ein Satz). */
export function fallenLine(rec) {
  if (!rec || !rec.crew) return null;
  if (rec.fallen === 0) return 'Aus deiner Kompanie fiel niemand.';
  const share = rec.fallen / rec.crew;
  const n = rec.fallen === 1 ? 'Ein Name' : `${rec.fallen} Namen`;
  const tail = share >= 0.6 ? 'Es war eine bittere Ernte.' : share >= 0.4 ? `Die Ehrenmale auf ${homeName()} sind voller geworden.` : 'Es hätte schlimmer kommen können.';
  return `${n} deiner Kompanie stehen seither auf dem Ehrenmal. ${tail}`;
}

/** Alle Einträge der Annalen, neueste zuerst (Vorgeschichte am Ende). */
export function annals(state, now = Date.now()) {
  return ST.chronicle(state, now).map((e) => {
    if (e.prehistory) return { ...e, text: withHome(e.text), key: `pre-${e.year}`, honors: [], own: null };
    const own = e.witnessed ? ownRecord(state, e.seasonId) : null;
    return { ...e, key: `s-${e.seasonId}`, honors: honorsOf(state, e.seasonId), own, fallenLine: fallenLine(own) };
  });
}

/** Zwischensequenz für einen Eintrag: Kapiteltext, Ehrentitel, eigene Gefallene. */
export function annalScene(entry) {
  if (entry.prehistory) return build(`annal-pre-${entry.year}`, `${entry.year} NZ: ${entry.title}`, entry.text, ['ruins', 'dusk'], { replay: true, noPlace: true });
  const text = [entry.text, ...(entry.honors ?? []).map((h) => h.line), entry.fallenLine].filter(Boolean).join(' ');
  const theme = entry.outcome == null ? 'dawn' : OUTCOME_THEME[entry.outcome];
  return build(`annal-${entry.seasonId}`, `${entry.year} NZ: ${entry.title}`, text, ['dusk', theme, 'camp'], { replay: true, noPlace: true });
}
