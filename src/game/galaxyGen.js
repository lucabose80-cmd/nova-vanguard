// Prozedurale Galaxie-Erweiterung: Randsysteme zwischen den Startwelten und ein Kern in der Mitte.
// Reine Daten ohne Imports. Alles folgt deterministisch aus festen Seeds, ist also für alle Spieler gleich:
// Die Blaupause (Lage, Fraktion, Stufen, Verbindungen) steht hier von Hand, Planeten (Namen, Typen, Boni, Gebiete,
// Farbton) werden daraus erzeugt. Planetenstufen (tier) sind halbe Schritte (1,5 / 2,5 / ...): mittlere Ziele für
// kleine Flotten, ohne die alten Stufen 1-5 zu verändern. Die Garnisonsstärke wächst pro Stufe x5, also pro halber Stufe ~x2,2.

function rng(seedStr) {
  let h = 1779033703;
  for (let i = 0; i < seedStr.length; i++) h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];

// Typen je Fraktion (Aussehen und Eigenheiten folgen aus planetData.js)
const TYPES = {
  rust: ['desert', 'lava', 'rock', 'ice', 'desert', 'machine'],
  swarm: ['jungle', 'ocean', 'jungle', 'ice', 'gas', 'rock'],
  iron: ['machine', 'crystal', 'rock', 'lava', 'machine', 'gas'],
};
// Gebietsnamen je Typ (drei werden gezogen)
const REGIONS = {
  rock: ['Steinbruch', 'Hochplateau', 'Felsgrat', 'Schluchtstadt', 'Erzflöz', 'Aschenebene'],
  desert: ['Dünenmeer', 'Oase', 'Salzpfanne', 'Karawanenhalt', 'Windkanzel', 'Sandfeste'],
  lava: ['Magmasee', 'Schlackenfeld', 'Aschekrater', 'Glutrücken', 'Feuerschlund', 'Obsidianwall'],
  ice: ['Gletscherfeld', 'Eistunnel', 'Frostgrat', 'Schneeriff', 'Polarlager', 'Kältebunker'],
  jungle: ['Urwaldtiefe', 'Sporenhain', 'Lianenstadt', 'Moorpfad', 'Blütenkessel', 'Wurzelbau'],
  ocean: ['Plattformring', 'Tiefseegraben', 'Korallenbank', 'Sturmhafen', 'Treibgut-Stadt', 'Flutmauer'],
  gas: ['Wolkenstadt', 'Sturmband', 'Gasbrunnen', 'Schwebedock', 'Blitzfeld', 'Dunstkamm'],
  machine: ['Fließband', 'Schlackenhalde', 'Montagehalle', 'Kühlturm', 'Schmelzwerk', 'Drohnenpark'],
  crystal: ['Splitterwald', 'Resonanzhöhle', 'Prismenfeld', 'Glasgrat', 'Lichtkamm', 'Geodenstadt'],
};
const BONUS_BASE = { credits: 0.08, atk: 0.08, hpPct: 0.08, heal: 0.12, boss: 0.1, armor: 0.04, discount: 0.06 };
const FACTION_BONUS = { rust: ['credits', 'discount', 'atk', 'credits'], swarm: ['heal', 'hpPct', 'hpPct', 'heal'], iron: ['armor', 'boss', 'atk', 'credits'] };
const SYS_BONUS = {
  rust: [{ name: 'Beuteroute', icon: '\uE110', keys: ['credits', 'discount'] }, { name: 'Schmugglerpfad', icon: '🛤️', keys: ['credits', 'atk'] }],
  swarm: [{ name: 'Brutnetz', icon: '🧬', keys: ['heal', 'hpPct'] }, { name: 'Sporenstrom', icon: '🍄', keys: ['hpPct', 'heal'] }],
  iron: [{ name: 'Fertigungsring', icon: '⚙️', keys: ['atk', 'armor'] }, { name: 'Rüstungskette', icon: '🛠️', keys: ['armor', 'boss'] }],
};
const STAR = {
  rust: [['#fff0e0', '#ffb36b', '#d9602a'], ['#ffe9e0', '#ff8a5c', '#b8402a']],
  swarm: [['#f0ffe0', '#a6d65a', '#3f7a22'], ['#eaffe8', '#7fd49a', '#2a7a4a']],
  iron: [['#e8f0ff', '#8fb0e0', '#2a3a5a'], ['#f0e8ff', '#a898e0', '#3a2a6a']],
};
const SYL_A = ['Ka', 'Ve', 'Dro', 'Mi', 'Sar', 'Tho', 'Ul', 'Ny', 'Bar', 'Zel', 'Or', 'Ix', 'Hal', 'Cor', 'Pel', 'Rud', 'Gal', 'Tes', 'Ar', 'Lun', 'Jor', 'Wex', 'Yan', 'Fe', 'Gro', 'Ha', 'Ish', 'Kel', 'Mor', 'Nem', 'Os', 'Pra', 'Qua', 'Rhe', 'Sol', 'Tav', 'Um', 'Vor', 'Xan', 'Zu'];
const SYL_B = ['ve', 'ra', 'to', 'li', 'mo', 'ke', 'su', 'da', 'ni', 'ro', 'ga', 'pi', 'ze', 'bu', 'ha'];
const SYL_C = ['n', 's', 'x', 'th', 'r', 'k', 'ria', 'dor', 'lis', 'ba', 'm', 'ax', 'eon', 'is', 'um'];

