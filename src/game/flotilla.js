// Flotten der Kreuzer: Begleitschiffe kaufen und aufrüsten, Orbitalwachen der KI, Raumschlachten im Krieg.
// Baut auf fleet.js auf (state.fleet.cruisers = [{ id, crew, op, ... }]); hier kommen nur dazu:
//   cruiser.level   Kreuzerstufe (mehr Begleitplätze, stärkerer Kreuzer)
//   cruiser.escorts [{ cls, level, repair }]  repair = Kriegszeit, bis das Schiff wieder fliegt
//   cruiser.repair  Kriegszeit, bis der Kreuzer selbst wieder fliegt (nach verlorener Schlacht)
//   war.orbit[pid]  { down } Kriegszeit, bis die Orbitalwache eines KI-Planeten wieder steht
//   war.spaceLog    letzte Raumschlachten (Seed + Flotten, die Szene spielt sie daraus ab)
import { SHIP_CLASSES, FLEET, FACTION_FLEETS, cruiserTypeDef, typeMods, focusDef } from './shipData.js';
import { simulateBattle, battleChance, fleetLevel, fleetPower, composition } from './spaceBattle.js';
import { frontierReward, hasShip } from './engine.js';
import { SECTOR, FACTIONS, PLAYER } from './warData.js';
import { record } from './chronicle.js';

export const SHIPS_POST = FLEET.postIntercept;
const LOG_MAX = 6;
const CRUISER_NAMES = ['Speerspitze', 'Wachhund']; // wie fleet.js cruiserName, ohne Importzyklus
const cruiserLabel = (state, c) => { const i = getCruisers(state).indexOf(c); return CRUISER_NAMES[i] ?? `Kreuzer ${i + 1}`; };

const warTime = (state) => state.war?.time ?? 0;
const planet = (pid) => SECTOR.planets.find((p) => p.id === pid);

export const getCruisers = (state) => state.fleet?.cruisers ?? [];

// Flaggschiff (das Raumschiff aus fleet.js): eigene Begleitflotte wie ein Kreuzer, stärker (Start-Stufe 2, bis Stufe 7)
// und nimmt an koordinierten Stationsangriffen teil. state.fleet.flag = { level, escorts, repair, op } (nur wenn das Schiff steht).
export const FLAG_ID = 'flag';
export const FLAG = { name: 'Flaggschiff', baseLevel: 2, maxLevel: 7, costMult: 1.5 };
export const hasFlagship = (state) => hasShip(state);
export const getFlagship = (state) => (hasFlagship(state) ? { id: FLAG_ID, flag: true, name: FLAG.name, crew: [FLAG_ID], ...(state.fleet?.flag ?? {}) } : null);
export const isFlagship = (c) => c?.id === FLAG_ID;
/** Das Flaggschiff steckt am Boden fest (Bodenoperation läuft): nicht für Raumeinsätze frei. */
export const flagshipBusy = (state) => !!state.war?.op || !!state.fleet?.flag?.op;
export const findCruiser = (state, cid) => (cid === FLAG_ID ? getFlagship(state) : getCruisers(state).find((c) => c.id === cid));
export const cruiserLevel = (c) => c?.level ?? (c?.id === FLAG_ID ? FLAG.baseLevel : 1);
export const maxLevelOf = (c) => (c?.id === FLAG_ID ? FLAG.maxLevel : FLEET.cruiserMaxLevel);
/** Kreuzertyp (Flaggschiff und Altspielstände: Linienkreuzer). */
export const cruiserType = (c) => (c && c.id !== FLAG_ID && c.type && cruiserTypeDef(c.type) ? c.type : 'line');
export const escortSlots = (c) => Math.max(1, FLEET.slots(cruiserLevel(c)) + cruiserTypeDef(cruiserType(c)).slots);
/** Ausrichtung der Station (Altspielstände: Standard). */
export const stationFocusId = (state) => state.fleet?.station?.focus ?? 'standard';
export const stationFocus = (state) => focusDef(state.fleet?.station?.focus);

