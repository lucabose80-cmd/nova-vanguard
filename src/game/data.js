// Statische Spieldaten: Seltenheiten, Fraktionen, Gegner und die Welt.

// mult: Stärkefaktor, weight: Häufigkeit, price: Preisfaktor der Kompanien
export const RARITIES = {
  common: { name: 'Gewöhnlich', mult: 1, weight: 70, price: 1, traits: 1 },
  rare: { name: 'Selten', mult: 1.5, weight: 25, price: 2.2, traits: 1 },
  epic: { name: 'Episch', mult: 2.25, weight: 5, price: 5, traits: 2 },
};

// Fraktion (Herkunft) der Kompanien und Rivalen.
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

export const MAX_ARMOR = 0.6; // höchstens 60 % Schadensreduktion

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
