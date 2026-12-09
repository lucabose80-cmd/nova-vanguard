// Statische Spieldaten: Klassen, Seltenheiten, Namen und die Welt.

export const CLASSES = {
  soldier: { name: 'Soldat', icon: '🔫', atk: 10, hp: 100, heal: 0, desc: 'Ausgewogener Kämpfer' },
  guardian: { name: 'Wächter', icon: '🛡️', atk: 4, hp: 240, heal: 0, desc: 'Viele Lebenspunkte für das Team' },
  medic: { name: 'Sanitäter', icon: '💉', atk: 3, hp: 90, heal: 5, desc: 'Heilt das Team jede Sekunde' },
  sniper: { name: 'Scharfschütze', icon: '🎯', atk: 18, hp: 60, heal: 0, desc: 'Hoher Schaden, wenig Leben' },
};

// price: Preisfaktor im Rekrutierungsmarkt, traits: Anzahl Eigenschaften
export const RARITIES = {
  common: { name: 'Gewöhnlich', mult: 1, weight: 70, price: 1, traits: 1 },
  rare: { name: 'Selten', mult: 1.5, weight: 25, price: 2.2, traits: 1 },
  epic: { name: 'Episch', mult: 2.25, weight: 5, price: 5, traits: 2 },
};

// Herkunft: zweite Achse für Team-Synergien (neben der Klasse).
export const ORIGINS = {
  terran: { name: 'Terraner', icon: '🌍', desc: 'Disziplinierte Truppen der Erde' },
  android: { name: 'Androide', icon: '🤖', desc: 'Gepanzerte Kampfmaschinen' },
  xeno: { name: 'Xeno', icon: '👽', desc: 'Fremdwesen mit Selbstheilung' },
  colonist: { name: 'Kolonist', icon: '🪐', desc: 'Findige Siedler der Randwelten' },
};

// Eigenschaften: jeder Charakter hat 1 (Episch: 2). Werte werden in engine.js ausgewertet.
// self: wirkt nur auf den Charakter selbst, team: wirkt auf das ganze Team.
export const TRAITS = {
  shield: { name: 'Schildgenerator', icon: '🛡️', desc: 'Team erleidet 10 % weniger Schaden', team: { armor: 0.1 } },
  overcharge: { name: 'Überladung', icon: '⚡', desc: '+30 % eigener Schaden', self: { atk: 0.3 } },
  bossHunter: { name: 'Großwildjäger', icon: '🎯', desc: '+60 % eigener Schaden gegen Bosse', self: { boss: 0.6 } },
  nanoHeal: { name: 'Nano-Sanis', icon: '✚', desc: 'Heilt das Team um 2/s (wächst mit Level)', self: { healFlat: 2 } },
  tough: { name: 'Panzerhaut', icon: '🧱', desc: '+35 % eigene Lebenspunkte', self: { hp: 0.35 } },
  leader: { name: 'Anführer', icon: '⭐', desc: 'Ganzes Team +8 % Schaden', team: { atk: 0.08 } },
  scavenger: { name: 'Plünderer', icon: '💰', desc: '+10 % Credits aus Kämpfen', team: { credits: 0.1 } },
};

// Synergien: aktiv ab einer Anzahl passender Teammitglieder. Stufen steigen mit der Anzahl.
export const SYNERGIES = [
  { id: 'terran', kind: 'origin', key: 'terran', name: 'Terranische Doktrin', tiers: [
    { count: 2, bonus: { atk: 0.15 }, text: '+15 % Schaden' },
    { count: 3, bonus: { atk: 0.3 }, text: '+30 % Schaden' },
  ] },
  { id: 'android', kind: 'origin', key: 'android', name: 'Stahlverbund', tiers: [
    { count: 2, bonus: { armor: 0.15 }, text: '−15 % erlittener Schaden' },
    { count: 3, bonus: { armor: 0.3 }, text: '−30 % erlittener Schaden' },
  ] },
  { id: 'xeno', kind: 'origin', key: 'xeno', name: 'Schwarmbewusstsein', tiers: [
    { count: 2, bonus: { regen: 0.015 }, text: 'Team regeneriert 1,5 % HP/s' },
    { count: 3, bonus: { regen: 0.035 }, text: 'Team regeneriert 3,5 % HP/s' },
  ] },
  { id: 'colonist', kind: 'origin', key: 'colonist', name: 'Grenzhandel', tiers: [
    { count: 2, bonus: { credits: 0.2 }, text: '+20 % Credits' },
    { count: 3, bonus: { credits: 0.4 }, text: '+40 % Credits' },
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
  { id: 'allround', kind: 'distinct', key: 'classId', name: 'Allrounder', tiers: [
    { count: 4, bonus: { atk: 0.1, hpPct: 0.1 }, text: '4 verschiedene Klassen: +10 % Schaden und Leben' },
  ] },
];

export const MAX_ARMOR = 0.6; // höchstens 60 % Schadensreduktion
export const MAX_ROSTER = 12;
export const MARKET_SIZE = 4;
export const MARKET_REFRESH = 600; // Sekunden bis neue Kandidaten kommen

export const NAMES = [
  'Vega', 'Orion', 'Lyra', 'Kael', 'Nova', 'Rhea', 'Juno', 'Talos', 'Zara', 'Ixar',
  'Mira', 'Dax', 'Sol', 'Ceres', 'Riven', 'Tycho', 'Asha', 'Bront', 'Elara', 'Kepler',
];

export const MAX_TEAM_SIZE = 4;

// Welt-Hierarchie: Planet > Gebiet > Zone.
export const WORLD = [
  {
    id: 'p1',
    name: 'Kepler-7',
    icon: '🪐',
    regions: [
      {
        id: 'r1',
        name: 'Rostwüste',
        zones: [
          {
            id: 'z1',
            name: 'Absturzstelle',
            waves: 15,
            enemy: { name: 'Schrottdrohne', icon: '🤖', hp: 60, atk: 3 },
            boss: { name: 'Plünderer-Anführer', icon: '👹', hp: 6000, atk: 35 },
            reward: 5,
            bossReward: 300,
          },
          { id: 'z2', name: 'Canyon der Echos', locked: true },
        ],
      },
      { id: 'r2', name: 'Kristallebene', locked: true, zones: [] },
    ],
  },
  { id: 'p2', name: 'Hyperion', icon: '🌑', locked: true, regions: [] },
];

export function getZone(planetId, regionId, zoneId) {
  const planet = WORLD.find((p) => p.id === planetId);
  const region = planet?.regions.find((r) => r.id === regionId);
  const zone = region?.zones.find((z) => z.id === zoneId);
  return { planet, region, zone };
}