/** Begleitschiffe eines Kreuzers (neue Kreuzer bekommen die Startbesatzung). */
export function escortsOf(c) {
  if (!c) return [];
  return c.escorts ?? FLEET.starter.map((cls) => ({ cls, level: 1 }));
}

const isReady = (x, now) => !x.repair || x.repair <= now;
export const cruiserReady = (state, c) => !!c && isReady(c, warTime(state));

/** Kampfflotte eines Kreuzers: nur einsatzbereite Begleitschiffe. */
export function cruiserFleet(state, c, ctx = null) {
  const now = warTime(state);
  const type = cruiserType(c);
  const m = typeMods(type, ctx);
  return {
    name: c.name ?? cruiserLabel(state, c),
    capital: { level: cruiserLevel(c), ...(type !== 'line' ? { type } : {}), ...(m.hp !== 1 ? { hpMult: m.hp } : {}), ...(m.dps !== 1 ? { dpsMult: m.dps } : {}) },
    ships: escortsOf(c).filter((e) => isReady(e, now)).map(({ cls, level }) => ({ cls, level })),
  };
}

// ---------- Preise ----------

const unit = (state) => Math.max(1, frontierReward(state));
const price = (state, kills) => Math.ceil(Math.max(FLEET.cost.minCredits * (kills / FLEET.cost.build), kills * unit(state)));
const shipMult = (state) => (hasStationFocus(state) ? stationFocus(state).ship : 1);
export const repairMult = (state) => (hasStationFocus(state) ? stationFocus(state).repair : 1);
function hasStationFocus(state) { return !!state.fleet?.station && !state.fleet.station.damaged; }

export const escortBuildCost = (state) => Math.ceil(price(state, FLEET.cost.build) * shipMult(state));
export const escortUpgradeCost = (state, level) => Math.ceil(price(state, FLEET.cost.upgrade * Math.pow(FLEET.cost.upgradeGrowth, level - 1)) * shipMult(state));
export const cruiserUpgradeCost = (state, level, c = null) => price(state, FLEET.cost.cruiser * Math.pow(FLEET.cost.cruiserGrowth, level - 1) * (isFlagship(c) ? FLAG.costMult : 1));
/** Sofortreparatur kostet ein Viertel des Aufrüstpreises der aktuellen Stufe. */
export const repairCost = (state, level) => Math.ceil((escortUpgradeCost(state, level) / 4) * (hasStationFocus(state) ? stationFocus(state).repairCost : 1));

function patchCruiser(state, cid, fn) {
  if (cid === FLAG_ID) {
    const fl = getFlagship(state);
    if (!fl) return state;
    const { id, flag, name, crew, ...rest } = fn({ ...fl, escorts: escortsOf(fl).map((e) => ({ ...e })) });
    return { ...state, fleet: { ...state.fleet, flag: rest } };
  }
  const cruisers = getCruisers(state).map((c) => (c.id === cid ? fn({ ...c, escorts: escortsOf(c).map((e) => ({ ...e })) }) : c));
  return { ...state, fleet: { ...state.fleet, cruisers } };
}

export function canBuildEscort(state, cid, cls) {
  const c = findCruiser(state, cid);
  return !!c && !!SHIP_CLASSES[cls] && escortsOf(c).length < escortSlots(c) && state.credits >= escortBuildCost(state);
}

export function buildEscort(state, cid, cls) {
  if (!canBuildEscort(state, cid, cls)) return state;
  const cost = escortBuildCost(state);
  const next = patchCruiser(state, cid, (c) => ({ ...c, escorts: [...c.escorts, { cls, level: 1 }] }));
  return { ...next, credits: state.credits - cost };
}

export function canUpgradeEscort(state, cid, idx) {
  const e = escortsOf(findCruiser(state, cid))[idx];
  return !!e && e.level < FLEET.maxLevel && state.credits >= escortUpgradeCost(state, e.level);
}

