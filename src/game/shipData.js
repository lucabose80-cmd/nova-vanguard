// Raumschlachten: Schiffsklassen, Fraktionsflotten und alle Balancing-Zahlen an einer Stelle.
//
// Konterring (immer sichtbar, Owner-Regel: jede Mechanik eigen und erkennbar):
//   Jäger → Bomber → Zerstörer → Fregatte → Jäger
//   Bomber knacken außerdem Großkampfschiffe (Kreuzer, Kommandoschiffe).
// Begleitschiffe schirmen den Kreuzer ab: Solange ein Begleitschiff lebt, zielen nur Bomber auf den Kreuzer.

export const SHIP_CLASSES = {
  fighter: {
    name: 'Jäger', icon: '🛩️', hp: 40, dps: 8,
    beats: ['bomber'], desc: 'Schnell, fängt Bomber ab',
  },
  bomber: {
    name: 'Bomber', icon: '💣', hp: 50, dps: 9,
    beats: ['destroyer', 'capital'], desc: 'Torpedos gegen Zerstörer und Kreuzer',
  },
  destroyer: {
    name: 'Zerstörer', icon: '🚀', hp: 90, dps: 9,
    beats: ['frigate'], desc: 'Schwere Geschütze gegen Fregatten',
  },
  frigate: {
    name: 'Fregatte', icon: '🛡️', hp: 75, dps: 6,
    beats: ['fighter'], desc: 'Flak gegen Jäger',
  },
};
export const SHIP_IDS = Object.keys(SHIP_CLASSES);

/** Großkampfschiff an der Spitze jeder Flotte (eigener Kreuzer oder KI-Kommandoschiff). */
/** Fraktions-Look der Flotte (Schiffsbilder, rein optisch): Herkunftsschlüssel wie ORIGINS, terran = Legion. */
export const ALL_LOOKS = ['terran', 'android', 'xeno', 'pirate', 'order', 'helix'];
/** Davon im Spiel wählbar: nur Looks mit vollständigem Schiffssatz (Kreuzer, 5 Typen, 4 Begleiter) in public/art/h2. */
export const FLEET_LOOKS = ['terran'];

export const CAPITAL = { name: 'Kreuzer', icon: '🚢', hp: 240, dps: 14 };

export const FLEET = {
  counterMult: 2, // Schaden gegen die Klasse, die man kontert
  levelStep: 1.2, // Leben und Schaden je Stufe
  maxLevel: 20,
  cruiserMaxLevel: 5,
  starter: ['fighter', 'frigate'], // jeder neue Kreuzer läuft mit zwei Begleitschiffen vom Stapel
  slots: (cruiserLevel) => 2 + cruiserLevel, // Begleitplätze: Stufe 1 = 3, Stufe 5 = 7
  // Preise in "Kills der vordersten Zone" (wie Anwerbungen), damit sie mit dem Fortschritt mitwachsen
  cost: { build: 25, upgrade: 12, upgradeGrowth: 1.4, cruiser: 60, cruiserGrowth: 2.2, minCredits: 400 },
  repair: { escort: 15 * 60, capital: 30 * 60 }, // Sekunden Kriegszeit, bis ein zerstörtes Schiff wieder fliegt
  battle: { dt: 0.5, maxTime: 90, crit: 0.12 }, // Volltreffer x2 bringen etwas Glück ins Gefecht
  // Folgen einer Schlacht
  support: 0.25, // Orbit gesichert: Landung bis +25 % Kampfkraft (anteilig nach überlebender Flotte)
  orbitDown: 30 * 60, // so lange ist die Orbitalwache nach einer Niederlage weg
  orbitFreeDef: 0.9, // Abwehr am Boden, solange der Orbit frei ist (gilt für alle eigenen Operationen)
  intercept: 0.7, // abgefangener KI-Angriff kommt nur mit 70 % an
  postIntercept: 0.55, // ... mit stationierter Verteidigungsflotte am Zielplaneten nur mit 55 %
  postMax: 1, // Verteidigungsflotten je besetztem Planeten
  contested: 0.85, // Landung ohne gewonnenen Orbit (Raumschlacht verloren): Bodenkraft x0,85
  retreat: { time: 5 * 60, lossChance: 0.5, capitalChance: 0.3, repairMult: 1.5 }, // Rückflug nach verlorener Boden- UND Raumschlacht
  // KI-Orbitalwache je Planetenstufe
  guard: { baseShips: 1, shipsPerTier: 1, maxShips: 6, levelPerTier: 2, fortLevels: 3 },
  // Spielerkampf: Stufen über dem Deckel zählen nur halb (Späteinsteiger, wie der PvP-Deckel am Boden)
  pvpLevelCap: 8,
  chanceSims: 24,
  retype: 0.6, // Umrüsten des Kreuzertyps: x Preis des Kreuzerplatzes
  refocus: 0.5, // Umrüsten der Station: x Stationspreis
};

/** Bevorzugte Schiffsklassen der Fraktionen: daran erkennt man auf der Karte den passenden Konter. */
export const FACTION_FLEETS = {
  rust: { name: 'Piratenrotte', mix: ['fighter', 'bomber', 'fighter', 'destroyer', 'bomber', 'fighter'] },
  swarm: { name: 'Brutschwarm', mix: ['fighter', 'fighter', 'bomber', 'fighter', 'frigate', 'fighter'] },
  iron: { name: 'Konzernverband', mix: ['destroyer', 'frigate', 'destroyer', 'bomber', 'frigate', 'destroyer'] },
  purge: { name: 'Verheerer-Schwarm', mix: ['bomber', 'destroyer', 'bomber', 'fighter', 'destroyer', 'bomber'] },
};

