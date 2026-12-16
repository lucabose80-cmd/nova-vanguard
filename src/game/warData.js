// Daten für Galaxiekrieg und Kommando (Prestige). Alle Zahlen zum Balancing hier.
import { MOONS, PLANET_TYPES } from './planetData.js';
import { GEN_PLANETS, GEN_SYSTEMS, GEN_LANES, GEN_JUMPS } from './galaxyGen.js';

/** Eigentümer-ID des lokalen Spielers. Online später die Firebase-UID. */
export const PLAYER = 'me';

/** KI-Fraktionen, die Planeten halten, angreifen und aufgegebene Planeten übernehmen. */
// Kampfstil der KI-Wachen im Krieg (wie Gebietsbosse): Angriffsmuster aus ATTACKS, Grundpanzerung
export const FACTION_TACTICS = {
  rust: { attacks: ['chaingun', 'buttStrike', 'firebomb', 'warCharge'] },
  swarm: { attacks: ['acidSpray', 'broodSwarm', 'toxicCloud', 'broodCall'] },
  iron: { attacks: ['rocketVolley', 'forgePlate', 'quake', 'orbitalStrike'], armor: 0.1 },
  purge: { attacks: ['broodSwarm', 'quake', 'toxicCloud', 'orbitalStrike'], armor: 0.05 },
};

// Angriffsart je Klasse, wenn Spielertrupps gegeneinander kämpfen (PvP) oder eine Garnison verteidigt
export const CLASS_ATTACK = {
  soldier: 'burst', guardian: 'bash', medic: 'spit', sniper: 'warCharge', hunter: 'shards', engineer: 'flame',
};

export const FACTIONS = {
  rust: { name: 'Rostklingen', icon: '\uE110', color: '#d9822b', power: 1.0, desc: 'Piratenbanden, greifen oft an' },
  swarm: { name: 'Der Schwarm', icon: '🪲', color: '#8bc34a', power: 1.1, desc: 'Xeno-Brut, zähe Garnisonen' },
  iron: { name: 'Eisenkonzern', icon: '🏭', color: '#7f9cc4', power: 1.2, desc: 'Androiden-Syndikat, stark befestigt' },
  purge: { name: 'Die Verheerer', icon: '☠️', color: '#b63cff', power: 1.3, desc: 'Fremde Invasoren, nur in den Nestern der Saison' },
};

/**
 * Herrschaftsboni: Schlüssel wie bei Synergien/Fahrzeugen (additive Anteile).
 * atk, hpPct, credits, heal, armor, boss, bossCredits + spezielle: offline (Stunden), discount (Markt).
 */
export const PLANET_BONUS = {
  credits: { label: 'Credits', fmt: (v) => `+${Math.round(v * 100)} % Credits` },
  atk: { label: 'Schaden', fmt: (v) => `+${Math.round(v * 100)} % Schaden` },
  hpPct: { label: 'Leben', fmt: (v) => `+${Math.round(v * 100)} % Leben` },
  heal: { label: 'Heilung', fmt: (v) => `+${Math.round(v * 100)} % Heilung` },
  boss: { label: 'Bossschaden', fmt: (v) => `+${Math.round(v * 100)} % Bossschaden` },
  armor: { label: 'Panzerung', fmt: (v) => `+${Math.round(v * 100)} % Panzerung` },
  discount: { label: 'Markt', fmt: (v) => `−${Math.round(v * 100)} % Marktpreise` },
};

const wp = (id, name, icon, tier, owner, bonus, regions, system) => ({ id, name, icon, tier, owner, bonus, regions, system });

/**
 * Die Galaxie: Jeder Spieler startet in einem eigenen Heimatsystem. Es ist anfangs abgegrenzt:
 * Feinde kommen erst hinein, wenn der Sprungpunkt offen ist (Tor gebaut oder freigekämpft).
 * Danach ist es umkämpft wie jedes andere System. Nur der Heimatplanet (Kepler-7) ist nie angreifbar.
 * Online liegen die Heimatsysteme aller Spieler am Rand derselben Galaxie.
 */
export const HOME_SYSTEM = 's1';
export const SYSTEMS = {
  s1: { name: 'Nova-System', home: true, desc: 'Dein Heimatsystem. Abgegrenzt, bis du den Sprungpunkt öffnest.', bonus: { name: 'Heimatwerften', icon: '🏗️', credits: 0.08 } },
  s2: { name: 'Vesta-Grenzsystem', desc: 'Erstes umkämpftes System hinter deinem Sprungpunkt', bonus: { name: 'Handelsroute', icon: '🛤️', credits: 0.12, discount: 0.05 } },
  s3: { name: 'Thal-System', desc: 'Xeno-Brutwelten', bonus: { name: 'Lebensnetz', icon: '🧬', heal: 0.2, hpPct: 0.05 } },
  s4: { name: 'Ferron-Kern', desc: 'Festung des Eisenkonzerns', bonus: { name: 'Rüstungsring', icon: '⚙️', atk: 0.06, armor: 0.05, boss: 0.15 } },
  // Erzeugte Rand- und Kernsysteme (galaxyGen.js)
  ...GEN_SYSTEMS,
};

