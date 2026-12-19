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
  grenadier: { classId: 'soldier', name: 'Grenadier', desc: '+30 % Schaden, −10 % Leben, stört Ladeangriffe etwas', mods: { atk: 1.3, hp: 0.9 } },
  shieldbearer: { classId: 'guardian', name: 'Schildträger', desc: 'Trägt einen Schildgenerator, blockt Nahkampf', mods: {}, perk: 'shield' },
  colossus: { classId: 'guardian', name: 'Koloss', desc: '+40 % Leben, blockt Nahkampf am stärksten', mods: { hp: 1.4 } },
  fieldmedic: { classId: 'medic', name: 'Sanitäter', desc: '+30 % Heilung, reinigt Gift', mods: { heal: 1.3 } },
  dronedoc: { classId: 'medic', name: 'Drohnenarzt', desc: 'Begleitet von einer Heildrohne, reinigt Gift', mods: {}, perk: 'healDrone' },
  marksman: { classId: 'sniper', name: 'Präzisionsschütze', desc: '+15 % Schaden, unterbricht Ladeangriffe', mods: { atk: 1.15 } },
  scout: { classId: 'sniper', name: 'Späher', desc: 'Schwebt (Luftplatz), unterbricht Ladeangriffe', mods: { hp: 0.9 }, flying: true },
  jetpack: { classId: 'hunter', name: 'Jetpack-Jäger', desc: 'Fliegt mit Jetpack (Luftplatz), +10 % Schaden', mods: { atk: 1.1 }, flying: true },
  trapper: { classId: 'hunter', name: 'Fallensteller', desc: 'Kassiert Kopfgeld bei Bossen, Fallen unterbrechen Ladeangriffe', mods: {}, perk: 'bounty' },
  turret: { classId: 'engineer', name: 'Geschützbauer', desc: 'Stellt ein Geschütz auf, das mitschießt (braucht keinen Platz)', mods: {}, perk: 'combatDrone' },
  saboteur: { classId: 'engineer', name: 'Saboteur', desc: 'Schwächt Gegner, unterbricht Ladeangriffe stark', mods: {}, perk: 'sabotage' },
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
  pirate: { name: 'Randwelt-Piraten', short: 'Piraten', icon: '\uE110', desc: 'Plündern alles, was nicht festgeschraubt ist' },
  order: { name: 'Aschenorden', short: 'Orden', icon: '🔥', desc: 'Kriegermönche mit Glutklingen, die Treffern ausweichen' },
  helix: { name: 'Helix-Konzern', short: 'Helix', icon: '🧬', desc: 'Elite-Konzernsöldner mit Zielrechnern für kritische Treffer' },
  guild: { name: 'Freihändler-Gilde', short: 'Gilde', icon: '🤝', desc: 'Händler mit Geleitschutz, deren Einsatz sich mit jedem Abschuss mehr auszahlt' },
  militia: { name: 'Grenzsiedler-Miliz', short: 'Miliz', icon: '🏠', desc: 'Zähe Kolonisten, die sich eingraben und jede Stellung halten' },
  syndicate: { name: 'Schattensyndikat', short: 'Syndikat', icon: '🗝️', desc: 'Spione und Giftmischer, deren Nervengift jeden Gegner langsam zersetzt' },
};

