// Größe der Galaxie nach Spielerzahl. Reine Logik ohne Imports.
//
// Die Kern- und Altsysteme bleiben immer. Nur die Randsysteme (s10-s21) kommen und gehen: Jeder Spieler bekommt
// ungefähr anderthalb Randsysteme, mindestens MIN_EDGE, höchstens alle 12. Wachsen passiert beim Saisonwechsel (neue
// Welten erscheinen). Schrumpfen nur über die Story: Geht die Spielerzahl über eine ganze Saison zurück
// (Spitze der Saison zählt), räumt der nächste Sternbruch überzählige, verwaiste Randsysteme ab.
// Die Spielerzahl kommt aus einer austauschbaren Quelle (setPlayerCountSource), später aus Firebase.

/** Reihenfolge, in der Randsysteme dazukommen (rückwärts gehen sie wieder). Die ersten 8 sind die ursprünglichen. */
export const EDGE_ORDER = ['s13', 's16', 's10', 's14', 's17', 's12', 's11', 's15', 's18', 's19', 's20', 's21'];
export const ORIGINAL_EDGE = EDGE_ORDER.slice(0, 8);
export const MIN_EDGE = 3;
export const MAX_PLAYERS = EDGE_ORDER.length;
/** Ohne echte Quelle (lokal, Tests): so viele Spieler, also die bisherige Karte mit 8 Randsystemen. */
export const DEFAULT_PLAYERS = 8;

let source = () => DEFAULT_PLAYERS;
let occupied = () => [];

/** Quelle der Spielerzahl: Zahl oder Funktion (liefert die Zahl aktiver Spieler). Später aus Firebase. */
export function setPlayerCountSource(fn) {
  source = typeof fn === 'function' ? fn : () => fn;
}
/** Systeme, in denen andere aktive Spieler Stationen halten: werden nie entfernt (später aus Firebase). */
export function setOccupiedSystemsSource(fn) {
  occupied = typeof fn === 'function' ? fn : () => fn;
}
export function getPlayerCount() {
  const n = Math.floor(Number(source()));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 999) : DEFAULT_PLAYERS;
}

/**
 * Randsysteme je Spieler. Bei 1 je Spieler reichten die Planeten nicht für alle (Planetengrenze bis 9 je Spieler,
 * war.planetCap): Dann müssten zwei Spieler um die letzten Systeme kämpfen. Mit 1,5 bleibt bis 8 Spieler Platz
 * (Leitplanke in balance.test.js, Zielkurve docs/progress-curve.md). Über 8 Spieler braucht es mehr Blaupausen.
 */
export const EDGE_PER_PLAYER = 1.5;
/** Wie viele Randsysteme zu dieser Spielerzahl gehören. */
export const edgeCountFor = (players) => Math.max(MIN_EDGE, Math.min(EDGE_ORDER.length, Math.round(players * EDGE_PER_PLAYER)));
/** Wie viele Startwelten freigegeben sind (mindestens die ursprünglichen 8). */
export const startCountFor = (players) => Math.max(8, Math.min(MAX_PLAYERS, Math.round(players)));

/** Erste Galaxie eines neuen Kontos: Randsysteme für die aktuelle Spielerzahl. */
export const initialGalaxy = (players = getPlayerCount()) => ({ hist: [[1, EDGE_ORDER.slice(0, edgeCountFor(players))]] });

/** Randsysteme, die ab Saison sid gelten (ohne Eintrag: die ursprünglichen 8, alte Spielstände). */
export function activeEdgeAt(galaxy, sid = Infinity) {
  const hist = galaxy?.hist;
  if (!hist?.length) return ORIGINAL_EDGE;
  let cur = hist[0][1];
  for (const [from, ids] of hist) if (from <= sid) cur = ids;
  return cur;
}

/**
 * Galaxie nach dem Saisonwechsel zu newId. peak = höchste Spielerzahl der endenden Saison, collapse = war es ein Sternbruch.
 * Wachsen: immer. Schrumpfen: nur nach einem Sternbruch, nur Randsysteme ohne Stationen aktiver Spieler (von hinten).
 * Gibt { galaxy, grown, vanished } zurück (Listen von System-IDs).
 */
export function nextGalaxy(galaxy, { peak, collapse, newId }) {
  const cur = activeEdgeAt(galaxy);
  const target = edgeCountFor(Math.max(1, peak));
  let ids = [...cur];
  const grown = [];
  const vanished = [];
  if (target > ids.length) {
    for (const id of EDGE_ORDER) {
      if (ids.length >= target) break;
      if (!ids.includes(id)) { ids.push(id); grown.push(id); }
    }
  } else if (target < ids.length && collapse) {
    const busy = new Set(occupied());
    const byAge = [...ids].sort((a, b) => EDGE_ORDER.indexOf(b) - EDGE_ORDER.indexOf(a)); // jüngste zuerst
    for (const id of byAge) {
      if (ids.length <= target) break;
      if (busy.has(id)) continue;
      ids = ids.filter((x) => x !== id);
      vanished.push(id);
    }
  }
  if (!grown.length && !vanished.length) return { galaxy: galaxy ?? { hist: [[1, cur]] }, grown, vanished };
  ids.sort((a, b) => EDGE_ORDER.indexOf(a) - EDGE_ORDER.indexOf(b));
  const hist = [...(galaxy?.hist?.length ? galaxy.hist : [[1, cur]]), [newId, ids]];
  return { galaxy: { hist }, grown, vanished };
}
