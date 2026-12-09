// Statische Spieldaten: Klassen, Seltenheiten, Namen und die Welt.

// Klassen. rig: welche Figur im Kampf gezeichnet wird (bis eigene Figuren existieren).
export const CLASSES = {
  soldier: { name: 'Sturmsoldat', icon: '🔫', atk: 10, hp: 100, heal: 0, desc: 'Rückgrat jedes Trupps', rig: 'soldier' },
  guardian: { name: 'Bollwerk', icon: '🛡️', atk: 4, hp: 240, heal: 0, desc: 'Steht vorne und fängt Feuer ab', rig: 'guardian' },
  medic: { name: 'Feldsanitäter', icon: '💉', atk: 3, hp: 90, heal: 5, desc: 'Hält den Trupp im Gefecht', rig: 'medic' },
  sniper: { name: 'Scharfschütze', icon: '🎯', atk: 18, hp: 60, heal: 0, desc: 'Tödlich auf Distanz, wenig Leben', rig: 'sniper' },
  hunter: { name: 'Kopfgeldjäger', icon: '🪖', atk: 14, hp: 85, heal: 0, desc: 'Jagt Ziele mit hohem Kopfgeld', rig: 'soldier' },
  engineer: { name: 'Techniker', icon: '🔧', atk: 7, hp: 110, heal: 0, desc: 'Baut Geschütze und sabotiert den Feind', rig: 'soldier' },
};

// Unterklassen: Werte-Faktoren, ggf. eine feste Eigenschaft (perk) und Flugfähigkeit.
export const SUBCLASSES = {
  vanguard: { classId: 'soldier', name: 'Frontkämpfer', desc: '+20 % Leben, +10 % Schaden', mods: { atk: 1.1, hp: 1.2 } },
  grenadier: { classId: 'soldier', name: 'Grenadier', desc: '+30 % Schaden, −10 % Leben', mods: { atk: 1.3, hp: 0.9 } },
  shieldbearer: { classId: 'guardian', name: 'Schildträger', desc: 'Trägt einen Schildgenerator', mods: {}, perk: 'shield' },
  colossus: { classId: 'guardian', name: 'Koloss', desc: '+40 % Leben', mods: { hp: 1.4 } },
  fieldmedic: { classId: 'medic', name: 'Sanitäter', desc: '+30 % Heilung', mods: { heal: 1.3 } },
  dronedoc: { classId: 'medic', name: 'Drohnenarzt', desc: 'Begleitet von einer Heildrohne', mods: {}, perk: 'healDrone' },
  marksman: { classId: 'sniper', name: 'Präzisionsschütze', desc: '+15 % Schaden', mods: { atk: 1.15 } },
  scout: { classId: 'sniper', name: 'Späher', desc: 'Schwebt auf einer Plattform (Luftplatz)', mods: { hp: 0.9 }, flying: true },
  jetpack: { classId: 'hunter', name: 'Jetpack-Jäger', desc: 'Fliegt mit Jetpack (Luftplatz), +10 % Schaden', mods: { atk: 1.1 }, flying: true },
  trapper: { classId: 'hunter', name: 'Fallensteller', desc: 'Kassiert Kopfgeld bei Bossen', mods: {}, perk: 'bounty' },
  turret: { classId: 'engineer', name: 'Geschützbauer', desc: 'Stellt ein Geschütz auf (braucht keinen Platz)', mods: {}, perk: 'combatDrone' },
  saboteur: { classId: 'engineer', name: 'Saboteur', desc: 'Schwächt Gegner: Team macht mehr Schaden', mods: {}, perk: 'sabotage' },
};

export const subclassesOf = (classId) => Object.keys(SUBCLASSES).filter((k) => SUBCLASSES[k].classId === classId);

// price: Preisfaktor im Rekrutierungsmarkt, traits: Anzahl Eigenschaften
export const RARITIES = {
  common: { name: 'Gewöhnlich', mult: 1, weight: 70, price: 1, traits: 1 },
  rare: { name: 'Selten', mult: 1.5, weight: 25, price: 2.2, traits: 1 },
  epic: { name: 'Episch', mult: 2.25, weight: 5, price: 5, traits: 2 },
};