// ---------- Kreuzer-Typen und Stations-Ausrichtungen ----------
// Jeder Typ hat eine klare Stärke und eine klare Schwäche. Kontexte: 'assault' = Angriff auf Orbitalwachen und
// Stationen, 'defend' = Verteidigung (Station, Abfangen, Stationierung). base gilt immer, ctx zusätzlich.
export const CRUISER_TYPES = {
  line: {
    name: 'Linienkreuzer', icon: '🚢', short: 'Linie', slots: 0, base: { hp: 1, dps: 1 }, ctx: {},
    pro: 'Ausgewogen, in jeder Lage brauchbar', con: 'Kein Spezialist',
  },
  carrier: {
    name: 'Träger', icon: '🛫', short: 'Träger', slots: 2, base: { hp: 0.85, dps: 0.8 }, ctx: {},
    pro: '+2 Begleitplätze (größere Flotte)', con: 'Der Träger selbst ist schwächer (-15 % Rumpf, -20 % Feuer)',
  },
  battle: {
    name: 'Schlachtkreuzer', icon: '💥', short: 'Schlacht', slots: -1, base: { hp: 0.95, dps: 1.4 }, ctx: {},
    pro: '+40 % Feuerkraft', con: '1 Begleitplatz weniger, etwas dünnerer Rumpf',
  },
  siege: {
    name: 'Belagerungskreuzer', icon: '🎯', short: 'Belagerung', slots: 0, base: { hp: 1, dps: 0.9 }, ctx: { assault: { hp: 1.1, dps: 1.7 }, defend: { dps: 0.8 } },
    pro: 'Stark gegen Orbitalwachen und Stationen (+70 % Feuer)', con: 'Schwächer in der Verteidigung und im freien Kampf',
  },
  lander: {
    name: 'Landungsträger', icon: '🛬', short: 'Landung', slots: 0, landing: true, base: { hp: 1, dps: 0.7 }, ctx: {},
    pro: 'Nur er nimmt Planeten ein: lädt 2 + Kasernenstufe Kompanien', con: 'Schwaches Bordfeuer (-30 %), ohne Kompanien nutzlos',
  },
  guard: {
    name: 'Wachkreuzer', icon: '🛡️', short: 'Wache', slots: 0, base: { hp: 1.1, dps: 0.9 }, ctx: { defend: { hp: 1.35, dps: 1.25 }, assault: { dps: 0.85 } },
    pro: 'Stark in der Verteidigung (+35 % Rumpf, +25 % Feuer)', con: 'Schwach im Angriff',
  },
};
export const CRUISER_TYPE_IDS = Object.keys(CRUISER_TYPES);
export const cruiserTypeDef = (id) => CRUISER_TYPES[id] ?? CRUISER_TYPES.line;
/** Rumpf- und Feuerfaktor eines Typs im Kontext (null = nur base). */
export function typeMods(typeId, ctx = null) {
  const t = cruiserTypeDef(typeId);
  const c = (ctx && t.ctx[ctx]) || {};
  return { hp: t.base.hp * (c.hp ?? 1), dps: t.base.dps * (c.dps ?? 1) };
}

/**
 * Stations-Ausrichtung (eine pro Station, Umrüsten kostet viel). repair = Faktor auf Reparaturzeiten,
 * repairCost = Faktor auf Sofortreparatur, ship = Faktor auf Preise für Begleitschiffe, towers = Stufen für die Stationsabwehr,
 * garrison = Garnisonsfaktor im Stationssystem, docks = zusätzliche Docks, range = zusätzliche Sprünge Reichweite.
 */
export const STATION_FOCI = {
  standard: { name: 'Standardstation', icon: '🛰️', short: 'Standard', repair: 1, repairCost: 1, ship: 1, towers: 0, garrison: 1.15, docks: 0, range: 0, pro: 'Ausgewogen', con: 'Kein Schwerpunkt' },
  yard: { name: 'Werft', icon: '🛠️', short: 'Werft', repair: 0.5, repairCost: 0.6, ship: 0.85, towers: -1, garrison: 1.15, docks: 0, range: 0, pro: 'Reparaturen in halber Zeit, Sofortreparatur -40 %, Begleitschiffe -15 %', con: 'Schwächere Geschütztürme (-1 Stufe)' },
  fort: { name: 'Festung', icon: '🏰', short: 'Festung', repair: 1.25, repairCost: 1, ship: 1, towers: 1, garrison: 1.3, docks: 0, range: 0, pro: 'Türme +1 Stufe, Garnisonen im System +30 %', con: 'Reparaturen dauern 25 % länger' },
  command: { name: 'Kommandoposten', icon: '📡', short: 'Kommando', repair: 1, repairCost: 1, ship: 1, towers: -1, garrison: 1.15, docks: 1, range: 1, pro: '+1 Dock (auch auf Stufe 3 ein 4. Kreuzer), Reichweite +1 Sprung', con: 'Schwächere Geschütztürme (-1 Stufe)' },
};
export const STATION_FOCUS_IDS = Object.keys(STATION_FOCI);
export const focusDef = (id) => STATION_FOCI[id] ?? STATION_FOCI.standard;

/** Teamfarben für Raumschlachten: sie machen eigene und gegnerische Schiffe auch bei gleichem Typ und gleicher Fraktion unterscheidbar. */
export const TEAM_COLORS = {
  a: { name: 'Du', rim: '#2f8bff', glow: '#7fc4ff', tag: '#4fa8ff' },
  b: { name: 'Gegner', rim: '#ff3b3b', glow: '#ff8a7a', tag: '#ff5a4a' },
};