export function upgradeEscort(state, cid, idx) {
  if (!canUpgradeEscort(state, cid, idx)) return state;
  const cost = escortUpgradeCost(state, escortsOf(findCruiser(state, cid))[idx].level);
  const next = patchCruiser(state, cid, (c) => {
    c.escorts[idx] = { ...c.escorts[idx], level: c.escorts[idx].level + 1 };
    return c;
  });
  return { ...next, credits: state.credits - cost };
}

/** Begleitschiff abwracken (Platz frei für eine andere Klasse). Keine Erstattung. */
export function scrapEscort(state, cid, idx) {
  const c = findCruiser(state, cid);
  if (!c || !escortsOf(c)[idx]) return state;
  return patchCruiser(state, cid, (x) => ({ ...x, escorts: x.escorts.filter((_, i) => i !== idx) }));
}

export function canUpgradeCruiser(state, cid) {
  const c = findCruiser(state, cid);
  return !!c && cruiserLevel(c) < maxLevelOf(c) && state.credits >= cruiserUpgradeCost(state, cruiserLevel(c), c);
}

export function upgradeCruiser(state, cid) {
  if (!canUpgradeCruiser(state, cid)) return state;
  const cost = cruiserUpgradeCost(state, cruiserLevel(findCruiser(state, cid)), findCruiser(state, cid));
  const next = patchCruiser(state, cid, (c) => ({ ...c, level: cruiserLevel(c) + 1 }));
  return { ...next, credits: state.credits - cost };
}

/** Sofort reparieren: alle beschädigten Schiffe dieses Kreuzers. */
export function repairAllCost(state, cid) {
  const c = findCruiser(state, cid);
  const now = warTime(state);
  if (!c) return 0;
  let sum = isReady(c, now) ? 0 : repairCost(state, cruiserLevel(c) * 2);
  for (const e of escortsOf(c)) if (!isReady(e, now)) sum += repairCost(state, e.level);
  return sum;
}

export function repairAll(state, cid) {
  const cost = repairAllCost(state, cid);
  if (!cost || state.credits < cost) return state;
  const next = patchCruiser(state, cid, (c) => ({ ...c, repair: 0, escorts: c.escorts.map((e) => ({ ...e, repair: 0 })) }));
  return { ...next, credits: state.credits - cost };
}

// ---------- KI-Flotten ----------

/** Flotte einer KI-Fraktion in Stärke einer Planetenstufe (Orbitalwache oder Angriffsflotte). */
export function factionFleet(faction, tier, fort = 0) {
  const g = FLEET.guard;
  const mix = (FACTION_FLEETS[faction] ?? FACTION_FLEETS.rust).mix;
  const n = Math.min(g.maxShips, g.baseShips + g.shipsPerTier * (tier - 1));
  const level = Math.max(1, Math.round(1 + g.levelPerTier * (tier - 1) + fort * g.fortLevels));
  return {
    name: FACTION_FLEETS[faction]?.name ?? 'Flotte',
    faction,
    capital: { level },
    ships: mix.slice(0, n).map((cls) => ({ cls, level })),
  };
}

/** Orbitalwache über einem Planeten (null = keine: Planet gehört dir oder die Wache ist vernichtet). */
export function guardFleet(state, pid) {
  const sp = state.war?.sector?.[pid];
  const p = planet(pid);
  if (!sp || !p) return null;
  const owner = sp.hq ?? sp.owners?.[0];
  if (!owner || owner === PLAYER || !FACTIONS[owner]) return null;
  if ((state.war.orbit?.[pid]?.down ?? 0) > warTime(state)) return null;
  return factionFleet(owner, p.tier, sp.fort ?? 0);
}