// Fraktion (Herkunft): zweite Achse für Team-Synergien neben der Klasse.
export const ORIGINS = {
  terran: { name: 'Terranische Legion', short: 'Legion', icon: '🎖️', desc: 'Gedrillte Elitetruppen der Erde' },
  android: { name: 'Kriegsandroiden', short: 'Androiden', icon: '🤖', desc: 'Gepanzerte Kampfmaschinen' },
  xeno: { name: 'Xeno-Söldner', short: 'Xeno', icon: '👽', desc: 'Fremdwesen, die für Credits kämpfen und sich selbst heilen' },
  pirate: { name: 'Randwelt-Piraten', short: 'Piraten', icon: '🏴‍☠️', desc: 'Plündern alles, was nicht festgeschraubt ist' },
};

// Eigenschaften: jeder Charakter hat 1 (Episch: 2). Werte werden in engine.js ausgewertet.
// self: wirkt nur auf den Charakter selbst, team: wirkt auf das ganze Team.
export const TRAITS = {
  shield: { name: 'Schildgenerator', icon: '🛡️', desc: 'Team erleidet 10 % weniger Schaden', team: { armor: 0.1 } },
  overcharge: { name: 'Überladung', icon: '⚡', desc: '+30 % eigener Schaden', self: { atk: 0.3 } },
  bossHunter: { name: 'Großwildjäger', icon: '🎯', desc: '+60 % eigener Schaden gegen Bosse', self: { boss: 0.6 } },
  tough: { name: 'Panzerhaut', icon: '🧱', desc: '+35 % eigene Lebenspunkte', self: { hp: 0.35 } },
  leader: { name: 'Anführer', icon: '⭐', desc: 'Ganzes Team +8 % Schaden', team: { atk: 0.08 } },
  scavenger: { name: 'Plünderer', icon: '💰', desc: '+10 % Credits aus Kämpfen', team: { credits: 0.1 } },
  combatDrone: { name: 'Kampfdrohne', icon: '🛸', desc: 'Drohne schießt mit (+4 Schaden/s, braucht keinen Platz)', self: { droneAtk: 4 }, drone: true },
  healDrone: { name: 'Heildrohne', icon: '✚', desc: 'Drohne heilt das Team (+3/s, braucht keinen Platz)', self: { healFlat: 3 }, drone: true },
  shieldDrone: { name: 'Schilddrohne', icon: '🔰', desc: 'Drohne schirmt ab: Team −6 % Schaden', team: { armor: 0.06 }, drone: true },
  jetpack: { name: 'Jetpack', icon: '🚀', desc: 'Kann fliegen und den Luftplatz besetzen', flying: true },
  bounty: { name: 'Kopfgeld', icon: '💀', desc: '+40 % eigener Boss-Schaden, Team +25 % Boss-Credits', self: { boss: 0.4 }, team: { bossCredits: 0.25 } },
  sabotage: { name: 'Sabotage', icon: '💣', desc: 'Gegner geschwächt: Team macht +10 % Schaden', team: { weaken: 0.1 } },
};

