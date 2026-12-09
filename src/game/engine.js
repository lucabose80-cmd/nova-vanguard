// Reine Spiellogik ohne React. Alle Funktionen geben einen neuen Zustand zurück.
import {
  CLASSES, SUBCLASSES, subclassesOf, RARITIES, ORIGINS, TRAITS, SYNERGIES, NAMES, TEAM_SLOTS, VEHICLES, VEHICLE_MAX_LEVEL, MAX_ARMOR, ROSTER, MARKET_HIRES, MARKET_REROLLS, DISMISS_REFUND,
  MARKET_SIZE, MARKET_REFRESH, WORLD, ENEMY_TYPES, ZONES_PER_REGION, ZONES_PER_SECTION, WAVES_PER_ZONE,
  findRegion, regionOrdinal,
} from './data.js';

export const SAVE_VERSION = 4;
export const SPAWN_DELAY = 1.2; // Sekunden bis zum nächsten Gegner
export const BREATHER_REGEN = 0.12; // Anteil der max. HP pro Sekunde zwischen Gegnern
export const RECOVER_TIME = 5; // Sekunden Rückzug nach Niederlage
export const OFFLINE_CAP = 8 * 3600; // maximal 8 Stunden Offline-Fortschritt

let idCounter = 0;
const newId = () => `c${Date.now().toString(36)}${(idCounter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// Standard-Eigenschaft je Klasse (für alte Spielstände)
const CLASS_DEFAULT_TRAIT = { soldier: 'overcharge', guardian: 'shield', medic: 'healDrone', sniper: 'bossHunter' };

/**
 * Erzeugt einen Charakter. Die feste Eigenschaft der Unterklasse (perk) steht vorn in traits,
 * damit Anzeige und Grafik alles an einer Stelle finden.
 */
export function makeCharacter(classId, rarity = 'common', name, { origin = 'terran', traits, subclassId } = {}) {
  const sub = subclassId ?? subclassesOf(classId)[0];
  const perk = SUBCLASSES[sub]?.perk;
  let list = traits ?? [CLASS_DEFAULT_TRAIT[classId] ?? 'overcharge'];
  if (perk && !list.includes(perk)) list = [perk, ...list];
  return {
    id: newId(),
    name: name ?? NAMES[Math.floor(Math.random() * NAMES.length)],
    classId,
    subclassId: sub,
    rarity,
    origin,
    traits: list,
    level: 1,
  };
}

const sumSelf = (c, key) => (c.traits ?? []).reduce((a, t) => a + (TRAITS[t]?.self?.[key] ?? 0), 0);
const sumTeam = (members, key) =>
  members.reduce((a, c) => a + (c.traits ?? []).reduce((b, t) => b + (TRAITS[t]?.team?.[key] ?? 0), 0), 0);

/** Kann der Charakter fliegen/schweben und damit den Luftplatz nutzen? */
export function isFlying(c) {
  return !!SUBCLASSES[c.subclassId]?.flying || (c.traits ?? []).some((t) => TRAITS[t]?.flying);
}

// Stärke pro Level: linear + leicht exponentiell, damit späte Gebiete erreichbar bleiben
export const LEVEL = { lin: 0.25, exp: 1.05 };
export const levelMult = (level) => (1 + LEVEL.lin * (level - 1)) * Math.pow(LEVEL.exp, level - 1);

/** Werte eines einzelnen Charakters inkl. Unterklasse und eigener Eigenschaften (ohne Team-Boni). */
export function charStats(c) {
  const cls = CLASSES[c.classId];
  const mods = SUBCLASSES[c.subclassId]?.mods ?? {};
  const m = RARITIES[c.rarity].mult * levelMult(c.level);
  const drone = sumSelf(c, 'droneAtk') * m;
  const droneHeal = sumSelf(c, 'healFlat') * m;
  const own = cls.atk * m * (mods.atk ?? 1) * (1 + sumSelf(c, 'atk'));
  return {
    atk: own + drone,
    hp: cls.hp * m * (mods.hp ?? 1) * (1 + sumSelf(c, 'hp')),
    heal: cls.heal * m * (mods.heal ?? 1) + droneHeal,
    boss: sumSelf(c, 'boss'),
    drone,
    droneHeal,
  };
}

/** Alle Synergien mit Anzahl im Team und erreichter Stufe (-1 = inaktiv). */
export function synergyStatus(members) {
  return SYNERGIES.map((syn) => {
    let count;
    if (syn.kind === 'distinct') count = new Set(members.map((c) => c[syn.key])).size;
    else if (syn.kind === 'flying') count = members.filter(isFlying).length;
    else count = members.filter((c) => (syn.kind === 'origin' ? c.origin : c.classId) === syn.key).length;
    let tier = -1;
    syn.tiers.forEach((t, i) => { if (count >= t.count) tier = i; });
    return { ...syn, count, tier, active: tier >= 0, next: syn.tiers[tier + 1] ?? null };
  });
}

export function synergyBonuses(members) {
  const bonus = { atk: 0, armor: 0, regen: 0, credits: 0, heal: 0, boss: 0, hpPct: 0, drone: 0, bossCredits: 0 };
  for (const s of synergyStatus(members)) {
    if (!s.active) continue;
    for (const [k, v] of Object.entries(s.tiers[s.tier].bonus)) bonus[k] += v;
  }
  return bonus;
}

const levelCost = (c, level) => Math.ceil(12 * RARITIES[c.rarity].mult * Math.pow(1.25, level - 1));

/** Kosten für n Upgrades ab dem aktuellen Level. */
export function upgradeCost(c, n = 1) {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += levelCost(c, c.level + i);
  return sum;
}

/** Wie viele Upgrades sind mit diesen Credits bezahlbar (höchstens cap)? */
export function maxUpgrades(c, credits, cap = 1000) {
  let n = 0;
  let sum = 0;
  while (n < cap) {
    const next = levelCost(c, c.level + n);
    if (sum + next > credits) break;
    sum += next;
    n++;
  }
  return n;
}

/** Bisher in Upgrades investierte Credits. */
export function investedCredits(c) {
  let sum = 0;
  for (let l = 1; l < c.level; l++) sum += levelCost(c, l);
  return sum;
}

export function teamMembers(state) {
  return state.team.map((id) => state.roster.find((c) => c.id === id)).filter(Boolean);
}

/**
 * Kampfwerte des Teams inkl. Eigenschaften und Synergien.
 * atk: Schaden/s gegen normale Gegner, bossAtk: gegen Bosse, armor: Anteil weniger Schaden,
 * heal: Heilung/s (inkl. Regeneration), creditMult: Faktor auf Credits.
 */
export function teamStats(state) {
  const members = teamMembers(state);
  const syn = synergyBonuses(members);
  const vb = vehicleBonus(state);
  for (const [k, v] of Object.entries(vb)) syn[k] = (syn[k] ?? 0) + v;
  let atk = 0, bossAtk = 0, hp = 0, heal = 0;
  for (const c of members) {
    const s = charStats(c);
    // Drohnen/Geschütze profitieren von der Techniker-Synergie
    const a = s.atk + s.drone * syn.drone;
    atk += a;
    bossAtk += a * (1 + s.boss);
    hp += s.hp;
    heal += s.heal + s.droneHeal * syn.drone;
  }
  const atkMult = (1 + sumTeam(members, 'atk') + syn.atk) * (1 + sumTeam(members, 'weaken'));
  hp *= 1 + syn.hpPct;
  const regen = syn.regen * hp;
  return {
    atk: atk * atkMult,
    bossAtk: bossAtk * atkMult * (1 + syn.boss),
    hp,
    heal: heal * (1 + syn.heal) + regen,
    regen,
    armor: Math.min(MAX_ARMOR, sumTeam(members, 'armor') + syn.armor),
    creditMult: 1 + sumTeam(members, 'credits') + syn.credits,
    bossCreditMult: 1 + sumTeam(members, 'credits') + syn.credits + sumTeam(members, 'bossCredits') + syn.bossCredits,
  };
}

// ---------- Welt und Fortschritt ----------

// Skalierung pro Zone (über alle Gebiete fortlaufend)
export const SCALE = { waves: WAVES_PER_ZONE, hp: 1.16, atk: 1.12, reward: 1.13, bossHp: 20, bossAtk: 3, bossReward: 60 };

export const zoneKey = (planet, region, index) => `${planet}-${region}-z${index}`;
/** Abschnitt 0-3 einer Zone (Zonen 1-5, 6-10, 11-15, 16-20). */
export const sectionOf = (index) => Math.floor((index - 1) / ZONES_PER_SECTION);

/** Alle Daten einer Zone, berechnet aus Gebiet und Zonennummer. */
export function zoneInfo(planetId, regionId, index) {
  const { planet, region } = findRegion(planetId, regionId);
  const section = sectionOf(index);
  const sec = region.sections[section];
  const type = ENEMY_TYPES[sec.enemy];
  const g = regionOrdinal(planetId, regionId) * ZONES_PER_REGION + (index - 1);
  const hp = 60 * Math.pow(SCALE.hp, g);
  const atk = 3 * Math.pow(SCALE.atk, g);
  const isBossZone = index === ZONES_PER_REGION;
  return {
    id: zoneKey(planetId, regionId, index),
    key: zoneKey(planetId, regionId, index),
    planet, region, index, section,
    name: sec.name,
    waves: SCALE.waves,
    enemy: { sprite: sec.enemy, name: type.name, icon: type.icon, hp: hp * type.hp, atk: atk * type.atk },
    boss: isBossZone
      ? { sprite: region.boss.sprite, name: region.boss.name, icon: region.boss.icon, hp: hp * SCALE.bossHp, atk: atk * SCALE.bossAtk }
      : null,
    reward: 5 * Math.pow(SCALE.reward, g),
    bossReward: isBossZone ? Math.round(5 * Math.pow(SCALE.reward, g) * SCALE.bossReward) : 0,
  };
}

export function currentZone(state) {
  const { planet, region, zoneIndex } = state.location;
  return zoneInfo(planet, region, zoneIndex);
}

function spawnEnemy(zone, boss) {
  const e = boss ? zone.boss : zone.enemy;
  return { name: e.name, icon: e.icon, sprite: e.sprite, section: zone.section, hp: e.hp, maxHp: e.hp, atk: e.atk, boss };
}

export function regionCleared(state, planet, region) {
  return !!state.zones[zoneKey(planet, region, ZONES_PER_REGION)]?.cleared;
}

export function ownsGroundVehicle(state) {
  return Object.keys(garage(state).owned).some((id) => VEHICLES[id]?.kind === 'ground');
}

/** Raumfahrt (und damit weitere Planeten) erst nach Abschluss des ganzen Planeten. */
export function planetCleared(state, planetId) {
  const planet = WORLD.find((p) => p.id === planetId);
  return planet.regions.every((r) => regionCleared(state, planetId, r.id));
}

export function spaceUnlocked(state) {
  return planetCleared(state, 'p1');
}

/** Warum ein Gebiet gesperrt ist (null = offen). */
export function regionLock(state, planetId, regionId) {
  const { pi, ri } = findRegion(planetId, regionId);
  if (pi === 0 && ri === 0) return null;
  if (ri === 0) {
    const prev = WORLD[pi - 1];
    if (!planetCleared(state, prev.id)) return `Erst ${prev.name} erobern`;
    return 'Raumschiffe folgen bald';
  }
  const prev = WORLD[pi].regions[ri - 1];
  if (!regionCleared(state, planetId, prev.id)) return `Erst Gebietsboss in ${prev.name} besiegen`;
  if (!ownsGroundVehicle(state)) return 'Bodenfahrzeug nötig (Hangar)';
  return null;
}

export function zoneUnlocked(state, planetId, regionId, index) {
  if (regionLock(state, planetId, regionId)) return false;
  if (index === 1) return true;
  return !!state.zones[zoneKey(planetId, regionId, index - 1)]?.cleared;
}

/** Reisen in eine freigeschaltete Zone. */
export function travel(state, planet, region, index) {
  if (!zoneUnlocked(state, planet, region, index)) return state;
  const s = { ...state, location: { planet, region, zone: `z${index}`, zoneIndex: index } };
  return resetBattle(s);
}

export function setAutoAdvance(state, on) {
  return { ...state, autoAdvance: on };
}

export function newGame(now = Date.now()) {
  const starter = makeCharacter('soldier', 'common', 'Kael', { origin: 'terran', traits: ['leader'] });
  let state = {
    version: SAVE_VERSION,
    credits: 0,
    roster: [starter],
    team: [starter.id],
    location: { planet: 'p1', region: 'r1', zone: 'z1', zoneIndex: 1 },
    zones: {}, // zoneKey -> { kills, cleared }
    autoAdvance: true,
    battle: null,
    stats: { kills: 0, bossKills: 0 },
    vehicles: { owned: {}, active: null },
    lastTick: now,
  };
  state = { ...state, market: rollMarket(state) };
  return resetBattle(state);
}

export function zoneProgress(state, key = currentZone(state).key) {
  return state.zones[key] ?? { kills: 0, cleared: false };
}

function resetBattle(state, boss = false) {
  const zone = currentZone(state);
  const ts = teamStats(state);
  return {
    ...state,
    battle: {
      enemy: spawnEnemy(zone, boss),
      teamHp: ts.hp,
      spawnIn: 0,
      recoverIn: 0,
      log: state.battle?.log ?? [],
    },
  };
}

function addLog(battle, text) {
  battle.log = [text, ...battle.log].slice(0, 6);
}

/** Simuliert dt Sekunden Kampf. Gibt neuen Zustand und Ereignisse zurück. */
export function tick(state, dt, rng = Math.random) {
  const s = { ...state, battle: { ...state.battle, enemy: { ...state.battle.enemy } }, zones: { ...state.zones }, stats: { ...state.stats } };
  const b = s.battle;
  const zone = currentZone(s);
  const ts = teamStats(s);
  const events = { kills: 0, credits: 0, bossKilled: false, defeated: false, marketRefreshed: false };

  // Rekrutierungsmarkt erneuert sich mit der Zeit (auch offline)
  if (s.market) {
    const refreshIn = s.market.refreshIn - dt;
    if (refreshIn <= 0) {
      s.market = rollMarket(s, rng);
      events.marketRefreshed = true;
    } else {
      s.market = { ...s.market, refreshIn };
    }
  }

  if (ts.atk <= 0) return { state: s, events };
  b.teamHp = Math.min(b.teamHp, ts.hp);

  if (b.recoverIn > 0) {
    b.recoverIn = Math.max(0, b.recoverIn - dt);
    b.teamHp = Math.min(ts.hp, b.teamHp + (ts.hp / RECOVER_TIME) * dt);
    if (b.recoverIn === 0) {
      b.teamHp = ts.hp;
      b.enemy = spawnEnemy(zone, false);
    }
    return { state: s, events };
  }

  if (b.spawnIn > 0) {
    b.spawnIn = Math.max(0, b.spawnIn - dt);
    // Zwischen zwei Gegnern verschnauft das Team etwas
    b.teamHp = Math.min(ts.hp, b.teamHp + (ts.heal + ts.hp * BREATHER_REGEN) * dt);
    return { state: s, events };
  }

  b.enemy.hp -= (b.enemy.boss ? ts.bossAtk : ts.atk) * dt;
  b.teamHp = Math.min(ts.hp, b.teamHp - b.enemy.atk * (1 - ts.armor) * dt + ts.heal * dt);

  if (b.enemy.hp <= 0) {
    const prog = { ...zoneProgress(s, zone.id) };
    if (b.enemy.boss) {
      const reward = Math.round(zone.bossReward * ts.bossCreditMult);
      prog.cleared = true;
      s.credits += reward;
      events.credits += reward;
      events.bossKilled = true;
      s.stats.bossKills += 1;
      addLog(b, `💀 Gebietsboss besiegt: ${b.enemy.name}! +${reward} Credits`);
      events.regionCleared = true;
    } else {
      const reward = zone.reward * ts.creditMult;
      prog.kills += 1;
      s.credits += reward;
      events.credits += reward;
      events.kills += 1;
      s.stats.kills += 1;
      // Normale Zonen sind nach allen Wellen erobert
      if (!zone.boss && !prog.cleared && prog.kills >= zone.waves) {
        prog.cleared = true;
        events.zoneCleared = true;
        addLog(b, `✅ ${zone.name} (Zone ${zone.index}) erobert!`);
      }
    }
    s.zones[zone.key] = prog;
    b.enemy = spawnEnemy(zone, false);
    b.spawnIn = SPAWN_DELAY;
    // Automatisch weiter in die nächste Zone
    if (events.zoneCleared && s.autoAdvance !== false && zone.index < ZONES_PER_REGION) {
      const { planet, region } = s.location;
      const next = zone.index + 1;
      s.location = { planet, region, zone: `z${next}`, zoneIndex: next };
      b.enemy = spawnEnemy(currentZone(s), false);
      events.advanced = true;
    }
  } else if (b.teamHp <= 0) {
    events.defeated = true;
    addLog(b, b.enemy.boss ? `💥 Gegen ${b.enemy.name} verloren. Rückzug!` : '💥 Team besiegt. Rückzug!');
    b.teamHp = 0;
    b.recoverIn = RECOVER_TIME;
  }
  return { state: s, events };
}

/** Offline-Fortschritt: Simulation in 1-Sekunden-Schritten (nur normale Gegner). */
export function simulateOffline(state, seconds) {
  const total = Math.min(Math.max(0, Math.floor(seconds)), OFFLINE_CAP);
  let s = state;
  if (s.battle.enemy.boss) s = resetBattle(s, false);
  const before = { credits: s.credits, kills: s.stats.kills };
  for (let i = 0; i < total; i++) {
    s = tick(s, 1).state;
    // Offline wird nie ein Boss gekämpft
  }
  return {
    state: s,
    summary: { seconds: total, credits: s.credits - before.credits, kills: s.stats.kills - before.kills },
  };
}

export function canChallengeBoss(state) {
  const zone = currentZone(state);
  return !!zone.boss && zoneProgress(state, zone.key).kills >= zone.waves && !state.battle.enemy.boss;
}

export function challengeBoss(state) {
  if (!canChallengeBoss(state)) return state;
  const s = resetBattle(state, true);
  addLog(s.battle, `⚔️ Boss-Kampf gegen ${s.battle.enemy.name}!`);
  return s;
}

// ---------- Rekrutierungsmarkt ----------
// Kein Zufallskauf: Der Markt zeigt eine wechselnde Auswahl fertiger Kandidaten
// mit sichtbarer Klasse, Herkunft, Seltenheit und Eigenschaften. Man kauft gezielt.

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length) % arr.length];

function rollRarity(rng) {
  const total = Object.values(RARITIES).reduce((a, r) => a + r.weight, 0);
  let roll = rng() * total;
  for (const [key, r] of Object.entries(RARITIES)) {
    if (roll < r.weight) return key;
    roll -= r.weight;
  }
  return 'common';
}

/** Erzeugt einen Kandidaten. opts.origin / opts.classId erzwingen eine Achse. */
export function generateCandidate(rng = Math.random, opts = {}) {
  const classId = opts.classId ?? pick(Object.keys(CLASSES), rng);
  const origin = opts.origin ?? pick(Object.keys(ORIGINS), rng);
  const rarity = opts.rarity ?? rollRarity(rng);
  const subclassId = opts.subclassId ?? pick(subclassesOf(classId), rng);
  const sub = SUBCLASSES[subclassId];
  // Zufällige Eigenschaften ohne Dopplung mit der Unterklasse (perk / Fliegen)
  const pool = Object.keys(TRAITS).filter((t) => t !== sub.perk && !(sub.flying && TRAITS[t].flying));
  const traits = [];
  while (traits.length < RARITIES[rarity].traits) {
    const t = pick(pool.filter((x) => !traits.includes(x)), rng);
    traits.push(t);
  }
  return makeCharacter(classId, rarity, pick(NAMES, rng), { origin, traits, subclassId });
}

/** Häufigste Herkunft im Team (für den "passt zum Team"-Kandidaten). */
function teamFocusOrigin(state) {
  const counts = {};
  for (const c of teamMembers(state)) counts[c.origin] = (counts[c.origin] ?? 0) + 1;
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best?.[0];
}

/** Kaderplätze wachsen mit eroberten Gebieten (später auch über Basis/Station). */
export function rosterCapacity(state) {
  const regions = WORLD.reduce((n, p) => n + p.regions.filter((r) => regionCleared(state, p.id, r.id)).length, 0);
  return Math.min(ROSTER.max, ROSTER.base + ROSTER.perRegion * regions + (state.bonusRosterSlots ?? 0));
}

export const hiresLeft = (state) => MARKET_HIRES - (state.market?.hires ?? 0);
export const rerollsLeft = (state) => MARKET_REROLLS - (state.market?.rerolls ?? 0);

export function rollMarket(state, rng = Math.random) {
  const focus = state.roster?.length ? teamFocusOrigin(state) : undefined;
  const offers = [];
  for (let i = 0; i < MARKET_SIZE; i++) {
    // Der erste Platz passt immer zur Herkunft deines Teams, damit Synergien planbar sind
    offers.push(generateCandidate(rng, i === 0 && focus ? { origin: focus } : {}));
  }
  return { offers, refreshIn: MARKET_REFRESH };
}

export function offerPrice(state, offer) {
  return Math.ceil(40 * RARITIES[offer.rarity].price * Math.pow(1.5, state.roster.length - 1));
}

export function rerollCost(state) {
  return Math.ceil(15 * Math.pow(1.5, state.roster.length - 1));
}

export function canBuy(state, index) {
  const offer = state.market?.offers[index];
  return !!offer && state.roster.length < rosterCapacity(state) && hiresLeft(state) > 0 && state.credits >= offerPrice(state, offer);
}

export function buyOffer(state, index) {
  if (!canBuy(state, index)) return state;
  const c = state.market.offers[index];
  const cost = offerPrice(state, c);
  const offers = state.market.offers.map((o, i) => (i === index ? null : o));
  const team = canJoinTeam(state, c) ? [...state.team, c.id] : state.team;
  return withTeamHpScaled(state, {
    ...state,
    credits: state.credits - cost,
    roster: [...state.roster, c],
    team,
    market: { ...state.market, offers, hires: (state.market.hires ?? 0) + 1 },
    lastRecruit: c.id,
  });
}

export function rerollMarket(state, rng = Math.random) {
  const cost = rerollCost(state);
  if (state.credits < cost || rerollsLeft(state) <= 0) return state;
  // Neue Kandidaten, aber Kontingent und Timer der Runde bleiben
  const fresh = rollMarket(state, rng);
  const m = state.market;
  return {
    ...state,
    credits: state.credits - cost,
    market: { ...fresh, refreshIn: m.refreshIn, hires: m.hires ?? 0, rerolls: (m.rerolls ?? 0) + 1 },
  };
}

/** Abfindung beim Entlassen: ein Teil der Upgrade-Kosten kommt zurück. */
export function dismissRefund(c) {
  return Math.floor(investedCredits(c) * DISMISS_REFUND);
}

/** Entlässt ein Crewmitglied, das nicht im Team ist (schafft Platz im Kader). */
export function dismiss(state, charId) {
  if (state.team.includes(charId) || state.roster.length <= 1) return state;
  const c = state.roster.find((x) => x.id === charId);
  if (!c) return state;
  const stats = { ...state.stats, dismissed: (state.stats?.dismissed ?? 0) + 1 };
  return { ...state, credits: state.credits + dismissRefund(c), roster: state.roster.filter((x) => x.id !== charId), stats };
}

/**
 * Upgradet um n Level. n = 'max' kauft so viele wie bezahlbar.
 * Bei fester Menge wird nur gekauft, wenn alle n bezahlbar sind.
 */
export function upgrade(state, charId, n = 1) {
  const c = state.roster.find((x) => x.id === charId);
  if (!c) return state;
  const count = n === 'max' ? maxUpgrades(c, state.credits) : n;
  if (count < 1) return state;
  const cost = upgradeCost(c, count);
  if (state.credits < cost) return state;
  const roster = state.roster.map((x) => (x.id === charId ? { ...x, level: x.level + count } : x));
  return withTeamHpScaled(state, { ...state, credits: state.credits - cost, roster });
}

/** Einsatzplätze; später erweitern Fahrzeuge diese Werte. */
export function teamSlots(state) {
  const v = activeVehicle(state);
  const extra = v ? VEHICLES[v.id].slots : {};
  return { ground: TEAM_SLOTS.ground + (extra.ground ?? 0), air: TEAM_SLOTS.air + (extra.air ?? 0) };
}

// ---------- Fahrzeuge ----------

export function garage(state) {
  return state.vehicles ?? { owned: {}, active: null };
}

/** Hangar ist nach dem ersten besiegten Boss offen. */
/** Hangar mit Bodenfahrzeugen nach dem Gebietsboss von Gebiet 1. */
export function hangarUnlocked(state) {
  return regionCleared(state, 'p1', 'r1');
}

/** Luftfahrzeuge erst nach Gebiet 3. */
export function vehicleUnlocked(state, id) {
  const v = VEHICLES[id];
  if (!v || !hangarUnlocked(state)) return false;
  return v.kind === 'ground' || regionCleared(state, 'p1', 'r3');
}

export function activeVehicle(state) {
  const g = garage(state);
  if (!g.active || !g.owned[g.active]) return null;
  return { id: g.active, level: g.owned[g.active] };
}

/** Prozent-Boni des aktiven Fahrzeugs; wachsen um 25 % des Grundwerts pro Level. */
export function vehicleBonus(state, v = activeVehicle(state)) {
  if (!v) return {};
  const scale = 1 + 0.25 * (v.level - 1);
  return Object.fromEntries(Object.entries(VEHICLES[v.id].bonus).map(([k, x]) => [k, x * scale]));
}

export function vehicleCost(id) {
  return VEHICLES[id].cost;
}

export function vehicleUpgradeCost(id, level) {
  return Math.ceil(VEHICLES[id].cost * 0.5 * Math.pow(1.6, level - 1));
}

/** Kürzt das Team, falls nach einem Fahrzeugwechsel Plätze fehlen (vorne bleibt). */
function fitTeam(state) {
  let team = [...state.team];
  const fits = (t) => {
    const u = slotUsage({ ...state, team: t });
    return u.ground <= u.slots.ground && u.air <= u.slots.air;
  };
  while (team.length > 1 && !fits(team)) team = team.slice(0, -1);
  return team;
}

export function buyVehicle(state, id) {
  const g = garage(state);
  if (!VEHICLES[id] || g.owned[id] || !vehicleUnlocked(state, id)) return state;
  const cost = vehicleCost(id);
  if (state.credits < cost) return state;
  const vehicles = { owned: { ...g.owned, [id]: 1 }, active: g.active ?? id };
  return withTeamHpScaled(state, { ...state, credits: state.credits - cost, vehicles });
}

export function upgradeVehicle(state, id) {
  const g = garage(state);
  const level = g.owned[id];
  if (!level || level >= VEHICLE_MAX_LEVEL) return state;
  const cost = vehicleUpgradeCost(id, level);
  if (state.credits < cost) return state;
  return withTeamHpScaled(state, { ...state, credits: state.credits - cost, vehicles: { ...g, owned: { ...g.owned, [id]: level + 1 } } });
}

/** Fahrzeug einsetzen (id) oder abziehen (null). */
export function setVehicle(state, id) {
  const g = garage(state);
  if (id !== null && !g.owned[id]) return state;
  if (g.active === id) return state;
  const next = { ...state, vehicles: { ...g, active: id } };
  return withTeamHpScaled(state, { ...next, team: fitTeam(next) });
}

/** Belegung: Flieger füllen zuerst den Luftplatz, alle anderen brauchen Bodenplätze. */
export function slotUsage(state, members = teamMembers(state)) {
  const slots = teamSlots(state);
  const flyers = members.filter(isFlying).length;
  const air = Math.min(flyers, slots.air);
  const ground = members.length - air;
  return { ground, air, slots };
}

export function canJoinTeam(state, c) {
  if (state.team.includes(c.id)) return false;
  const u = slotUsage(state, [...teamMembers(state), c]);
  return u.ground <= u.slots.ground && u.air <= u.slots.air;
}

export function toggleTeam(state, charId) {
  let team;
  if (state.team.includes(charId)) {
    if (state.team.length <= 1) return state; // mindestens ein Mitglied
    team = state.team.filter((id) => id !== charId);
  } else {
    const c = state.roster.find((x) => x.id === charId);
    if (!c || !canJoinTeam(state, c)) return state;
    team = [...state.team, charId];
  }
  return withTeamHpScaled(state, { ...state, team });
}

// Hält den HP-Anteil des Teams gleich, wenn sich die maximalen HP ändern.
function withTeamHpScaled(prev, next) {
  const oldMax = teamStats(prev).hp;
  const newMax = teamStats(next).hp;
  const ratio = oldMax > 0 ? prev.battle.teamHp / oldMax : 1;
  return { ...next, battle: { ...next.battle, teamHp: newMax * ratio } };
}

export function serialize(state) {
  return JSON.stringify(state);
}

const ORIGIN_KEYS = Object.keys(ORIGINS);

/** Hebt alte Spielstände auf die aktuelle Version. */
export function migrate(s) {
  if (s.version === 1) {
    const roster = s.roster.map((c, i) => ({
      ...c,
      origin: c.origin ?? ORIGIN_KEYS[i % ORIGIN_KEYS.length],
      traits: c.traits ?? [CLASS_DEFAULT_TRAIT[c.classId]],
    }));
    s = { ...s, roster, version: 2 };
  }
  if (s.version === 2) {
    // Fraktionen und Unterklassen
    const roster = s.roster.map((c) => {
      const subclassId = c.subclassId ?? subclassesOf(c.classId)[0];
      const perk = SUBCLASSES[subclassId]?.perk;
      let traits = (c.traits ?? []).map((t) => (t === 'nanoHeal' ? 'healDrone' : t));
      if (perk && !traits.includes(perk)) traits = [perk, ...traits];
      return { ...c, subclassId, traits, origin: c.origin === 'colonist' ? 'pirate' : c.origin };
    });
    s = { ...s, roster, version: 3 };
    s = { ...s, market: rollMarket(s) };
  }
  if (s.version === 3) {
    // Zonen 1-20 pro Gebiet: alte Zonen-IDs ('z1') bekommen den vollen Schlüssel
    const loc = s.location ?? {};
    const index = loc.zoneIndex ?? (parseInt(String(loc.zone ?? 'z1').replace(/\D/g, ''), 10) || 1);
    const planet = loc.planet ?? 'p1';
    const region = loc.region ?? 'r1';
    const zones = {};
    for (const [k, v] of Object.entries(s.zones ?? {})) zones[k.includes('-') ? k : zoneKey(planet, region, parseInt(k.slice(1), 10) || 1)] = v;
    s = { ...s, version: 4, zones, autoAdvance: s.autoAdvance ?? true, location: { planet, region, zone: `z${index}`, zoneIndex: index } };
    if (s.battle) s = resetBattle(s);
  }
  return s;
}

export function deserialize(json) {
  try {
    let s = JSON.parse(json);
    if (!s || !Array.isArray(s.roster)) return null;
    s = migrate(s);
    if (s.version !== SAVE_VERSION) return null;
    return s;
  } catch {
    return null;
  }
}
