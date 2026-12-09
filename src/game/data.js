// Statische Spieldaten: Klassen, Seltenheiten, Namen und die Welt.

export const CLASSES = {
  soldier: { name: 'Soldat', icon: '🔫', atk: 10, hp: 100, heal: 0, desc: 'Ausgewogener Kämpfer' },
  guardian: { name: 'Wächter', icon: '🛡️', atk: 4, hp: 240, heal: 0, desc: 'Viele Lebenspunkte für das Team' },
  medic: { name: 'Sanitäter', icon: '💉', atk: 3, hp: 90, heal: 5, desc: 'Heilt das Team jede Sekunde' },
  sniper: { name: 'Scharfschütze', icon: '🎯', atk: 18, hp: 60, heal: 0, desc: 'Hoher Schaden, wenig Leben' },
};

export const RARITIES = {
  common: { name: 'Gewöhnlich', mult: 1, weight: 70 },
  rare: { name: 'Selten', mult: 1.5, weight: 25 },
  epic: { name: 'Episch', mult: 2.25, weight: 5 },
};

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