// Synergien: aktiv ab einer Anzahl passender Teammitglieder. Stufen steigen mit der Anzahl.
export const SYNERGIES = [
  { id: 'terran', kind: 'origin', key: 'terran', name: 'Legionsdoktrin', tiers: [
    { count: 2, bonus: { atk: 0.15 }, text: '+15 % Schaden' },
    { count: 3, bonus: { atk: 0.3 }, text: '+30 % Schaden' },
    { count: 4, bonus: { atk: 0.5 }, text: '+50 % Schaden' },
  ] },
  { id: 'android', kind: 'origin', key: 'android', name: 'Stahlverbund', tiers: [
    { count: 2, bonus: { armor: 0.12 }, text: '−12 % erlittener Schaden' },
    { count: 3, bonus: { armor: 0.25 }, text: '−25 % erlittener Schaden' },
    { count: 4, bonus: { armor: 0.4 }, text: '−40 % erlittener Schaden' },
  ] },
  { id: 'xeno', kind: 'origin', key: 'xeno', name: 'Schwarmbewusstsein', tiers: [
    { count: 2, bonus: { regen: 0.015 }, text: 'Team regeneriert 1,5 % HP/s' },
    { count: 3, bonus: { regen: 0.035 }, text: 'Team regeneriert 3,5 % HP/s' },
    { count: 4, bonus: { regen: 0.06 }, text: 'Team regeneriert 6 % HP/s' },
  ] },
  { id: 'pirate', kind: 'origin', key: 'pirate', name: 'Beuterecht', tiers: [
    { count: 2, bonus: { credits: 0.2 }, text: '+20 % Credits' },
    { count: 3, bonus: { credits: 0.4 }, text: '+40 % Credits' },
    { count: 4, bonus: { credits: 0.7 }, text: '+70 % Credits' },
  ] },
  { id: 'soldier', kind: 'class', key: 'soldier', name: 'Feuerlinie', tiers: [
    { count: 2, bonus: { atk: 0.12 }, text: '+12 % Schaden' },
  ] },
  { id: 'guardian', kind: 'class', key: 'guardian', name: 'Schildwall', tiers: [
    { count: 2, bonus: { armor: 0.15 }, text: '−15 % erlittener Schaden' },
  ] },
  { id: 'medic', kind: 'class', key: 'medic', name: 'Feldlazarett', tiers: [
    { count: 2, bonus: { heal: 0.5 }, text: '+50 % Heilung' },
  ] },
  { id: 'sniper', kind: 'class', key: 'sniper', name: 'Kreuzfeuer', tiers: [
    { count: 2, bonus: { boss: 0.4 }, text: '+40 % Schaden gegen Bosse' },
  ] },
  { id: 'hunter', kind: 'class', key: 'hunter', name: 'Jagdrudel', tiers: [
    { count: 2, bonus: { boss: 0.25, bossCredits: 0.5 }, text: '+25 % Boss-Schaden, +50 % Boss-Credits' },
  ] },
  { id: 'engineer', kind: 'class', key: 'engineer', name: 'Feldwerkstatt', tiers: [
    { count: 2, bonus: { drone: 1 }, text: 'Drohnen und Geschütze doppelt so stark' },
  ] },
  { id: 'air', kind: 'flying', key: 'flying', name: 'Luftunterstützung', tiers: [
    { count: 2, bonus: { atk: 0.1 }, text: '2 Flieger im Team: +10 % Schaden' },
  ] },
  { id: 'allround', kind: 'distinct', key: 'classId', name: 'Gemischter Trupp', tiers: [
    { count: 4, bonus: { atk: 0.1, hpPct: 0.1 }, text: '4 verschiedene Klassen: +10 % Schaden und Leben' },
    { count: 5, bonus: { atk: 0.2, hpPct: 0.2 }, text: '5 verschiedene Klassen: +20 % Schaden und Leben' },
  ] },
];

export const MAX_ARMOR = 0.6; // höchstens 60 % Schadensreduktion
// Kaderplätze: Start 8, +2 pro erobertem Gebiet (später Basis/Station/Schiff), höchstens 40.
export const ROSTER = { base: 8, perRegion: 2, max: 40 };
export const MAX_ROSTER = ROSTER.max;
// Markt-Kontingent pro Runde (bis zur nächsten automatischen Auswahl)
export const MARKET_HIRES = 3; // so viele Anwerbungen pro Runde
export const MARKET_REROLLS = 3; // so oft gegen Credits neu auswählen pro Runde
export const DISMISS_REFUND = 0.3; // Anteil der Upgrade-Kosten, der beim Entlassen zurückkommt
export const MARKET_SIZE = 5;
export const MARKET_REFRESH = 600; // Sekunden bis neue Kandidaten kommen

export const NAMES = [
  'Vega', 'Orion', 'Lyra', 'Kael', 'Nova', 'Rhea', 'Juno', 'Talos', 'Zara', 'Ixar',
  'Mira', 'Dax', 'Sol', 'Ceres', 'Riven', 'Tycho', 'Asha', 'Bront', 'Elara', 'Kepler',
];

// Einsatz-Slots: 4 am Boden, 1 in der Luft (nur für Flieger). Flieger dürfen auch auf Bodenplätze.
// Später erweitern Fahrzeuge die Plätze.
export const TEAM_SLOTS = { ground: 4, air: 1 };
export const MAX_TEAM_SIZE = TEAM_SLOTS.ground + TEAM_SLOTS.air;