// Eigenschaften: jeder Charakter hat 1 (Episch: 2). Werte werden in engine.js ausgewertet.
// self: wirkt nur auf den Charakter selbst, team: wirkt auf das ganze Team.
export const TRAITS = {
  // Jede Eigenschaft hat eine eigene Mechanik; keine zwei Boni tun dasselbe.
  shield: { name: 'Schildgenerator', icon: '🛡️', desc: 'Barriere-Kuppel: schluckt Schaden bis 10 % des Team-Lebens, mit Schildwall (2 Bollwerke) bis 20 %; lädt nach 4 s ohne Treffer auf', team: { barrier: 0.2 } },
  overcharge: { name: 'Überladung', icon: '⚡', desc: 'Alle 6 s ein Überladungsschuss mit dem 2,5-Fachen des eigenen Schadens pro Sekunde', self: { burst: 2.5 } },
  bossHunter: { name: 'Großwildjäger', icon: '🎯', desc: '+60 % eigener Schaden gegen Bosse', self: { boss: 0.6 } },
  tough: { name: 'Panzerhaut', icon: '🧱', desc: '+35 % eigene Lebenspunkte', self: { hp: 0.35 } },
  leader: { name: 'Anführer', icon: '⭐', desc: 'Sturmangriff: in den ersten 10 s jedes Bosskampfs und nach jedem Rückzug +40 % Team-Schaden', team: { rush: 1 } },
  scavenger: { name: 'Händlerkontakte', icon: '💰', desc: 'Markt: Anwerbungen 15 % billiger und 1 Neuauswahl mehr pro Runde', team: { discount: 0.15, rerolls: 1 } },
  combatDrone: { name: 'Kampfdrohne', icon: '🛸', desc: 'Drohne schießt mit (+4 Schaden/s, braucht keinen Platz)', self: { droneAtk: 4 }, drone: true },
  healDrone: { name: 'Heildrohne', icon: '✚', desc: 'Drohne heilt das Team (+3/s, braucht keinen Platz)', self: { healFlat: 3 }, drone: true },
  shieldDrone: { name: 'Abfangdrohne', icon: '🔰', desc: 'Fängt aus jeder Salve 2 Geschosse ab (braucht keinen Platz)', team: { intercept: 2 }, drone: true },
  jetpack: { name: 'Jetpack', icon: '🚀', desc: 'Kann fliegen und den Luftplatz besetzen', flying: true },
  bounty: { name: 'Kopfgeld', icon: '💀', desc: 'Team bekommt +50 % Credits für Bosse', team: { bossCredits: 0.5 } },
  sabotage: { name: 'Sabotage', icon: '💣', desc: 'Gegner holen 25 % langsamer aus, Team-Schüsse durchschlagen Panzerung', team: { slow: 0.25 } },
};