/** Systembonus: gilt, wenn du in einem System ALLE Planeten besetzt (HQ) und auf jedem die Mehrheit der Gebiete hältst. */
export const SYSTEM_BONUS_PVP_KEYS = ['credits', 'discount', 'heal']; // im Spielerkampf zählen nur diese (kein Kampfvorteil gegen Schwächere)

/** Umkämpfte Planeten (meist 3 Gebiete, Monde 1). Typen, Monde und Sternbruch: planetData.js / world.js. */
export const SECTOR = {
  name: 'Nova-Galaxie',
  planets: [
    wp('h1', 'Glutwelt', '🔥', 1, 'rust', { credits: 0.1 }, ['Lavafelder', 'Schmiede', 'Glutkrater'], 's1'),
    wp('h2', 'Eisrand', '🧊', 1, 'rust', { hpPct: 0.08 }, ['Gletscher', 'Eisminen', 'Polarstation'], 's1'),
    wp('w1', 'Vesta Prime', '🟠', 1, 'rust', { credits: 0.15 }, ['Raffinerie', 'Schrottmond', 'Hafen'], 's2'),
    wp('w2', 'Korr', '🔴', 1, 'rust', { atk: 0.1 }, ['Arena', 'Waffenlager', 'Zollstation'], 's2'),
    wp('w4', 'Myrr', '🟤', 2, 'rust', { discount: 0.1 }, ['Schwarzmarkt', 'Söldnerquartier', 'Docks'], 's2'),
    wp('w3', 'Thal-9', '🟢', 2, 'swarm', { hpPct: 0.12 }, ['Brutfelder', 'Sporenwald', 'Kokonhöhlen'], 's3'),
    wp('w5', 'Okkara', '🟩', 3, 'swarm', { heal: 0.15 }, ['Lebenssümpfe', 'Nestturm', 'Königinnengrube'], 's3'),
    wp('w6', 'Ferron', '⚙️', 3, 'iron', { armor: 0.05 }, ['Gießerei', 'Panzerwerk', 'Prüfstand'], 's4'),
    wp('w7', 'Kobaltkrone', '🔷', 4, 'iron', { boss: 0.15 }, ['Kristallminen', 'Labore', 'Orbitalring'], 's4'),
    wp('w8', 'Nexus Ultima', '👁️', 5, 'iron', { credits: 0.25 }, ['Archiv', 'Kernreaktor', 'Konzernzentrale'], 's4'),
    // Erzeugte Planeten der Rand- und Kernsysteme (galaxyGen.js), halbe Stufen
    ...GEN_PLANETS.map((g) => ({ ...g, icon: PLANET_TYPES[g.type].icon, regions: [...g.regions] })),
    // Monde (planetData.js): ein Gebiet, Orbitalhoheit über den Mutterplaneten
    ...MOONS.map((m) => ({ ...m, regions: [...m.regions] })),
  ],
};

/** Flugrouten innerhalb eines Systems: Man kommt nur zu benachbarten Planeten. */
export const LANES = [
  ['p1', 'h1'], ['h1', 'h2'],
  ['w1', 'w2'], ['w1', 'w4'], ['w2', 'w4'],
  ['w3', 'w5'],
  ['w6', 'w7'], ['w7', 'w8'],
  ...GEN_LANES,
];

/**
 * Sprungpunkte zwischen Systemen. Gesperrt durch eine Blockade der Fraktion.
 * Öffnen: Sprungtor bauen (Credits) oder Blockade freikämpfen (Operation).
 * from: Planet (oder 'p1' = Kepler-7) auf deiner Seite, to: Eintrittsplanet im Zielsystem.
 */
export const JUMPS = {
  j1: { name: 'Sprungpunkt Nova–Vesta', from: 'p1', to: 'w1', tier: 1, faction: 'rust' },
  j2: { name: 'Sprungpunkt Vesta–Thal', from: 'w4', to: 'w3', tier: 2, faction: 'swarm' },
  j3: { name: 'Sprungpunkt Vesta–Ferron', from: 'w2', to: 'w6', tier: 3, faction: 'iron' },
  j4: { name: 'Sprungpunkt Thal–Ferron', from: 'w5', to: 'w7', tier: 4, faction: 'iron' },
  ...GEN_JUMPS,
};

