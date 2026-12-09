// Daten für Galaxiekrieg und Kommando (Prestige). Alle Zahlen zum Balancing hier.

/** Eigentümer-ID des lokalen Spielers. Online später die Firebase-UID. */
export const PLAYER = 'me';

/** KI-Fraktionen, die Planeten halten, angreifen und aufgegebene Planeten übernehmen. */
export const FACTIONS = {
  rust: { name: 'Rostklingen', icon: '🏴‍☠️', color: '#d9822b', power: 1.0, desc: 'Piratenbanden, greifen oft an' },
  swarm: { name: 'Der Schwarm', icon: '🪲', color: '#8bc34a', power: 1.1, desc: 'Xeno-Brut, zähe Garnisonen' },
  iron: { name: 'Eisenkonzern', icon: '🏭', color: '#7f9cc4', power: 1.2, desc: 'Androiden-Syndikat, stark befestigt' },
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

const wp = (id, name, icon, tier, owner, bonus, regions, pos) => ({ id, name, icon, tier, owner, bonus, regions, pos });

/** Der gemeinsame Frontsektor. Jeder Planet hat 3 Gebiete. pos = Lage auf der Sektorkarte (0-100). */
export const SECTOR = {
  name: 'Orion-Grenzsektor',
  planets: [
    wp('w1', 'Vesta Prime', '🟠', 1, 'rust', { credits: 0.15 }, ['Raffinerie', 'Schrottmond', 'Hafen'], { x: 20, y: 28 }),
    wp('w2', 'Korr', '🔴', 1, 'rust', { atk: 0.1 }, ['Arena', 'Waffenlager', 'Zollstation'], { x: 30, y: 70 }),
    wp('w3', 'Thal-9', '🟢', 2, 'swarm', { hpPct: 0.12 }, ['Brutfelder', 'Sporenwald', 'Kokonhöhlen'], { x: 45, y: 22 }),
    wp('w4', 'Myrr', '🟤', 2, 'rust', { discount: 0.1 }, ['Schwarzmarkt', 'Söldnerquartier', 'Docks'], { x: 52, y: 58 }),
    wp('w5', 'Okkara', '🟩', 3, 'swarm', { heal: 0.15 }, ['Lebenssümpfe', 'Nestturm', 'Königinnengrube'], { x: 66, y: 32 }),
    wp('w6', 'Ferron', '⚙️', 3, 'iron', { armor: 0.05 }, ['Gießerei', 'Panzerwerk', 'Prüfstand'], { x: 72, y: 72 }),
    wp('w7', 'Kobaltkrone', '🔷', 4, 'iron', { boss: 0.15 }, ['Kristallminen', 'Labore', 'Orbitalring'], { x: 80, y: 46 }),
    wp('w8', 'Nexus Ultima', '👁️', 5, 'iron', { credits: 0.25 }, ['Archiv', 'Kernreaktor', 'Konzernzentrale'], { x: 84, y: 14 }),
  ],
};

export const WAR = {
  // Freischaltung: nach ganz Kepler-7 (wie Raumfahrt)
  // Garnisons-Stärke der KI pro Gebiet, gemessen am letzten Boss von Kepler-7 (Kampfkraft = Wurzel aus Schaden x Leben):
  // Stufe 1 = 0,5x dieses Bosses, jede Stufe x2,5 (etwa 15-20 Level mehr pro Stufe)
  garrison: { base: 0.5, step: 2.5 },
  // Beute pro erobertem Gebiet: Anteil der Kepler-7-Endboss-Belohnung, wächst je Stufe
  loot: { base: 0.5, step: 2 },
  fortifyOnAbandon: 0.2, // aufgegebener Planet: KI-Garnison +20 %
  fortifyMax: 1.0,
  // Operation (Angriff auf ein Gebiet)
  opBaseTime: 45, // Sekunden pro Stufe
  roll: [0.85, 1.15], // Zufallsfaktor auf die Angriffsstärke
  // Herrschaft
  diminish: 0.8, // n-ter Planet zählt 0.8^(n-1)
  baseCommandLimit: 2, // so viele Planeten ohne Überdehnung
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
  retireMinLevel: 25,
  retireLevelStep: 25, // 1 Punkt je 25 Level
  retireRarity: { common: 1, rare: 1.5, epic: 2, legendary: 3 },
  mentorBonus: 0.03, // pro Ausbilder +3 % Schaden und Leben der Klasse
  mentorMax: 5,
  combatCap: 0.5, // Krieg + Kommando zusammen höchstens +50 % Schaden und +50 % Leben (Abstimmung Balancing)
  pvpCommandCap: 0.25, // im PvP zählen Kommando-Kampfboni höchstens +25 %
  logSize: 12,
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
  standby: { name: 'Bereitschaft', icon: '⏱️', max: 4, per: 1, desc: (v) => `+${v} h Offline-Zeit`, cost: (n) => 2 * n },
};