/**
 * Blaupause: id (Systemnummer), Lage auf der Galaxiekarte (0-1), Fraktion, Stufen der Planeten, Monde (Index der
 * Mutterplaneten). Die Lagen halten Abstand zu den acht Startwelten (startWorld.js) und zu den vier alten Systemen.
 */
export const BLUEPRINT = [
  // Kern
  { id: 's5', name: 'Karst', pos: { x: 0.22, y: 0.46 }, faction: 'rust', tiers: [1.5, 1.5, 2], moons: [1] },
  { id: 's6', name: 'Ondra', pos: { x: 0.5, y: 0.22 }, faction: 'swarm', tiers: [2, 2.5, 2.5], moons: [0] },
  { id: 's7', name: 'Zenit', pos: { x: 0.6, y: 0.42 }, faction: 'iron', tiers: [3, 3.5, 3.5], moons: [2] },
  { id: 's8', name: 'Corvane', pos: { x: 0.76, y: 0.36 }, faction: 'iron', tiers: [3.5, 4, 4], moons: [] },
  { id: 's9', name: 'Dravik', pos: { x: 0.56, y: 0.78 }, faction: 'iron', tiers: [3.5, 4, 4.5], moons: [1] },
  // Rand, zwischen den Startwelten
  { id: 's10', name: 'Irka', pos: { x: 0.06, y: 0.34 }, faction: 'rust', tiers: [2, 2, 2.5], moons: [] },
  { id: 's11', name: 'Fenn', pos: { x: 0.05, y: 0.58 }, faction: 'swarm', tiers: [2, 2.5, 3], moons: [0] },
  { id: 's12', name: 'Skarn', pos: { x: 0.2, y: 0.08 }, faction: 'swarm', tiers: [2.5, 3, 3], moons: [] },
  { id: 's13', name: 'Bresk', pos: { x: 0.55, y: 0.08 }, faction: 'swarm', tiers: [2.5, 3, 3.5], moons: [2] },
  { id: 's14', name: 'Ashkar', pos: { x: 0.9, y: 0.17 }, faction: 'iron', tiers: [3, 3.5, 4], moons: [] },
  { id: 's15', name: 'Tolvan', pos: { x: 0.96, y: 0.62 }, faction: 'iron', tiers: [3.5, 4, 4.5], moons: [0] },
  { id: 's16', name: 'Quell', pos: { x: 0.7, y: 0.93 }, faction: 'iron', tiers: [4, 4.5, 4.5], moons: [] },
  { id: 's17', name: 'Ygdra', pos: { x: 0.27, y: 0.88 }, faction: 'iron', tiers: [3.5, 4, 5], moons: [1] },
  // Reserve-Randsysteme (s18-s21): kommen erst dazu, wenn mehr als 8 Spieler da sind (galaxySize.js)
  { id: 's18', name: 'Vorn', pos: { x: 0.27, y: 0.25 }, faction: 'rust', tiers: [2.5, 3, 3], moons: [] },
  { id: 's19', name: 'Lysk', pos: { x: 0.47, y: 0.52 }, faction: 'iron', tiers: [3, 3.5, 4], moons: [1] },
  { id: 's20', name: 'Marrow', pos: { x: 0.73, y: 0.52 }, faction: 'iron', tiers: [4, 4.5, 4.5], moons: [] },
  { id: 's21', name: 'Evren', pos: { x: 0.72, y: 0.78 }, faction: 'iron', tiers: [4, 4.5, 5], moons: [2] },
];