/** Orbit frei: Wache kürzlich geschlagen. Gilt als Vorteil für alle eigenen Operationen gegen diesen Planeten. */
export const orbitFree = (state, pid) => (state.war?.orbit?.[pid]?.down ?? 0) > warTime(state);
export const orbitDefMult = (state, pid) => (orbitFree(state, pid) ? FLEET.orbitFreeDef : 1);

// ---------- Schlachten ----------

function seedFor(state, salt) {
  const t = Math.floor(warTime(state));
  let h = 2166136261 ^ t;
  for (const ch of String(salt)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Folgen für die eigene Flotte: zerstörte Schiffe müssen in die Reparatur. */
export function damageCruiser(state, cid, res) {
  const now = warTime(state);
  const lost = new Set(res.lost.a);
  const ready = escortsOf(findCruiser(state, cid))
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => isReady(e, now));
  // res.lost.a nennt Indizes in der Kampfflotte (nur einsatzbereite Schiffe), zurück auf echte Plätze abbilden
  const hit = new Set(ready.filter((_, k) => lost.has(k)).map(({ i }) => i));
  return patchCruiser(state, cid, (c) => ({
    ...c,
    repair: lost.has('capital') ? now + FLEET.repair.capital * repairMult(state) : c.repair,
    escorts: c.escorts.map((e, i) => (hit.has(i) ? { ...e, repair: now + FLEET.repair.escort * repairMult(state) } : e)),
  }));
}

function pushReport(war, rep) {
  return { ...war, spaceLog: [rep, ...(war.spaceLog ?? [])].slice(0, LOG_MAX) };
}

/** Siegchance eines Kreuzers gegen die Orbitalwache (für die Anzeige; 1 = keine Wache). */
export function assaultChance(state, cid, pid) {
  const g = guardFleet(state, pid);
  const c = findCruiser(state, cid);
  if (!g) return 1;
  if (!cruiserReady(state, c)) return 0;
  return battleChance(cruiserFleet(state, c, 'assault'), g);
}

/**
 * Raumschlacht vor der Landung eines Kreuzers. Gibt { state, won, support } zurück:
 * support = Faktor für die Bodenstärke (1 ohne Wache, bis 1 + FLEET.support nach glattem Sieg).
 */
export function spaceAssault(state, cid, pid, seed = seedFor(state, `${cid}:${pid}`)) {
  const g = guardFleet(state, pid);
  const c = findCruiser(state, cid);
  if (!c) return { state, won: false, support: 1 };
  if (!g) return { state, won: true, support: 1 };
  const mine = cruiserFleet(state, c, 'assault');
  const res = simulateBattle(mine, g, seed);
  const won = res.winner === 'a';
  let next = damageCruiser(state, cid, res);
  let war = next.war;
  if (won) war = { ...war, orbit: { ...(war.orbit ?? {}), [pid]: { down: warTime(state) + FLEET.orbitDown } } };
  const p = planet(pid);
  war = pushReport(war, { id: `${Math.floor(warTime(state))}-${cid}`, t: warTime(state), kind: 'assault', cid, pid, seed, a: mine, b: g, won, aName: mine.name, bName: g.name });
  war = { ...war };
  record(war, { kind: 'assault', pid, faction: g.faction, replay: { type: 'space', a: mine, b: g, seed, won, aName: mine.name, bName: g.name } });
  next = { ...next, war };
  const support = won ? 1 + FLEET.support * res.survive.a : 1;
  return { state: next, won, support, report: { won, pid, planet: p?.name } };
}

// ---------- Verteidigungsflotten (stationierte Kreuzer) ----------

/** Planet, auf dem der Kreuzer als Verteidigungsflotte steht (nur solange der Planet dir gehört), sonst null. */
export function cruiserPost(state, c) {
  const pid = c?.post;
  return pid && state.war?.sector?.[pid]?.claimed ? pid : null;
}

/** Stationierte Kreuzer eines Planeten (auch beschädigte). */
export const postedAt = (state, pid) => getCruisers(state).filter((c) => cruiserPost(state, c) === pid);

/** Verteidigungsflotte eines eigenen Planeten: der stärkste einsatzbereite stationierte Kreuzer, sonst null. Auch Ziel für Spielerangriffe. */
export function defenseFleet(state, pid) {
  const ready = postedAt(state, pid).filter((c) => cruiserReady(state, c));
  if (!ready.length) return null;
  const best = ready.reduce((a, b) => (fleetPower(cruiserFleet(state, b)) > fleetPower(cruiserFleet(state, a)) ? b : a));
  return cruiserFleet(state, best, 'defend');
}

/** Stationieren: besetzter Planet (claimed), Kreuzer frei von Operationen, höchstens FLEET.postMax je Planet. */
export function canPost(state, cid, pid) {
  const c = findCruiser(state, cid);
  if (!c || c.op || !state.war?.sector?.[pid]?.claimed || cruiserPost(state, c) === pid) return false;
  return postedAt(state, pid).length < FLEET.postMax;
}

export function postCruiser(state, cid, pid) {
  if (!canPost(state, cid, pid)) return state;
  return patchCruiser(state, cid, (c) => ({ ...c, post: pid }));
}

/**
 * Orbit eines Planeten für die Karte: eigene Wache (Anzahl, Stufe), feindliche Orbitalwache (Stufe) und ob noch ein
 * Kreuzer dort stationiert werden kann (Planet besetzt, Platz frei, mindestens ein freier Kreuzer).
 */
export function orbitStatus(state, pid) {
  const posted = postedAt(state, pid);
  const best = defenseFleet(state, pid);
  const guard = guardFleet(state, pid);
  const claimed = !!state.war?.sector?.[pid]?.claimed;
  const free = claimed && posted.length < FLEET.postMax && getCruisers(state).some((c) => canPost(state, c.id, pid));
  return {
    posted: posted.length,
    own: best ? fleetBadge(best).level : posted.length ? 1 : 0,
    guard: guard ? fleetBadge(guard).level : 0,
    free,
  };
}

/** Zurück ins Dock (wieder frei für Operationen). */
export function recallCruiser(state, cid) {
  const c = findCruiser(state, cid);
  if (!c?.post) return state;
  return patchCruiser(state, cid, (x) => { const { post, ...rest } = x; return rest; });
}

/** Kreuzer, die einen anfliegenden Angriff abfangen: stationierte am Ziel zuerst, sonst freie im Stationssystem. */
export function interceptors(state, system, pid) {
  const posted = pid ? postedAt(state, pid).filter((c) => !c.op && cruiserReady(state, c)) : [];
  if (posted.length) return posted;
  const st = state.fleet?.station;
  if (!system || !st || st.system !== system || st.moving || st.damaged) return [];
  return getCruisers(state).filter((c) => !c.op && !cruiserPost(state, c) && cruiserReady(state, c));
}

/**
 * Anfliegenden KI-Angriff abfangen (einmal pro Anflug). Stärkster freier Kreuzer im Stationssystem kämpft.
 * Sieg: Angriff kommt nur mit FLEET.intercept an. Gibt { state, inc } zurück.
 */
export function interceptIncoming(state, inc, system, seed) {
  if (!inc || inc.intercepted !== undefined) return { state, inc };
  const pool = interceptors(state, system, inc.jump ? null : inc.pid);
  if (!pool.length) return { state, inc };
  const best = pool.reduce((a, b) => (fleetPower(cruiserFleet(state, b)) > fleetPower(cruiserFleet(state, a)) ? b : a));
  const tier = inc.jump ? 3 : planet(inc.pid)?.tier ?? 1;
  const foe = factionFleet(inc.faction, tier);
  const mine = cruiserFleet(state, best, 'defend');
  const res = simulateBattle(mine, foe, seed ?? seedFor(state, inc.id));
  const won = res.winner === 'a';
  let next = damageCruiser(state, best.id, res);
  next = { ...next, war: pushReport(next.war, { id: `${Math.floor(warTime(state))}-${inc.id}`, t: warTime(state), kind: 'intercept', cid: best.id, pid: inc.pid, seed: seed ?? seedFor(state, inc.id), a: mine, b: foe, won, aName: mine.name, bName: foe.name }) };
  return { state: next, inc: { ...inc, intercepted: won, defended: won && cruiserPost(state, best) === inc.pid, fleetLevel: fleetLevel(foe) } };
}

// ---------- Karte ----------

/** Kurzinfo einer Flotte für Marker: Stufe, Schiffe, Kraft, Klassen. */
export function fleetBadge(fleet) {
  if (!fleet) return null;
  return { level: fleetLevel(fleet), ships: 1 + fleet.ships.length, power: fleetPower(fleet), mix: composition(fleet), faction: fleet.faction };
}

/** Alle Flotten-Marker für die Karte: eigene Kreuzer, Orbitalwachen, Angriffsflotten im Anflug. */
/** Anflug einer Operation: `flying` solange die Reisezeit läuft, `eta` = Sekunden bis zur Ankunft. */
function flightOf(op) {
  if (!op?.travel) return {};
  const eta = op.left - (op.total - op.travel);
  return eta > 0 ? { flying: true, eta } : {};
}

export function mapFleets(state) {
  const out = [];
  const station = state.fleet?.station;
  for (const c of getCruisers(state)) {
    const f = cruiserFleet(state, c);
    const target = c.op?.planet ?? c.op?.pid;
    out.push({ kind: 'own', id: c.id, name: f.name, system: target ? planet(target)?.system : cruiserPost(state, c) ? planet(cruiserPost(state, c))?.system : station?.system, pid: target ?? cruiserPost(state, c) ?? null, posted: !!cruiserPost(state, c), ready: cruiserReady(state, c), ...flightOf(c.op), ...fleetBadge(f) });
  }
  const fl = getFlagship(state);
  if (fl && (state.fleet?.flag?.escorts?.length || fl.op)) {
    const f = cruiserFleet(state, fl);
    const target = fl.op?.planet;
    out.push({ kind: 'own', id: FLAG_ID, name: f.name, system: target ? planet(target)?.system : station?.system, pid: target ?? null, posted: false, ready: cruiserReady(state, fl), ...flightOf(fl.op), ...fleetBadge(f) });
  }
  for (const p of SECTOR.planets) {
    const g = guardFleet(state, p.id);
    if (g) out.push({ kind: 'guard', id: `g-${p.id}`, name: g.name, system: p.system, pid: p.id, ...fleetBadge(g) });
  }
  for (const inc of state.war?.incoming ?? []) {
    if (!inc.pid) continue;
    const f = factionFleet(inc.faction, planet(inc.pid)?.tier ?? 1);
    out.push({ kind: 'incoming', id: `i-${inc.id}`, name: f.name, system: planet(inc.pid)?.system, pid: inc.pid, arrive: inc.arrive, intercepted: inc.intercepted, ...fleetBadge(f) });
  }
  return out;
}

/** Marker gruppiert nach Planet (für die Systemkarte). */
export function fleetsByPlanet(state) {
  const by = {};
  for (const m of mapFleets(state)) if (m.pid) (by[m.pid] ??= []).push(m);
  return by;
}

/** Marker gruppiert nach System (für die Galaxiekarte): höchste Stufe je Art. */
export function fleetsBySystem(state) {
  const by = {};
  for (const m of mapFleets(state)) {
    if (!m.system) continue;
    const s = (by[m.system] ??= { own: null, guard: null, incoming: null, count: 0 });
    s.count++;
    if (!s[m.kind] || m.level > s[m.kind].level) s[m.kind] = m;
  }
  return by;
}

export const lastSpaceBattle = (state) => state.war?.spaceLog?.[0] ?? null;