// Fahrzeuge: ein Fahrzeugplatz. Bodenfahrzeuge nach Gebiet 1 (und nötig für weitere Gebiete),
// Luftfahrzeuge nach Gebiet 3.
// slots: zusätzliche Einsatzplätze (fest), bonus: Prozent-Boni, die mit dem Fahrzeug-Level wachsen.
export const VEHICLES = {
  transport: {
    name: 'Truppentransporter', icon: '🚚', cost: 400, kind: 'ground',
    desc: 'Gepanzerter Transporter: +1 Bodenplatz, +10 % Leben',
    slots: { ground: 1 }, bonus: { hpPct: 0.1 },
  },
  walker: {
    name: 'Kampfläufer', icon: '🦿', cost: 700, kind: 'ground',
    desc: 'Zweibeiniger Läufer mit Bordkanone: +20 % Schaden, −8 % erlittener Schaden',
    slots: {}, bonus: { atk: 0.2, armor: 0.08 },
  },
  medevac: {
    name: 'Sanitätsgleiter', icon: '🚑', cost: 1500, kind: 'air',
    desc: 'Fliegendes Lazarett: +30 % Heilung, Team regeneriert 1 % HP/s',
    slots: {}, bonus: { heal: 0.3, regen: 0.01 },
  },
  gunship: {
    name: 'Kanonenboot', icon: '🚁', cost: 2500, kind: 'air',
    desc: 'Schwebendes Kanonenboot: +1 Luftplatz, +10 % Schaden',
    slots: { air: 1 }, bonus: { atk: 0.1 },
  },
};
export const VEHICLE_MAX_LEVEL = 10;

// ---------- Welt ----------
// Planet > Gebiet > Zone 1-20. Zone 20 ist die Boss-Zone mit dem Gebietsboss.
// Jedes Gebiet hat 4 Abschnitte (Zonen 1-5, 6-10, 11-15, 16-20) mit eigenem Gegnertyp.
// Grafik: Hintergrund pro Gebiet (src/pixel/biomes.js, Schlüssel = Gebiets-ID), variiert je Abschnitt.

export const ZONES_PER_REGION = 20;
export const ZONES_PER_SECTION = 5;
export const WAVES_PER_ZONE = 15;

// Gegnertypen: Faktoren auf die Grundwerte der Zone. sprite = Vorschlag für die Grafik.
export const ENEMY_TYPES = {
  scrapbot: { name: 'Schrott-Bot', icon: '🤖', hp: 1, atk: 1 },
  scrapGunner: { name: 'Schrott-Schütze', icon: '🔫', hp: 0.8, atk: 1.3 },
  raiderGrunt: { name: 'Plünderer-Fußvolk', icon: '🏴‍☠️', hp: 1.2, atk: 1 },
  raiderHeavy: { name: 'Schwerer Plünderer', icon: '👹', hp: 1.5, atk: 1.1 },
  shardling: { name: 'Splitterling', icon: '💎', hp: 0.9, atk: 1.1 },
  shardSpitter: { name: 'Splitterspucker', icon: '🔷', hp: 0.7, atk: 1.5 },
  crystalBrute: { name: 'Kristallschläger', icon: '🗿', hp: 1.6, atk: 0.8 },
  prismGuard: { name: 'Prismenwächter', icon: '⚔️', hp: 1.3, atk: 1.2 },
  bogCrawler: { name: 'Sumpfkriecher', icon: '🐌', hp: 1.3, atk: 0.9 },
  acidSpitter: { name: 'Säurespucker', icon: '🦎', hp: 0.8, atk: 1.4 },
  bogMutant: { name: 'Sumpfmutant', icon: '🧟', hp: 1.4, atk: 1 },
  hiveGuard: { name: 'Brutwächter', icon: '🪲', hp: 1.5, atk: 1 },
  ashCultist: { name: 'Aschekultist', icon: '🕯️', hp: 0.9, atk: 1.3 },
  flamer: { name: 'Flammenwerfer', icon: '🔥', hp: 1.1, atk: 1.2 },
  magmaBrute: { name: 'Magmaschläger', icon: '🌋', hp: 1.6, atk: 1 },
  ashPriest: { name: 'Aschepriester', icon: '🛐', hp: 1.2, atk: 1.3 },
  sentryBot: { name: 'Wachbot', icon: '🛡️', hp: 1, atk: 1.2 },
  assaultBot: { name: 'Sturmbot', icon: '🤖', hp: 1, atk: 1.4 },
  heavyMech: { name: 'Schwerer Mech', icon: '🦾', hp: 1.8, atk: 1 },
  eliteDroid: { name: 'Elitedroide', icon: '💀', hp: 1.4, atk: 1.3 },
};

const region = (id, name, sections, boss) => ({ id, name, sections, boss });
const sec = (name, enemy) => ({ name, enemy });