export const WAR = {
  // Freischaltung: nach ganz Kepler-7 (wie Raumfahrt)
  // Garnisons-Stärke der KI pro Gebiet, gemessen am letzten Boss von Kepler-7 (Kampfkraft = Wurzel aus Schaden x Leben):
  // Stufe 1 = 0,5x dieses Bosses, jede Stufe x4 (Bot-Playtest: x2,5 war zu flach)
  garrison: { base: 0.6, step: 5 },
  // Beute pro erobertem Gebiet: Anteil der Kepler-7-Endboss-Belohnung, wächst je Stufe
  loot: { base: 0.5, step: 2, kills: 10 }, // kills: Beute = so viele Kills der vordersten Zone (skaliert mit dem Fortschritt)
  fortifyOnAbandon: 0.2, // aufgegebener Planet: KI-Garnison +20 %
  fortifyMax: 1.0,
  // Operation (Angriff auf ein Gebiet)
  opBaseTime: 240, // Sekunden pro Stufe (Stufe 5 = 20 Min.)
  roll: [0.85, 1.15], // (alt, nur noch für Anzeigen) Zufallsfaktor auf die Angriffsstärke
  // Siegchance = r^k / (r^k + 1) mit r = Angriff / Abwehr: gleich stark 50 %, 1,2x ≈ 75 %, 1,5x ≈ 92 %.
  // So entscheidet bei ähnlicher Stärke nicht immer derselbe (Bot-Test: vorher 88 % bei ähnlicher Stärke).
  winSteep: 6,
  // Hauptquartier: Erst wer die Mehrheit der Gebiete hält, kann es angreifen. Es ist hqMult-mal so stark wie ein Gebiet.
  // Bonus des Planeten: hqShare für das HQ, der Rest anteilig nach Gebieten.
  hqMult: 2,
  hqShare: 0.5,
  // Herrschaft
  diminish: 0.8, // n-ter Planet zählt 0.8^(n-1)
  baseCommandLimit: 3, // so viele Planeten ohne Überdehnung (dazu Logistik und Veteranen-Saisons)
  veteranCommand: 1, // je überstandener Saison (Konto) +1 Planet Kommandolimit ...
  veteranCommandMax: 2, // ... höchstens für 2 Saisons (Saison 3+: 8 Planeten = Heimat + 2 Systeme, mit Überdehnung 9)
  overreach: 1, // über dem Kommandolimit höchstens so viele Planeten mehr (mit Überdehnung), dann keine neuen
  overextendPenalty: 0.2, // Garnison -20 % pro Planet über dem Limit
  overextendFloor: 0.4,
  captureShield: 30 * 60, // Sekunden ohne Gegenangriff nach Eroberung
  // KI-Angriffe
  aiInterval: 20 * 60, // Sekunden zwischen KI-Angriffsversuchen
  aiDailyCap: 4, // höchstens so viele Angriffe auf dich pro Tag
  aiPowerRoll: [0.8, 1.2],
  aiOverextendAggro: 0.15, // KI +15 % Stärke pro Planet über Limit
  garrisonSize: 3, // Kader pro Planet
  retakeCooldown: 60 * 60, // eigener aufgegebener Planet erst nach 1 h wieder angreifbar
  // Prestige
  abandonPointsPerTier: 2, // pro Stufe bei voller Herrschaft
  holdBonusHours: 24, // +100 % Punkte pro 24 h gehalten
  holdBonusMax: 2, // höchstens +200 %
  minHoldHours: 6, // vorher gibt Aufgeben keine Punkte (gegen Aufgeben-Zurückerobern-Schleifen)
  repeatWindow: 7 * 24 * 3600, // erneutes Aufgeben desselben Planeten in diesem Zeitraum ...
  repeatFactor: 0.5, // ... gibt jeweils nur halb so viele Punkte
  retireMinLevel: 25,
  retireLevelStep: 25, // 1 Punkt je 25 Level
  retireRarity: { common: 1, rare: 1.5, epic: 2, legendary: 3 },
  mentorBonus: 0.03, // pro Ausbilder +3 % Schaden und Leben der Klasse
  mentorMax: 5,
  combatCap: 0.5, // Krieg + Kommando zusammen höchstens +50 % Schaden und +50 % Leben (Abstimmung Balancing)
  pvpCommandCap: 0.25, // im PvP zählen Kommando-Kampfboni höchstens +25 %
  logSize: 12,
  // Kraftunterschied: Ist der Angreifer mehr als ratio-mal stärker, bekommt der Verteidiger (Spieler) einen
  // Underdog-Bonus bis +maxBuff, und der Angreifer bekommt weniger Beute (bis minLoot).
  gap: { ratio: 2, maxBuff: 1.0, minLoot: 0.25 },
  // Fairness: KI-Angriffe höchstens so stark wie aiRelative x deine Teamstärke (schwache Spieler werden nicht überrollt);
  // dein letztes Gebiet nimmt dir niemand; im PvP darfst du nur Ziele mit mindestens minTargetRatio deiner Stärke angreifen.
  aiRelative: 0.8,
  minTargetRatio: 0.7,
  // Spielerkampf lohnt sich (Anteil der KI-Beute desselben Planeten, war.pvpLoot): erobern mehr als von der KI,
  // zurückerobern wie KI, Abwehr gibt ein Kopfgeld. Planeten bleiben Beute (wechseln den Besitzer).
  pvp: { captureLoot: 1.5, retakeLoot: 1.0, defendBounty: 0.5 },
  // Vergeltungsrecht: Wer ein Gebiet an einen Spieler verliert, darf genau dieses Gebiet so lange ohne 70-%-Regel zurückfordern.
  revengeTime: 24 * 3600,
  // Sprungpunkte: Blockade so stark wie ein Gebiet der Stufe x blockade; Tor kostet x Kepler-7-Endboss-Belohnung
  blockade: 2.5,
  gate: { base: 3, step: 3 },
  // Tor-Kontrolle: Wer ein Tor gebaut/freigekämpft oder besetzt hat, reist frei.
  // Alle anderen zahlen pro Operation Maut (Anteil der Beute am Zielplaneten) und brauchen länger.
  toll: { lootShare: 0.5, delay: 1.5 },
  // Reisezeit (Sekunden): KI-Flotten brauchen ai [min,max] bis zu deinem Ziel (Aufklärung verlängert die Vorwarnzeit),
  // dein Flug in ein neues System dauert systemHop extra. Alarm gibt der Garnison im Anflug +alarmBuff.
  travel: { ai: [240, 480], systemHop: 120, alarmBuff: 1.3 },
  // Ein fremd kontrolliertes Tor besetzen: Abwehr = Blockade x seize
  seize: 0.6,
};

