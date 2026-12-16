// Eigene Startwelten: Jeder Spieler beginnt auf seinem eigenen Heimatplaneten an einer anderen Stelle am Rand
// der gemeinsamen Galaxiekarte. Die Kampagne (Gebiete, Gegner, Balancing) ist für alle gleich, nur Name, Symbol,
// Heimatsystem und Lage unterscheiden sich. Der Startplanet wird bei einem neuen Spiel zufällig gezogen und im
// Konto gespeichert (überlebt den Purge). Alte Spielstände ohne Eintrag bleiben auf Kepler-7.
import { WORLD } from './data.js';
import { SYSTEMS } from './warData.js';
import { getPlayerCount, startCountFor } from './galaxySize.js';

/** pos: Lage des Heimatsystems auf der Galaxiekarte (0-1), immer am Rand und fern von den umkämpften Systemen. */
export const START_WORLDS = [
  { id: 'k7', planet: 'Kepler-7', icon: '🪐', system: 'Nova-System', star: 'Nova Prime', pos: { x: 0.12, y: 0.7 } },
  { id: 'tarsis', planet: 'Tarsis-4', icon: '🌍', system: 'Aurel-System', star: 'Aurel', pos: { x: 0.1, y: 0.22 } },
  { id: 'halcyon', planet: 'Halcyon-2', icon: '🪐', system: 'Lyra-System', star: 'Lyra', pos: { x: 0.46, y: 0.9 } },
  { id: 'nyx', planet: 'Nyx-3', icon: '🌑', system: 'Orm-System', star: 'Orm', pos: { x: 0.9, y: 0.36 } },
  { id: 'brandt', planet: 'Brandt-9', icon: '🌋', system: 'Cinder-System', star: 'Cinder', pos: { x: 0.34, y: 0.08 } },
  { id: 'sorrel', planet: 'Sorrel-5', icon: '🌎', system: 'Marek-System', star: 'Marek', pos: { x: 0.9, y: 0.88 } },
  { id: 'ilium', planet: 'Ilium-8', icon: '🪐', system: 'Tessar-System', star: 'Tessar', pos: { x: 0.6, y: 0.62 } },
  { id: 'vael', planet: 'Vael-1', icon: '🌕', system: 'Osk-System', star: 'Osk', pos: { x: 0.08, y: 0.46 } },
  // Reserve-Startwelten: werden erst gezogen, wenn mehr als 8 Spieler da sind (galaxySize.js)
  { id: 'orsk', planet: 'Orsk-7', icon: '🌍', system: 'Brenn-System', star: 'Brenn', pos: { x: 0.36, y: 0.65 } },
  { id: 'tavo', planet: 'Tavo-3', icon: '🪐', system: 'Hesk-System', star: 'Hesk', pos: { x: 0.04, y: 0.96 } },
  { id: 'ulmar', planet: 'Ulmar-4', icon: '🌑', system: 'Pell-System', star: 'Pell', pos: { x: 0.04, y: 0.04 } },
  { id: 'zeph', planet: 'Zeph-6', icon: '🌎', system: 'Ruun-System', star: 'Ruun', pos: { x: 0.66, y: 0.23 } },
];
const BY_ID = Object.fromEntries(START_WORLDS.map((w) => [w.id, w]));
const DEFAULT_ID = 'k7';

let takenSource = () => new Set();
/** Belegte Startwelten anderer Spieler (online.js setzt die Quelle aus Firestore). */
export const setTakenStartsSource = (fn) => { takenSource = typeof fn === 'function' ? fn : () => new Set(fn ?? []); };

/**
 * Zieht einen Startplaneten (rnd 0-1 injizierbar für Tests). Es sind so viele Startwelten frei, wie Spieler da sind (mindestens 8).
 * Belegte Startwelten (online) werden übersprungen; sind alle freigegebenen belegt, auch die Reserve, notfalls doppelt.
 */
export function rollStart(rnd = Math.random(), players = getPlayerCount(), taken = takenSource()) {
  const n = Math.min(START_WORLDS.length, startCountFor(players));
  let pool = START_WORLDS.slice(0, n).filter((w) => !taken.has(w.id));
  if (!pool.length) pool = START_WORLDS.filter((w) => !taken.has(w.id));
  if (!pool.length) pool = START_WORLDS.slice(0, n);
  return pool[Math.min(pool.length - 1, Math.floor(rnd * pool.length))].id;
}

export const startOf = (state) => BY_ID[state?.account?.start] ?? BY_ID[DEFAULT_ID];

let current = DEFAULT_ID;
const hooks = [];
/** Karten-Module melden sich an, damit ihre Daten dem Startplaneten folgen. */
export const onStartApplied = (fn) => { hooks.push(fn); fn(BY_ID[current]); };

/** Setzt Namen und Lage der Heimat in den gemeinsamen Datentabellen (idempotent, billig). */
export function applyStart(id) {
  const w = BY_ID[id] ?? BY_ID[DEFAULT_ID];
  if (w.id === current) return w;
  current = w.id;
  WORLD[0].name = w.planet;
  WORLD[0].icon = w.icon;
  SYSTEMS.s1.name = w.system;
  hooks.forEach((fn) => fn(w));
  return w;
}

/** Name des aktuellen Heimatplaneten (für Texte). */
export const homeName = () => BY_ID[current].planet;
/** Ersetzt den Standardnamen in festen Texten. */
export const withHome = (t) => (current === DEFAULT_ID ? t : String(t).replaceAll('Kepler-7', BY_ID[current].planet).replaceAll('Nova-System', BY_ID[current].system));