export const WORLD = [
  {
    id: 'p1',
    name: 'Kepler-7',
    icon: '🪐',
    regions: [
      region('r1', 'Rostwüste', [
        sec('Absturzstelle', 'scrapbot'), sec('Schrottfelder', 'scrapGunner'),
        sec('Canyon der Echos', 'raiderGrunt'), sec('Plünderer-Lager', 'raiderHeavy'),
      ], { name: 'Kriegsherr Varok', icon: '👹', sprite: 'raider' }),
      region('r2', 'Kristallebene', [
        sec('Splitterfeld', 'shardling'), sec('Prismenhain', 'shardSpitter'),
        sec('Klingenschlucht', 'crystalBrute'), sec('Kristallzitadelle', 'prismGuard'),
      ], { name: 'Kristalltyrann', icon: '🗿', sprite: 'crystalTyrant' }),
      region('r3', 'Säuresümpfe', [
        sec('Nebelufer', 'bogCrawler'), sec('Piratenstege', 'acidSpitter'),
        sec('Giftgruben', 'bogMutant'), sec('Brutnester', 'hiveGuard'),
      ], { name: 'Brutkönigin', icon: '🪲', sprite: 'hiveQueen' }),
      region('r4', 'Ascheberge', [
        sec('Aschehänge', 'ashCultist'), sec('Glutfelder', 'flamer'),
        sec('Lavaströme', 'magmaBrute'), sec('Aschebastion', 'ashPriest'),
      ], { name: 'Glutfürst Kragh', icon: '🌋', sprite: 'emberLord' }),
      region('r5', 'Fabrikruinen', [
        sec('Verladehof', 'sentryBot'), sec('Fließbandhallen', 'assaultBot'),
        sec('Schmelzwerk', 'heavyMech'), sec('Kommandozentrale', 'eliteDroid'),
      ], { name: 'Kriegsschmiede', icon: '🏭', sprite: 'warforge' }),
    ],
  },
  {
    id: 'p2',
    name: 'Hyperion',
    icon: '🌑',
    regions: [
      region('r1', 'Mondkrater', [sec('Landezone', 'scrapbot'), sec('Kraterrand', 'scrapGunner'), sec('Tiefe Mulde', 'raiderGrunt'), sec('Außenposten', 'raiderHeavy')], { name: 'Kraterbaron', icon: '👹', sprite: 'raider' }),
      region('r2', 'Eisspalten', [sec('Gletscherfuß', 'shardling'), sec('Frostgrat', 'shardSpitter'), sec('Eishöhlen', 'crystalBrute'), sec('Frostfestung', 'prismGuard')], { name: 'Frostkommandant', icon: '❄️', sprite: 'prismGuard' }),
      region('r3', 'Sturmebene', [sec('Windbruch', 'ashCultist'), sec('Blitzfelder', 'flamer'), sec('Sturmauge', 'magmaBrute'), sec('Donnerturm', 'ashPriest')], { name: 'Sturmtitan', icon: '⚡', sprite: 'ashPriest' }),
      region('r4', 'Schwarzwerft', [sec('Docks', 'sentryBot'), sec('Trockendock', 'assaultBot'), sec('Reaktor', 'heavyMech'), sec('Werftleitung', 'eliteDroid')], { name: 'Werftmeister', icon: '🏭', sprite: 'eliteDroid' }),
      region('r5', 'Hyperion-Zitadelle', [sec('Vorhof', 'raiderHeavy'), sec('Wehrgänge', 'prismGuard'), sec('Thronhalle', 'ashPriest'), sec('Kommandobrücke', 'eliteDroid')], { name: 'Hochkommandant Ixar', icon: '👑', sprite: 'raider' }),
    ],
  },
];

/** Planet- und Gebiets-Index für Lookups und Skalierung. */
export function findRegion(planetId, regionId) {
  const pi = WORLD.findIndex((p) => p.id === planetId);
  const planet = WORLD[pi];
  const ri = planet ? planet.regions.findIndex((r) => r.id === regionId) : -1;
  return { planet, region: planet?.regions[ri], pi, ri };
}

/** Laufende Nummer eines Gebiets über alle Planeten (0 = erstes Gebiet). */
export function regionOrdinal(planetId, regionId) {
  const { pi, ri } = findRegion(planetId, regionId);
  let n = 0;
  for (let i = 0; i < pi; i++) n += WORLD[i].regions.length;
  return n + ri;
}