// Synergien: aktiv ab einer Anzahl passender Teammitglieder. Stufen steigen mit der Anzahl.
export const SYNERGIES = [
  { id: 'terran', kind: 'origin', key: 'terran', name: 'Legionsdoktrin', tiers: [
    { count: 2, bonus: { atk: 0.2 }, text: '+20 % Schaden' },
    { count: 3, bonus: { atk: 0.4 }, text: '+40 % Schaden' },
    { count: 4, bonus: { atk: 0.65 }, text: '+65 % Schaden' },
  ] },
  { id: 'android', kind: 'origin', key: 'android', name: 'Stahlverbund', tiers: [
    { count: 2, bonus: { reflect: 0.25 }, text: 'Reaktivpanzer: 25 % jedes Treffers gehen an den Gegner zurück' },
    { count: 3, bonus: { reflect: 0.45 }, text: 'Reaktivpanzer: 45 % zurück' },
    { count: 4, bonus: { reflect: 0.7 }, text: 'Reaktivpanzer: 70 % zurück' },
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
  { id: 'order', kind: 'origin', key: 'order', name: 'Klingentanz', tiers: [
    { count: 2, bonus: { dodge: 0.1, riposte: 3 }, text: 'Weicht jedem 10. Treffer aus, Gegenschlag mit 3 s Teamschaden' },
    { count: 3, bonus: { dodge: 0.2, riposte: 3.5 }, text: 'Weicht jedem 5. Treffer aus, Gegenschlag mit 3,5 s Teamschaden' },
    { count: 4, bonus: { dodge: 0.3, riposte: 4 }, text: 'Weicht 3 von 10 Treffern aus, Gegenschlag mit 4 s Teamschaden' },
  ] },
  { id: 'helix', kind: 'origin', key: 'helix', name: 'Zielrechner', tiers: [
    { count: 2, bonus: { crit: 0.1 }, text: '10 % kritische Treffer (×2,5), Krits durchschlagen Panzerung' },
    { count: 3, bonus: { crit: 0.18 }, text: '18 % kritische Treffer (×2,5), Krits durchschlagen Panzerung' },
    { count: 4, bonus: { crit: 0.28 }, text: '28 % kritische Treffer (×2,5), Krits durchschlagen Panzerung' },
  ] },
  { id: 'guild', kind: 'origin', key: 'guild', name: 'Handelsbund', tiers: [
    { count: 2, bonus: { dividend: 0.02 }, text: 'Dividende: jeder Abschuss +2 % Schaden (bis 10×), verfällt beim Rückzug' },
    { count: 3, bonus: { dividend: 0.03 }, text: 'Dividende: jeder Abschuss +3 % Schaden (bis 10×), verfällt beim Rückzug' },
    { count: 4, bonus: { dividend: 0.045 }, text: 'Dividende: jeder Abschuss +4,5 % Schaden (bis 10×), verfällt beim Rückzug' },
  ] },
  { id: 'militia', kind: 'origin', key: 'militia', name: 'Schanzwerk', tiers: [
    { count: 2, bonus: { entrench: 0.15 }, text: 'Eingraben: nach 15 s im Gefecht −15 % erlittener und +12 % eigener Schaden, endet beim Rückzug' },
    { count: 3, bonus: { entrench: 0.25 }, text: 'Eingraben: bis −25 % erlittener und +20 % eigener Schaden (voll nach 15 s), endet beim Rückzug' },
    { count: 4, bonus: { entrench: 0.35 }, text: 'Eingraben: bis −35 % erlittener und +28 % eigener Schaden (voll nach 15 s), endet beim Rückzug' },
  ] },
  { id: 'syndicate', kind: 'origin', key: 'syndicate', name: 'Nervengift', tiers: [
    { count: 2, bonus: { venom: 0.008 }, text: 'Gift: Gegner verlieren 0,8 % ihres Lebens pro Sekunde (Bosse ein Drittel), ignoriert Panzerung' },
    { count: 3, bonus: { venom: 0.014 }, text: 'Gift: 1,4 % Leben pro Sekunde (Bosse ein Drittel), ignoriert Panzerung' },
    { count: 4, bonus: { venom: 0.021 }, text: 'Gift: 2,1 % Leben pro Sekunde (Bosse ein Drittel), ignoriert Panzerung' },
  ] },
  { id: 'soldier', kind: 'class', key: 'soldier', name: 'Feuerlinie', tiers: [
    { count: 2, bonus: { trash: 0.3 }, text: 'Wellenbrecher: +30 % Schaden gegen normale Gegner (nicht Bosse)' },
  ] },
  { id: 'guardian', kind: 'class', key: 'guardian', name: 'Schildwall', tiers: [
    { count: 2, bonus: { chargeBlock: 0.5 }, text: 'Deckung: Ladeangriffe richten nur halben Schaden an' },
  ] },
  { id: 'medic', kind: 'class', key: 'medic', name: 'Feldlazarett', tiers: [
    { count: 2, bonus: { stim: 0.3 }, text: 'Notfall-Stim: einmal pro Gegner bleibt das Team nach einem tödlichen Treffer mit 30 % Leben stehen' },
  ] },
  { id: 'sniper', kind: 'class', key: 'sniper', name: 'Kreuzfeuer', tiers: [
    { count: 2, bonus: { staggerTime: 1 }, text: 'Unterbrochene Bosse taumeln doppelt so lange' },
  ] },
  { id: 'hunter', kind: 'class', key: 'hunter', name: 'Jagdrudel', tiers: [
    { count: 2, bonus: { execute: 1 }, text: 'Exekution: normale Gegner unter 25 % und Bosse unter 5 % Leben fallen sofort' },
  ] },
  { id: 'engineer', kind: 'class', key: 'engineer', name: 'Feldwerkstatt', tiers: [
    { count: 2, bonus: { drone: 1 }, text: 'Drohnen und Geschütze doppelt so stark' },
  ] },
  { id: 'air', kind: 'flying', key: 'flying', name: 'Luftunterstützung', tiers: [
    { count: 2, bonus: { interruptMult: 0.5 }, text: '2 Flieger im Team: Aufklärung, +50 % Unterbrechungskraft gegen Ladeangriffe' },
  ] },
  { id: 'allround', kind: 'distinct', key: 'classId', name: 'Gemischter Trupp', tiers: [
    { count: 4, bonus: { counterMult: 0.25 }, text: '4 verschiedene Klassen: alle Konter 25 % stärker' },
    { count: 5, bonus: { counterMult: 0.5 }, text: '5 verschiedene Klassen: alle Konter 50 % stärker' },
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
    name: 'Truppengleiter', icon: '\uE100', cost: 400, kind: 'ground',
    desc: 'Schwebender Truppentransporter: +1 Bodenplatz, +10 % Leben',
    slots: { ground: 1 }, bonus: { hpPct: 0.1 },
  },
  walker: {
    name: 'Kampfläufer', icon: '\uE101', cost: 3000, kind: 'ground',
    desc: 'Zweibeiniger Panzer-Läufer: Bordkanone durchschlägt Panzerung (+40 %), Flächenschläge −20 %',
    slots: {}, bonus: { pierce: 0.4, blastCut: 0.2 },
  },
  scout: {
    name: 'Späh-Gleiter', icon: '\uE102', cost: 700, kind: 'ground',
    desc: 'Schneller Aufklärer: Gegner erscheinen 30 % schneller, mehr Abschüsse pro Minute',
    slots: {}, bonus: { spawnCut: 0.3 },
  },
  bunker: {
    name: 'Bunker-Transporter', icon: '\uE103', cost: 1600, kind: 'ground',
    desc: 'Schwer gepanzerter Gleiter: +1 Bodenplatz, +8 % Rüstung',
    slots: { ground: 1 }, bonus: { armor: 0.08 },
  },
  striker: {
    name: 'Sturmläufer', icon: '\uE104', cost: 2200, kind: 'ground',
    desc: 'Leichter Läufer: Hinterhalt, +80 % Schaden in den ersten 3 s gegen jeden neuen Gegner',
    slots: {}, bonus: { ambush: 0.8 },
  },
  titan: {
    name: 'Belagerungsläufer', icon: '\uE105', cost: 12000, kind: 'ground',
    desc: 'Schwerer Läufer: Mörserschuss alle 9 s (2 Sekunden Teamschaden, bei Bossen mit Boss-Schaden)',
    slots: {}, bonus: { shell: 2 },
  },
  bike: {
    name: 'Jagdbike', icon: '\uE106', cost: 1200, kind: 'ground',
    desc: 'Schneller Schwebe-Jäger: jeder 5. Abschuss bringt 50 % mehr Credits (Fangprämie)',
    slots: {}, bonus: { hunt: 0.5 },
  },
  artillery: {
    name: 'Schwebe-Artillerie', icon: '\uE107', cost: 18000, kind: 'ground',
    desc: 'Mobile Mörserplattform: unter 50 % Teamleben Deckungsfeuer, −30 % Schaden auf das Team',
    slots: {}, bonus: { cover: 0.3 },
  },
  stomper: {
    name: 'Stampfer', icon: '\uE108', cost: 30000, kind: 'ground',
    desc: 'Vierbeiniger Kolossläufer: alle 12 s ein Stampfschlag, der den Gegner 2 s taumeln lässt (+75 % Schaden)',
    slots: {}, bonus: { stomp: 2 },
  },
  prism: {
    name: 'Prisma-Panzer', icon: '\uE109', cost: 8000, kind: 'ground',
    desc: 'Schwebepanzer mit Strahlkanone: Dauerstrahl, +3,5 % Schaden pro Sekunde auf demselben Gegner (bis +35 %)',
    slots: {}, bonus: { focus: 0.035 },
  },
  miner: {
    name: 'Minenraupe', icon: '\uE10A', cost: 5000, kind: 'ground',
    desc: 'Kettenfahrzeug streut Minen: jeder neue Gegner verliert beim Auftauchen 8 % Leben (Bosse die Hälfte)',
    slots: {}, bonus: { mines: 0.08 },
  },
  medevac: {
    name: 'Sanitätsgleiter', icon: '\uE10B', cost: 1000000, kind: 'air',
    desc: 'Fliegendes Lazarett: Rückzug nach einer Niederlage 60 % kürzer',
    slots: {}, bonus: { recover: 0.6 },
  },
  gunship: {
    name: 'Kanonenboot', icon: '\uE10C', cost: 2000000, kind: 'air',
    desc: 'Schwebendes Kanonenboot: +1 Luftplatz, Flieger +12 % Schaden',
    slots: { air: 1 }, bonus: { flyerAtk: 0.12 },
  },
  carrier: {
    name: 'Drohnenträger', icon: '\uE10D', cost: 8000000, kind: 'air',
    desc: 'Fliegende Drohnenbasis: alle 6 s fängt eine Köderdrohne einen Treffer komplett ab',
    slots: {}, bonus: { decoy: 1 },
  },
  dropship: {
    name: 'Landungsschiff', icon: '\uE10E', cost: 5000000, kind: 'air',
    desc: 'Truppen-Kanonenschiff: +1 Bodenplatz, setzt zu jedem Boss-Kampf eine Landungswelle ab (6 s Boss-Schaden sofort)',
    slots: { ground: 1 }, bonus: { drop: 6 },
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

// ---------- Angriffe ----------
// Gegner verursachen Schaden nur über sichtbare Angriffe. Jeder Angriff holt `wind` Sekunden aus
// und trifft dann mit `power` × Angriffswert des Gegners. Die Art (kind) entscheidet, welche
// Klassen/Eigenschaften dagegen helfen (siehe teamDefense in engine.js).
export const ATTACK_KINDS = {
  volley: { name: 'Salve', icon: '🔫', counter: 'Abfangdrohne fängt Geschosse, Bollwerk deckt, Barriere schluckt', fleetCounter: 'Fregatten holen Geschosse, Schildgitter schluckt' },
  melee: { name: 'Nahkampf', icon: '🗡️', counter: 'Bollwerk blockt (Koloss am besten)', fleetCounter: 'Panzerung reparieren' },
  toxic: { name: 'Gift/Säure', icon: '☣️', counter: 'Sanitäter, Drohnenarzt, Xeno-Schwarm reinigen', fleetCounter: 'Reparaturdeck reparieren' },
  blast: { name: 'Flächenschlag', icon: '💥', counter: 'Flieger weichen aus, Kampfläufer deckt', fleetCounter: 'Triebwerke reparieren (Ausweichen)' },
  charge: { name: 'Ladeangriff', icon: '⚠️', counter: 'Unterbrechen: Scharfschütze, Saboteur, Fallensteller, Grenadier; Schildwall halbiert', fleetCounter: 'Jäger fangen ab, Panzerung mildert' },
  plating: { name: 'Panzerung', icon: '🔩', counter: 'Durchschlag: Scharfschützen, Kopfgeldjäger, Sabotage, Kampfläufer', fleetCounter: 'Bomber durchschlagen' },
};

// hits: Anzahl Geschosse (nur Optik), dot: Nachschaden { power, dur }, interrupt: nötige
// Unterbrechungskraft, dur: Dauer der Panzerung, fx.color: Farbvorschlag für die Grafik.
const atk = (name, kind, wind, power, extra = {}) => ({ name, kind, wind, power, ...extra });
export const ATTACKS = {
  // normale Gegner (Schaden pro Sekunde ≈ Angriffswert)
  claw: atk('Hieb', 'melee', 1.2, 1.2, { fx: { color: '#ffffff' } }),
  bash: atk('Schwerer Schlag', 'melee', 2, 2.2, { fx: { color: '#ffd0a0' } }),
  burst: atk('Feuerstoß', 'volley', 1.5, 1.5, { hits: 3, fx: { color: '#ff9e3d' } }),
  shards: atk('Splittersalve', 'volley', 1.4, 1.4, { hits: 4, fx: { color: '#8ff0ff' } }),
  spit: atk('Säurespucke', 'toxic', 1.6, 0.6, { dot: { power: 1.2, dur: 3 }, fx: { color: '#9dff3d' } }),
  flame: atk('Flammenstoß', 'blast', 1.8, 1.8, { fx: { color: '#ff6a1f' } }),
  stomp: atk('Stampfer', 'blast', 2.2, 2.4, { fx: { color: '#c9a27a' } }),
  // Kriegsherr Varok
  chaingun: atk('Kettengewehr', 'volley', 2, 2.4, { hits: 6, fx: { color: '#ffb03d' } }),
  buttStrike: atk('Kolbenhieb', 'melee', 1.6, 2, { fx: { color: '#ffffff' } }),
  firebomb: atk('Brandgranate', 'blast', 2, 2.2, { fx: { color: '#ff6a1f' } }),
  warCharge: atk('Sturmangriff', 'charge', 3.5, 8, { interrupt: 1, fx: { color: '#ff3d3d' } }),
  // Kristalltyrann
  shardHail: atk('Splitterhagel', 'volley', 2, 2.4, { hits: 8, fx: { color: '#8ff0ff' } }),
  crystalPlate: atk('Kristallpanzer', 'plating', 1.2, 0, { dur: 6, fx: { color: '#bdf6ff' } }),
  crystalSmash: atk('Kristallfaust', 'melee', 1.6, 2.2, { fx: { color: '#bdf6ff' } }),
  prismBeam: atk('Prismenstrahl', 'charge', 3.5, 9, { interrupt: 1.5, fx: { color: '#e05cff' } }),
  // Brutkönigin
  acidSpray: atk('Säureschwall', 'toxic', 1.8, 1, { dot: { power: 2.4, dur: 4 }, fx: { color: '#9dff3d' } }),
  broodSwarm: atk('Brutschwarm', 'melee', 1.6, 2, { fx: { color: '#c7ff7a' } }),
  toxicCloud: atk('Giftnebel', 'toxic', 2.2, 0.6, { dot: { power: 3, dur: 5 }, fx: { color: '#6bd13a' } }),
  broodCall: atk('Brutruf', 'charge', 3.5, 9, { interrupt: 1.5, fx: { color: '#d4ff3d' } }),
  // Glutfürst Kragh
  flameWave: atk('Flammenwelle', 'blast', 2, 2.6, { fx: { color: '#ff6a1f' } }),
  lavaFist: atk('Lavafaust', 'melee', 1.6, 2.2, { fx: { color: '#ff3d1f' } }),
  emberVolley: atk('Glutsalve', 'volley', 1.8, 2.2, { hits: 5, fx: { color: '#ffb03d' } }),
  eruption: atk('Ausbruch', 'charge', 3.5, 10, { interrupt: 2, fx: { color: '#ff2a00' } }),
  // Kriegsschmiede
  rocketVolley: atk('Raketensalve', 'volley', 2, 2.6, { hits: 8, fx: { color: '#ffd24d' } }),
  forgePlate: atk('Schmiedepanzer', 'plating', 1.2, 0, { dur: 6, fx: { color: '#d0d6e8' } }),
  quake: atk('Hammerbeben', 'blast', 2.2, 2.6, { fx: { color: '#c9a27a' } }),
  // Kernfresser
  drillBite: atk('Bohrbiss', 'melee', 1.4, 2, { fx: { color: '#ff8a3d' } }),
  magmaSpit: atk('Magmaspeier', 'blast', 1.8, 2.2, { dot: { power: 1, dur: 3 }, fx: { color: '#ff5a1f' } }),
  gravityPull: atk('Schwerkraftsog', 'plating', 1.2, 0, { dur: 5, fx: { color: '#b63cff' } }),
  singularity: atk('Singularität', 'charge', 3.5, 11, { interrupt: 2, fx: { color: '#e0b8ff' } }),
  orbitalStrike: atk('Orbitalschlag', 'charge', 3.5, 11, { interrupt: 2.5, fx: { color: '#3ee0ff' } }),
};

// Gegnertypen: Faktoren auf die Grundwerte der Zone. sprite = Vorschlag für die Grafik.
// attacks: Angriffe, die der Gegner reihum ausführt.
export const ENEMY_TYPES = {
  scrapbot: { name: 'Schrott-Bot', icon: '🤖', hp: 1, atk: 1, attacks: ['claw'] },
  scrapGunner: { name: 'Schrott-Schütze', icon: '🔫', hp: 0.8, atk: 1.3, attacks: ['burst'] },
  raiderGrunt: { name: 'Plünderer-Fußvolk', icon: '\uE110', hp: 1.2, atk: 1, attacks: ['claw', 'burst'] },
  raiderHeavy: { name: 'Schwerer Plünderer', icon: '👹', hp: 1.5, atk: 1.1, attacks: ['bash', 'flame'] },
  shardling: { name: 'Splitterling', icon: '💎', hp: 0.9, atk: 1.1, attacks: ['claw'] },
  shardSpitter: { name: 'Splitterspucker', icon: '🔷', hp: 0.7, atk: 1.5, attacks: ['shards'] },
  crystalBrute: { name: 'Kristallschläger', icon: '🗿', hp: 1.6, atk: 0.8, attacks: ['bash'] },
  prismGuard: { name: 'Prismenwächter', icon: '⚔️', hp: 1.3, atk: 1.2, attacks: ['shards', 'bash'] },
  bogCrawler: { name: 'Sumpfkriecher', icon: '🐌', hp: 1.3, atk: 0.9, attacks: ['claw', 'spit'] },
  acidSpitter: { name: 'Säurespucker', icon: '🦎', hp: 0.8, atk: 1.4, attacks: ['spit'] },
  bogMutant: { name: 'Sumpfmutant', icon: '🧟', hp: 1.4, atk: 1, attacks: ['bash'] },
  hiveGuard: { name: 'Brutwächter', icon: '🪲', hp: 1.5, atk: 1, attacks: ['claw', 'spit'] },
  ashCultist: { name: 'Aschekultist', icon: '🕯️', hp: 0.9, atk: 1.3, attacks: ['burst'] },
  flamer: { name: 'Flammenwerfer', icon: '🔥', hp: 1.1, atk: 1.2, attacks: ['flame'] },
  magmaBrute: { name: 'Magmaschläger', icon: '🌋', hp: 1.6, atk: 1, attacks: ['bash', 'stomp'] },
  ashPriest: { name: 'Aschepriester', icon: '🛐', hp: 1.2, atk: 1.3, attacks: ['flame', 'burst'] },
  sentryBot: { name: 'Wachbot', icon: '🛡️', hp: 1, atk: 1.2, attacks: ['burst'] },
  assaultBot: { name: 'Sturmbot', icon: '🤖', hp: 1, atk: 1.4, attacks: ['burst', 'shards'] },
  heavyMech: { name: 'Schwerer Mech', icon: '🦾', hp: 1.8, atk: 1, attacks: ['stomp', 'burst'] },
  eliteDroid: { name: 'Elitedroide', icon: '💀', hp: 1.4, atk: 1.3, attacks: ['burst', 'bash'] },
  // Brut des Saison-Gegners (Wellen und Nester); Grafik: pixel/rig/purge.js, Schlüssel = enemy.sprite
  purgeBrood: { name: 'Brutling', icon: '🪲', hp: 0.8, atk: 1.1, attacks: ['claw'] },
  purgeSpitter: { name: 'Sporenwerfer', icon: '🧪', hp: 0.7, atk: 1.5, attacks: ['spit'] },
  purgeRavager: { name: 'Wüter', icon: '👹', hp: 1.6, atk: 1.2, attacks: ['bash', 'stomp'] },
  purgeCarapace: { name: 'Panzerträger', icon: '🛡️', hp: 1.8, atk: 0.9, attacks: ['bash', 'shards'] },
  purgeOverlord: { name: 'Nestkönig', icon: '👑', hp: 3, atk: 1.4, attacks: ['broodSwarm', 'toxicCloud'] },
  // Kernfresser (Sternbruch, Kollapskern-Welten); Grafik: pixel/rig/devourer.js. Kampfstil: Schwerkraft und Magma,
  // wenige schwere Treffer statt Schwärme, Ladeangriffe, die man unterbrechen muss.
  coreLarva: { name: 'Kernlarve', icon: '🐛', hp: 0.7, atk: 1.2, attacks: ['claw', 'drillBite'] },
  coreBurrower: { name: 'Kernbohrer', icon: '🕳️', hp: 1.5, atk: 1.2, attacks: ['drillBite', 'stomp'] },
  coreSpewer: { name: 'Glutspeier', icon: '🌋', hp: 0.8, atk: 1.5, attacks: ['magmaSpit', 'gravityPull'] },
  coreHusk: { name: 'Schwerkraftpanzer', icon: '🧲', hp: 2, atk: 0.9, attacks: ['bash', 'gravityPull'] },
};

/** Die Kernmutter: Boss der Kollapskern-Welten und Anführerin der Kernfresser im Sternbruch. */
export const CORE_BOSS = { name: 'Kernmutter Ysh', icon: '☄️', sprite: 'coreMother', attacks: ['magmaSpit', 'gravityPull', 'drillBite', 'singularity'] };

// Angriffsfolgen der Gebietsbosse (werden reihum gespielt)
export const BOSS_ATTACKS = {
  VAROK: ['chaingun', 'buttStrike', 'firebomb', 'warCharge'],
  TYRANT: ['shardHail', 'crystalPlate', 'crystalSmash', 'prismBeam'],
  QUEEN: ['acidSpray', 'broodSwarm', 'toxicCloud', 'broodCall'],
  EMBER: ['flameWave', 'lavaFist', 'emberVolley', 'eruption'],
  FORGE: ['rocketVolley', 'forgePlate', 'quake', 'orbitalStrike'],
  IXAR: ['chaingun', 'forgePlate', 'acidSpray', 'flameWave', 'orbitalStrike'],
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
      ], { name: 'Kriegsherr Varok', icon: '👹', sprite: 'raider', attacks: BOSS_ATTACKS.VAROK }),
      region('r2', 'Kristallebene', [
        sec('Splitterfeld', 'shardling'), sec('Prismenhain', 'shardSpitter'),
        sec('Klingenschlucht', 'crystalBrute'), sec('Kristallzitadelle', 'prismGuard'),
      ], { name: 'Kristalltyrann', icon: '🗿', sprite: 'crystalTyrant', attacks: BOSS_ATTACKS.TYRANT }),
      region('r3', 'Säuresümpfe', [
        sec('Nebelufer', 'bogCrawler'), sec('Piratenstege', 'acidSpitter'),
        sec('Giftgruben', 'bogMutant'), sec('Brutnester', 'hiveGuard'),
      ], { name: 'Brutkönigin', icon: '🪲', sprite: 'hiveQueen', attacks: BOSS_ATTACKS.QUEEN }),
      region('r4', 'Ascheberge', [
        sec('Aschehänge', 'ashCultist'), sec('Glutfelder', 'flamer'),
        sec('Lavaströme', 'magmaBrute'), sec('Aschebastion', 'ashPriest'),
      ], { name: 'Glutfürst Kragh', icon: '🌋', sprite: 'emberLord', attacks: BOSS_ATTACKS.EMBER }),
      region('r5', 'Fabrikruinen', [
        sec('Verladehof', 'sentryBot'), sec('Fließbandhallen', 'assaultBot'),
        sec('Schmelzwerk', 'heavyMech'), sec('Kommandozentrale', 'eliteDroid'),
      ], { name: 'Kriegsschmiede', icon: '🏭', sprite: 'warforge', attacks: BOSS_ATTACKS.FORGE }),
    ],
  },
  {
    id: 'p2',
    name: 'Hyperion',
    icon: '🌑',
    regions: [
      region('r1', 'Mondkrater', [sec('Landezone', 'scrapbot'), sec('Kraterrand', 'scrapGunner'), sec('Tiefe Mulde', 'raiderGrunt'), sec('Außenposten', 'raiderHeavy')], { name: 'Kraterbaron', icon: '👹', sprite: 'raider', attacks: BOSS_ATTACKS.VAROK }),
      region('r2', 'Eisspalten', [sec('Gletscherfuß', 'shardling'), sec('Frostgrat', 'shardSpitter'), sec('Eishöhlen', 'crystalBrute'), sec('Frostfestung', 'prismGuard')], { name: 'Frostkommandant', icon: '❄️', sprite: 'prismGuard', attacks: BOSS_ATTACKS.TYRANT }),
      region('r3', 'Sturmebene', [sec('Windbruch', 'ashCultist'), sec('Blitzfelder', 'flamer'), sec('Sturmauge', 'magmaBrute'), sec('Donnerturm', 'ashPriest')], { name: 'Sturmtitan', icon: '⚡', sprite: 'ashPriest', attacks: BOSS_ATTACKS.EMBER }),
      region('r4', 'Schwarzwerft', [sec('Docks', 'sentryBot'), sec('Trockendock', 'assaultBot'), sec('Reaktor', 'heavyMech'), sec('Werftleitung', 'eliteDroid')], { name: 'Werftmeister', icon: '🏭', sprite: 'eliteDroid', attacks: BOSS_ATTACKS.FORGE }),
      region('r5', 'Hyperion-Zitadelle', [sec('Vorhof', 'raiderHeavy'), sec('Wehrgänge', 'prismGuard'), sec('Thronhalle', 'ashPriest'), sec('Kommandobrücke', 'eliteDroid')], { name: 'Hochkommandant Ixar', icon: '👑', sprite: 'raider', attacks: BOSS_ATTACKS.IXAR }),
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