/** Sprungpunkte zwischen Systemen (alte Systeme: s2 Vesta, s3 Thal, s4 Ferron). Reihenfolge = Nummerierung j5, j6, ... */
export const EDGES = [
  ['s2', 's5'], ['s2', 's6'], ['s5', 's10'], ['s5', 's11'], ['s10', 's12'], ['s6', 's12'], ['s6', 's13'], ['s6', 's7'], ['s3', 's13'],
  ['s3', 's14'], ['s7', 's8'], ['s4', 's7'], ['s3', 's8'], ['s14', 's8'], ['s4', 's8'], ['s4', 's15'], ['s8', 's15'], ['s4', 's9'],
  ['s9', 's16'], ['s4', 's16'], ['s9', 's17'], ['s11', 's17'],
  // Reserve-Systeme hängen nur an Kern und alten Systemen (bleiben also immer erreichbar, egal welche Randsysteme fehlen)
  ['s5', 's18'], ['s6', 's18'], ['s5', 's19'], ['s7', 's19'], ['s7', 's20'], ['s4', 's20'], ['s9', 's21'], ['s4', 's21'],
];

/** Namen: schon vergebene werden nie doppelt benutzt. */
const used = new Set(['Kepler-7', 'Glutwelt', 'Eisrand', 'Vesta Prime', 'Korr', 'Myrr', 'Thal-9', 'Okkara', 'Ferron', 'Kobaltkrone', 'Nexus Ultima', 'Aurel', 'Kalyx', 'Nyra', 'Phoros', 'Tessar', 'Ilion']);
function planetName(r) {
  for (let i = 0; i < 20; i++) {
    const n = pick(r, SYL_A) + pick(r, SYL_B) + pick(r, SYL_C);
    const name = n[0].toUpperCase() + n.slice(1);
    if (!used.has(name)) { used.add(name); return name; }
  }
  return `Welt-${used.size}`;
}

const round2 = (x) => Math.round(x * 100) / 100;
const bonusFor = (key, tier) => ({ [key]: round2(BONUS_BASE[key] * (0.7 + 0.15 * tier)) });
const sysBonus = (faction, tier, r) => {
  const t = pick(r, SYS_BONUS[faction]);
  return { name: t.name, icon: t.icon, ...Object.fromEntries(t.keys.map((k, i) => [k, round2(BONUS_BASE[k] * (0.5 + 0.1 * tier) * (i ? 0.6 : 1))])) };
};

const planets = [];
const moons = [];
const systems = {};
const maps = [];
const lanes = [];
const jumps = {};

const nextEntry = {}; // je System: welcher Planet bekommt den nächsten Sprungpunkt
const entryOf = (sid) => {
  const list = planets.filter((p) => p.system === sid);
  const k = (nextEntry[sid] = (nextEntry[sid] ?? -1) + 1);
  return list[k % list.length].id;
};