/** Kommando-Baum: dauerhafte Skills. cost(n) = Punkte für Stufe n. */
export const COMMAND_TREE = {
  logistics: { name: 'Logistik', icon: '📦', max: 3, per: 1, desc: (v) => `+${v} Planeten ohne Überdehnung`, cost: (n) => 3 * n },
  firepower: { name: 'Feuerkraft', icon: '🔥', max: 10, per: 0.05, desc: (v) => `+${Math.round(v * 100)} % Schaden`, cost: (n) => n },
  plating: { name: 'Panzerplatten', icon: '🛡️', max: 10, per: 0.05, desc: (v) => `+${Math.round(v * 100)} % Leben`, cost: (n) => n },
  supply: { name: 'Nachschub', icon: '💰', max: 10, per: 0.08, desc: (v) => `+${Math.round(v * 100)} % Credits`, cost: (n) => n },
  fortify: { name: 'Befestigung', icon: '🏰', max: 10, per: 0.1, desc: (v) => `+${Math.round(v * 100)} % Garnisonsstärke`, cost: (n) => n },
  recon: { name: 'Aufklärung', icon: '🛰️', max: 5, per: 0.1, desc: (v) => `Operationen ${Math.round(v * 100)} % schneller`, cost: (n) => n + 1 },
  recruiting: { name: 'Anwerbung', icon: '🤝', max: 5, per: 0.05, desc: (v) => `−${Math.round(v * 100)} % Marktpreise`, cost: (n) => n + 1 },
  timewarp: { name: 'Zeitdehnung', icon: '⏩', max: 2, per: 1, desc: (v) => `Kampf wahlweise bis x${2 ** v} schneller (Krieg läuft normal)`, cost: (n) => (n === 1 ? 6 : 14) },
  standby: { name: 'Bereitschaft', icon: '⏱️', max: 4, per: 1, desc: (v) => `+${v} h Offline-Zeit`, cost: (n) => 2 * n },
  // Schaltbar im Kommando-Tab: überschüssige Credits verbessern automatisch das günstigste Teammitglied
  autopilot: { name: 'Auto-Upgrade', icon: '🤖', max: 1, per: 1, desc: () => 'Schalter: Credits über der Rücklage gehen automatisch ins günstigste Teammitglied', cost: () => 4 },
};

// Gesamtbestand der Galaxie. SYSTEMS, JUMPS und LANES zeigen nur die aktuell vorhandenen Systeme: Randsysteme
// kommen und gehen mit der Spielerzahl (galaxySize.js, world.applyWorld). Die ALL_-Tabellen behalten alles.
export const ALL_SYSTEMS = { ...SYSTEMS };
export const ALL_JUMPS = { ...JUMPS };
export const ALL_LANES = [...LANES];
