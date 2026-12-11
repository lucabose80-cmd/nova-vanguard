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
};

/** Bevorzugte Schiffsklassen der Fraktionen: daran erkennt man auf der Karte den passenden Konter. */
export const FACTION_FLEETS = {
  rust: { name: 'Piratenrotte', mix: ['fighter', 'bomber', 'fighter', 'destroyer', 'bomber', 'fighter'] },
  swarm: { name: 'Brutschwarm', mix: ['fighter', 'fighter', 'bomber', 'fighter', 'frigate', 'fighter'] },
  iron: { name: 'Konzernverband', mix: ['destroyer', 'frigate', 'destroyer', 'bomber', 'frigate', 'destroyer'] },
  purge: { name: 'Verheerer-Schwarm', mix: ['bomber', 'destroyer', 'bomber', 'fighter', 'destroyer', 'bomber'] },
};
