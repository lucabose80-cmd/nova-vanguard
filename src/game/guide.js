// Einführungen für Flotte und Krieg: erscheinen einmal, sobald das jeweilige System freigeschaltet ist.
// Jedes Thema hat wenige kurze Schritte; ein Schritt kann einen Tab öffnen und einen Knopf hervorheben
// (data-guide="<target>" im Markup). Gesehen/übersprungen: state.guide.seen[id]. Erneut aufrufbar in den Optionen.
import { hasShip, hangarUnlocked, autoUpgradeUnlocked } from './engine.js';
import { dailyList } from './daily.js';
import { hasStation } from './fleet.js';

export const GUIDES = [
  {
    // Flottenkern (0.9.172): Start als Outlander mit kaputtem Kreuzer
    id: 'outlander', icon: '🚀', title: 'Gestrandet im Orbit',
    when: (s) => !!s.flagship && (s.stats?.zones ?? 0) < 4,
    steps: [
      { text: 'Du bist Outlander, gestrandet mit einem kaputten Kreuzer über deiner Heimatwelt. Er kämpft von allein, jeder Abschuss bringt Credits 💰.', tab: 'battle' },
      { text: 'Kreuzer: Mit ⬆ rüstest du Geschütze und Rumpf auf. Unten reparierst du die Bordsysteme Stück für Stück.', tab: 'crew', target: 'tab-crew' },
      { text: 'Nach dem ersten Boss: Hangardeck reparieren, Begleitschiff holen, sonst geht es nicht weiter. Diese Hilfe steht auch in den Optionen.', tab: 'crew', target: 'tab-crew' },
    ],
  },
  {
    id: 'escort', icon: '🛩️', title: 'Begleitschiffe',
    when: (s) => !!s.flagship && hangarUnlocked(s),
    steps: [
      { text: 'Jede Klasse kontert etwas: Jäger stoppen Ladeangriffe, Bomber knacken Panzerung, Fregatten holen Salven runter, Zerstörer feuern Breitseiten.', tab: 'crew', target: 'escort-slot' },
      { text: 'Die Boss-Aufklärung zeigt, was fehlt. Begleiter lassen sich jederzeit umrüsten, ihre Stufe bleibt.', tab: 'crew', target: 'escort-slot' },
    ],
  },
  {
    id: 'start', icon: '🚀', title: 'Erste Schritte',
    when: (s) => !s.flagship && (s.stats?.kills ?? 0) < 60 && (s.stats?.zones ?? 0) < 2 && (s.roster?.length ?? 0) <= 2,
    steps: [
      { text: 'Dein Trupp kämpft von allein. Jeder Abschuss bringt Credits 💰.', tab: 'battle' },
      { text: 'Crew: Mit ⬆ verstärkst du Figuren. Tippe eine Figur an für Steckbrief und Eigenschaften.', tab: 'crew', target: 'tab-crew' },
      { text: 'Markt: Wirb neue Söldner an. Mehr Figuren machen den Trupp stärker.', tab: 'market', target: 'tab-market' },
      { text: 'Räume Zone für Zone bis zum Gebietsboss. Danach öffnen sich Hangar und Lager.', tab: 'battle' },
      { text: 'Der Streifen oben gibt Tipps. Diese Einführungen findest du in den Optionen wieder.', tab: 'settings', target: 'tab-settings' },
    ],
  },
  {
    id: 'camp', icon: '🏕️', title: 'Dein Lager',
    when: (s) => (s.stats?.kills ?? 0) >= 15,
    steps: [
      { text: 'Im Lager-Tab liegt alles rund um die Basis als Kacheln: Kommando, Wache, Hangar (mit Kreuzer: Kaserne), Labor, Aufträge.', tab: 'camp', target: 'camp-tiles' },
      { text: 'Kommando: Figuren (mit Kreuzer: Kompanien mit einem Begleitschiff) auf Mission schicken. Wache: Wer frei ist, verteidigt die Basis bei Überfällen.', tab: 'camp', target: 'camp-tiles' },
    ],
  },
  {
    id: 'daily', icon: '📅', title: 'Tagesaufträge',
    when: (s) => dailyList(s).some((q) => q.ready) && (s.stats?.kills ?? 0) >= 10,
    steps: [
      { text: 'Ein Auftrag ist erfüllt. Tippe auf 📅 Aufträge und hol die Belohnung ab.', tab: 'crew', target: 'daily-chip' },
    ],
  },
  {
    id: 'garage', icon: '🚚', title: 'Fahrzeuge',
    when: (s) => !s.flagship && hangarUnlocked(s),
    steps: [
      { text: 'Im Hangar kaufst du Fahrzeuge. Das eingesetzte gibt dem Trupp Boni. Ohne eins kommst du nicht weiter.', tab: 'crew', target: 'hangar-chip' },
      { text: 'Fahrzeuge fahren auch Basis-Missionen, dann sind sie nicht im Kampf.', tab: 'camp', target: 'camp-tiles' },
    ],
  },
  {
    id: 'auto', icon: '🤖', title: 'Auto-Upgrade',
    when: (s) => autoUpgradeUnlocked(s),
    steps: [
      { text: 'Der Roboter 🤖 verstärkt dein Team automatisch (20 % Credits bleiben Rücklage). Hier schaltest du ihn ein/aus.', tab: 'crew', target: 'auto-chip' },
    ],
  },
  {
    id: 'ship', icon: '🚀', title: 'Dein Raumschiff',
    when: (s) => hasShip(s),
    steps: [
      { text: 'Das Flaggschiff steht. Ohne Schiff geht es weder nach Hyperion noch in den Krieg.', tab: 'camp', sheet: 'fleet', target: 'fleet' },
      { text: 'Mit „In den Krieg ziehen“ trittst du dem Galaxiekrieg bei. Dort erobern Spieler und KI dieselbe Karte.', tab: 'map', target: 'join-war' },
    ],
  },
  {
    id: 'war', icon: '🌌', title: 'Galaxiekrieg',
    when: (s) => !!s.war?.joined,
    steps: [
      { text: 'Tippe einen Planeten an und greife Gebiete an. Beute und Boni gibt es für gehaltene Gebiete.', tab: 'map' },
      { text: 'Garnisonen aus deinem Kader halten Gebiete. Fällt ein Gebiet, schwächt das deine Boni.', tab: 'map' },
      { text: 'Anflug-Warnung 🚨: Mit 📯 Alarm stärkst du die Abwehr. Berichte findest du unter 🧾 und 📜.', tab: 'map', target: 'war-report' },
    ],
  },
  {
    id: 'station', icon: '🛰️', title: 'Raumstation',
    when: (s) => hasStation(s),
    steps: [
      { text: 'Die Station koordiniert Kreuzer. Sie reicht bis in dein System und hinter offene Sprungpunkte.', tab: 'camp', sheet: 'fleet', target: 'fleet' },
      { text: 'Ausbau gibt mehr Docks. Verlegen ist sehr teuer, plane die Lage mit Bedacht.', tab: 'camp', sheet: 'fleet', target: 'station-up' },
    ],
  },
  {
    id: 'cruiser', icon: '⚔️', title: 'Kreuzer & Flotte',
    when: (s) => (s.fleet?.cruisers ?? []).length > 0,
    steps: [
      { text: 'Jeder Kreuzer hat eine Crew (3 Plätze) und Begleitschiffe. „Crew trainieren“ hebt sie auf Einsatzniveau.', tab: 'camp', sheet: 'fleet', target: 'cruisers' },
      { text: 'Schicke Kreuzer mit 🛰️ am Gebiet los: erst Raumschlacht um den Orbit, dann Landung.', tab: 'map' },
      { text: 'Freie Kreuzer fangen Angriffe ab, stationierte verteidigen einen Planeten (🛡️).', tab: 'camp', sheet: 'fleet', target: 'cruisers' },
    ],
  },
  {
    id: 'siege', icon: '🏴', title: 'Angriff auf Stationen',
    when: (s) => Object.keys(s.siege?.rivals ?? {}).length > 0 || (s.siege?.wins ?? 0) > 0 || (s.war?.spaceLog ?? []).length > 0,
    steps: [
      { text: 'Rivalen-Stationen greifst du mit mehreren Kreuzern gemeinsam an („Koordinierter Angriff“).', tab: 'camp', sheet: 'fleet', target: 'rivals' },
      { text: 'Vorschau zeigt Chance, Buffs und Mali. Bei Niederlage ziehen sich die Kreuzer mit Verlusten zurück.', tab: 'camp', sheet: 'fleet', target: 'rivals' },
      { text: 'Ergebnisse stehen in den Berichten. Ein Wrack baut sich nach einer Weile neu auf.', tab: 'map', target: 'war-report' },
    ],
  },
];

export const guideOf = (id) => GUIDES.find((g) => g.id === id);
const seenOf = (s) => s.guide?.seen ?? {};

/** Nächste fällige Einführung (ungesehen, freigeschaltet) oder null. */
export function pendingGuide(state) {
  if (state.guide?.off) return null;
  const seen = seenOf(state);
  return GUIDES.find((g) => !seen[g.id] && g.when(state)) ?? null;
}

export const markGuideSeen = (state, id) => ({ ...state, guide: { ...(state.guide ?? {}), seen: { ...seenOf(state), [id]: true } } });
/** Alle Einführungen überspringen (keine neuen mehr). */
export const skipAllGuides = (state) => ({ ...state, guide: { ...(state.guide ?? {}), off: true } });
/** Für die Optionen: freigeschaltete Themen (zum erneuten Ansehen). */
export const unlockedGuides = (state) => GUIDES.filter((g) => g.when(state));
export const enableGuides = (state) => ({ ...state, guide: { ...(state.guide ?? {}), off: false } });