for (const bp of BLUEPRINT) {
  const r = rng(`galaxy:${bp.id}:${bp.name}`);
  const mean = bp.tiers.reduce((a, b) => a + b, 0) / bp.tiers.length;
  const sb = sysBonus(bp.faction, mean, r);
  systems[bp.id] = {
    name: `${bp.name}-System`,
    desc: { rust: 'Piraten-Revier, Beute und Handel', swarm: 'Brutwelten der Xeno-Schwärme', iron: 'Festungswelten des Eisenkonzerns' }[bp.faction] + ` (Stufe ${bp.tiers[0]}-${bp.tiers.at(-1)})`,
    bonus: sb,
    gen: true,
  };
  const orbits = [];
  const star = pick(r, STAR[bp.faction]);
  const typesHere = [];
  bp.tiers.forEach((tier, i) => {
    const id = `${bp.id}${'abcd'[i]}`;
    // Typen innerhalb eines Systems nie doppelt, solange der Vorrat reicht
    const pool = TYPES[bp.faction].filter((t) => !typesHere.includes(t));
    const type = pick(r, pool.length ? pool : TYPES[bp.faction]);
    typesHere.push(type);
    const regs = [...REGIONS[type]];
    const regions = [];
    for (let k = 0; k < 3; k++) regions.push(regs.splice(Math.floor(r() * regs.length), 1)[0]);
    const key = pick(r, FACTION_BONUS[bp.faction]);
    planets.push({ id, name: planetName(r), tier, owner: bp.faction, bonus: bonusFor(key, tier), regions, system: bp.id, type, hue: Math.round((r() - 0.5) * 80) });
    orbits.push({ war: id, angle: round2(r() * Math.PI * 2), size: 11 + Math.floor(r() * 6) });
    if (bp.moons.includes(i)) {
      const mid = `${id}m`;
      const mk = pick(r, ['heal', 'credits', 'hpPct', 'discount']);
      moons.push({ id: mid, name: `${planets.at(-1).name}-Mond`, icon: '🌑', tier, owner: bp.faction, bonus: { [mk]: round2(BONUS_BASE[mk] * 0.5) }, regions: [pick(r, ['Orbitalposten', 'Kraterbunker', 'Funkturm', 'Schürfstation', 'Wachfeste'])], system: bp.id, moonOf: id, type: 'moon' });
    }
  });
  if (bp.tiers.length >= 3 && r() < 0.6) orbits.splice(1 + Math.floor(r() * 2), 0, { belt: pick(r, ['Trümmerring', 'Staubgürtel', 'Eisfeld', 'Schrottwolke']) });
  maps.push({ id: bp.id, name: systems[bp.id].name, pos: bp.pos, star: { name: bp.name, colors: star }, orbits });
  // Flugrouten im System: Kette (Mond-Routen entstehen in world.js)
  const ids = planets.filter((p) => p.system === bp.id).map((p) => p.id);
  for (let i = 0; i + 1 < ids.length; i++) lanes.push([ids[i], ids[i + 1]]);
  if (ids.length >= 3 && r() < 0.5) lanes.push([ids[0], ids[ids.length - 1]]);
}

// Sprungpunkte: Eintritt auf dem Planeten, der als nächster in der Reihe ist. Alte Systeme (s2-s4) bringen ihre Eintrittsplaneten mit.
const OLD_ENTRY = { s2: ['w1', 'w2', 'w4'], s3: ['w3', 'w5'], s4: ['w6', 'w7', 'w8'] };
const oldUse = { s2: 0, s3: 0, s4: 0 };
const enter = (sid) => (OLD_ENTRY[sid] ? OLD_ENTRY[sid][oldUse[sid]++ % OLD_ENTRY[sid].length] : entryOf(sid));
const sysTier = (sid) => {
  const list = planets.filter((p) => p.system === sid);
  return list.length ? Math.max(...list.map((p) => p.tier)) : 3;
};
const faction = (sid) => planets.find((p) => p.system === sid)?.owner ?? 'iron';
EDGES.forEach(([a, b], i) => {
  const jid = `j${i + 5}`;
  // Das System mit den höheren Planeten wird erobert: Blockade/Tor-Stufe = niedrigste Eintrittsstufe dort
  const to = planets.filter((p) => p.system === b).length ? b : a;
  const fromSys = to === b ? a : b;
  const toPlanet = enter(to);
  const fromPlanet = enter(fromSys);
  const toTier = planets.find((p) => p.id === toPlanet)?.tier ?? sysTier(to);
  jumps[jid] = { name: `Sprungpunkt ${systems[fromSys]?.name?.replace('-System', '') ?? { s2: 'Vesta', s3: 'Thal', s4: 'Ferron' }[fromSys]}–${systems[to].name.replace('-System', '')}`, from: fromPlanet, to: toPlanet, tier: toTier, faction: faction(to) };
});

export const GEN_PLANETS = planets;
export const GEN_MOONS = moons;
export const GEN_SYSTEMS = systems;
export const GEN_MAPS = maps;
export const GEN_LANES = lanes;
export const GEN_JUMPS = jumps;
