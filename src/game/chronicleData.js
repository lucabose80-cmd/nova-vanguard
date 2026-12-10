// Weltgeschichte als Daten: wird vom Spielleiter (geplante Aufgabe) fortgeschrieben, sobald es echte Spielerdaten gibt.
// Die Aufgabe liest die Saison-Telemetrie (Galaxie-Ergebnis aller Spieler), trägt das gemeinsame Ergebnis ein,
// ergänzt bei Bedarf Story-Zeilen und wählt in season.js SEASON_PLAN die Art der übernächsten Saison.
// Kommt per OTA zu allen Spielern (später optional aus Firestore nachgeladen, gleiche Form).

/**
 * Gemeinsames Ergebnis je Saison: outcome 0 Überrannt, 1 Gehalten, 2 Zurückgeschlagen.
 * note: ein Satz, was in dieser Saison wirklich geschah (Namen, Rekorde, Wendepunkte).
 * Beispiel: 1: { outcome: 1, note: 'Die Kompanie Eiserne Wacht hielt Eisrand drei Tage allein.' }
 */
export const WORLD_CHRONICLE = {};

/** Zusätzliche Sätze je Saison und Phase (reconquest | omens | purge), angehängt an das Kapitel. */
export const STORY_EXTRA = {};

/** Vorgeschichte (vor Saison 1), älteste zuletzt. */
export const PREHISTORY = [
  { year: 411, title: 'Die Kompanien sammeln sich', text: 'Söldner aus allen Fraktionen landen auf Kepler-7. Gerüchte über verstummte Außenposten treiben die Preise für Waffen in die Höhe.' },
  { year: 289, title: 'Die Erste Verheerung', text: 'Legende: Ein Jahr lang regnete Feuer auf Kepler-7. Nur ein Gebiet blieb stehen. Dort steht heute das älteste Ehrenmal der Galaxie.' },
  { year: 0, title: 'Der Zusammenbruch', text: 'Die alte Republik zerfällt in einer Nacht. Seitdem zählt die Galaxie ihre Jahre neu: NZ, nach dem Zusammenbruch.' },
];

/**
 * Neue Arten des Ereignisses, vom Spielleiter erschaffen, wenn es in die Story passt. Aufbau wie in purgeKinds.js,
 * dazu base (Art, von der Werte und Grafik kommen) und optional rotate: true (kommt dann auch zufällig vor).
 * Werte werden auf sichere Grenzen gedeckelt (purgeKinds.js LIMITS). effects: Schnittstelle für Welt-Ereignisse.
 * Beispiel:
 *   rift: { base: 'hunt', eventName: 'Der Riss', enemyName: 'Die Kinder des Risses', tagline: '...', rule: '...',
 *     focus: 'bastion', overrides: { defense: { bastionRate: 1.5 } }, leaders: ['Die Spaltung'],
 *     story: { omens: '...', finale: '...', after: ['...', '...', '...'], chronicle: '...' } }
 */
export const CUSTOM_KINDS = {};
