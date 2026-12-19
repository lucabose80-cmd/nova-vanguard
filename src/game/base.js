// Planetenbasis: feste Stellung auf dem Planeten, auf dem dein Trupp kämpft.
//
// - Stufe ergibt sich aus dem Fortschritt auf dem Planeten: Feldlager -> Außenposten (Gebiet 1 erobert)
//   -> Festung (alle Gebiete erobert, also alle KI-Gegner des Planeten besiegt). Im Galaxiekrieg
//   ist das Hauptquartier eines Planeten seine Festung (dort reicht die Gebietsmehrheit, siehe war.js).
// - Von der Basis aus gehen Missionen los (ersetzt die alten Expeditionen): zu Fuß oder mit einem
//   Fahrzeug. Jedes Fahrzeug kann genau eine Mission mit eigener Belohnung (keine zwei mit gleicher Mechanik).
// - Wer nicht im Trupp, nicht in einer Kriegsgarnison und nicht auf Mission ist, verschanzt sich in der
//   Basis und verteidigt sie gegen Überfälle. Entsandte Figuren fehlen also der Verteidigung.
// - Verschanzung: Angreifer müssen offenes Gelände überqueren. Die Verteidiger schießen während des
//   Anlaufs, ohne getroffen zu werden (je größer die Basis, desto länger der Anlauf).
//
// Gespeichert in state.expeditions (laufende Missionen, Feldname aus Kompatibilität) und state.base.
import { frontierReward, isAway, generateCandidate, canJoinTeam, garage, setVehicle, vehicleCount, vehiclesOnMission, armyList, rosterCapacity, regionCleared, charStats } from './engine.js';
import { isGarrisoned, anchorBoss, winChance } from './war.js';
import { squadSide, aiSide, clash, sidePower } from './warCombat.js';
import { WORLD, VEHICLES } from './data.js';
import { isFleetMode, getFlagship, ESCORTS } from './flagship.js';
import * as BK from './barracks.js';
import * as LD from './landing.js';

const H = 3600;

// ---------- Basis ----------

export const BASE_TIERS = [
  { id: 'camp', name: 'Feldlager', icon: '⛺', missions: 2, defenders: 3, approach: 3, desc: 'Zelte und Sandsäcke. Noch unentdeckt, keine Überfälle.' },
  { id: 'outpost', name: 'Außenposten', icon: '🏗️', missions: 3, defenders: 5, approach: 6, desc: 'Bunker und Wachtürme. Gegner des Planeten überfallen ihn.' },
  { id: 'fortress', name: 'Festung', icon: '🏰', missions: 4, defenders: 8, approach: 12, desc: 'Große Basis mit Mauern und Geschützstellungen.' },
];

export const newBase = () => ({ raidClock: RAID.interval, shield: 0, breach: 0, log: [], lastRaid: null });
export const getBase = (state) => state.base ?? newBase();
// Die Basis steht auf dem am weitesten ausgebauten Planeten (bei Gleichstand dem aktuellen):
// Wer mit dem Raumschiff nach Hyperion fliegt, behält seine Festung auf Kepler-7.
const levelOn = (state, p) => (p.regions.every((r) => regionCleared(state, p.id, r.id)) ? 2 : regionCleared(state, p.id, p.regions[0].id) ? 1 : 0);
const planetOf = (state) => {
  const here = WORLD.find((p) => p.id === (state.location?.planet ?? 'p1')) ?? WORLD[0];
  return WORLD.reduce((best, p) => (levelOn(state, p) > levelOn(state, best) ? p : best), here);
};

/** Stufe der Basis auf dem aktuellen Planeten (0 Feldlager, 1 Außenposten, 2 Festung). */
export function baseLevel(state, planet = planetOf(state)) {
  if (planet.regions.every((r) => regionCleared(state, planet.id, r.id))) return 2;
  if (regionCleared(state, planet.id, planet.regions[0].id)) return 1;
  return 0;
}
export const baseTier = (state) => BASE_TIERS[baseLevel(state)];
export const baseName = (state) => `${baseTier(state).name} ${planetOf(state).name}`;

/** Was fehlt zur nächsten Stufe (Text) oder null. */
export function nextTierHint(state) {
  const lvl = baseLevel(state);
  const p = planetOf(state);
  if (lvl === 0) return `${BASE_TIERS[1].icon} ${BASE_TIERS[1].name}: ${p.regions[0].name} erobern`;
  if (lvl === 1) {
    const left = p.regions.filter((r) => !regionCleared(state, p.id, r.id)).length;
    return `${BASE_TIERS[2].icon} ${BASE_TIERS[2].name}: alle Gebiete von ${p.name} erobern (noch ${left})`;
  }
  return null;
}

/** Frei in der Basis: nicht im Trupp, nicht in einer Kriegsgarnison, nicht auf Mission. */
export const atBase = (state, charId) => (isFleetMode(state) ? freeCompanies(state).some((c) => c.id === charId) : !state.team.includes(charId) && !isGarrisoned(state, charId) && !isAway(state, charId));

// ---------- Flottenmodus: Kompanien statt Figuren ----------
// Im Flottenmodus (state.flagship) sind die Einheiten der Basis die Kompanien der Kaserne (barracks.js). Wache,
// Verteidigung und Missionen laufen über sie; Missionsschiffe sind die Begleitschiffe des Outlander statt Fahrzeugen.
// Soldaten (state.roster) zählen dort nicht mehr. Der alte Trupp-Pfad bleibt für Trupp-Spielstände.

/** Kompanien, die gerade auf einer Mission sind. */
export const missionIds = (state) => new Set((state.expeditions ?? []).flatMap((e) => e.crew ?? [e.charId]));
/** Frei in der Basis: fertig ausgebildet, nicht im Träger, nicht in einer Garnison, nicht auf Mission. */
export const freeCompanies = (state) => BK.readyCompanies(state).filter((c) => !c.loaded && !missionIds(state).has(c.id));
/** Alle Kompanien, die die Basis im Ernstfall aufbieten könnte (auch auf Mission oder im Träger, nicht in Garnisonen). */
const raidPool = (state) => BK.readyCompanies(state).filter((c) => !String(c.loaded ?? '').startsWith('g:'));
const byLevel = (a, b) => (b.level ?? 1) - (a.level ?? 1);
/** Einheiten der Basis: im Flottenmodus Kompanien, sonst Figuren. */
export const baseUnits = (state) => (isFleetMode(state) ? BK.companies(state) : state.roster);
/** Szene: Armeen sind unsichtbar, im Flottenmodus stehen keine Figuren auf Wache. */
export const sceneGuards = (state) => (isFleetMode(state) ? [] : defenders(state));

const power = (c) => charStats(c).atk * charStats(c).hp;
/** Kreuzer-Besatzung ist dauerhaft abkommandiert: sie verteidigt die Basis nicht und bestimmt auch die Stärke der Angreifer nicht. */
export const onCruiser = (state, charId) => (state.fleet?.cruisers ?? []).some((k) => k.crew?.includes(charId));

/** Fest eingeteilte Wachen (nur freie Figuren zählen). */
export const guardIds = (state) => (getBase(state).guards ?? []).filter((id) => baseUnits(state).some((c) => c.id === id) && atBase(state, id));
export const isGuard = (state, charId) => guardIds(state).includes(charId);

/**
 * Verteidiger: zuerst die eingeteilten Wachen, freie Plätze füllen die stärksten übrigen freien Figuren
 * automatisch auf. Wachen schlägt der Missionsvorschlag nicht vor.
 */
export function defenders(state) {
  const n = baseTier(state).defenders;
  if (isFleetMode(state)) {
    const pinned = guardIds(state).map((id) => freeCompanies(state).find((c) => c.id === id)).filter(Boolean).slice(0, n);
    const rest = freeCompanies(state).filter((c) => !pinned.includes(c)).sort(byLevel);
    return [...pinned, ...rest].slice(0, n);
  }
  const pinned = guardIds(state).map((id) => state.roster.find((c) => c.id === id)).slice(0, n);
  const rest = state.roster.filter((c) => atBase(state, c.id) && !pinned.includes(c)).sort((a, b) => power(b) - power(a));
  return [...pinned, ...rest].slice(0, n);
}

/** Wache ein-/austeilen (höchstens so viele wie Verteidigerplätze). */
export function toggleGuard(state, charId) {
  const base = getBase(state);
  const cur = guardIds(state);
  if (cur.includes(charId)) return { ...state, base: { ...base, guards: cur.filter((x) => x !== charId) } };
  if (!atBase(state, charId) || cur.length >= baseTier(state).defenders) return state;
  return { ...state, base: { ...base, guards: [...cur, charId] } };
}

// ---------- Missionen ----------

/**
 * Missionsarten. vehicle: nötiges Fahrzeug (null = zu Fuß). crew: [min, max].
 * hours: wählbare Dauern (erste ist Vorgabe im Sheet). Belohnung siehe missionReward.
 */
export const MISSIONS = {
  recon: { name: 'Aufklärung', icon: '🧭', vehicle: null, crew: [1, 1], hours: [1, 4, 8], desc: 'Eine Figur zu Fuß: Credits.' },
  supply: { name: 'Versorgungsfahrt', icon: '📦', vehicle: 'transport', crew: [1, 3], hours: [1, 4, 8], desc: 'Transporter nimmt bis zu 3 Figuren mit: Credits für alle, +10 % Ladung.' },
  assault: { name: 'Vorstoß', icon: '💣', vehicle: 'walker', crew: [2, 3], hours: [4], desc: 'Läufer sprengt eine Bresche: der nächste Gebietsboss startet mit weniger Leben.' },
  rescue: { name: 'Rettungseinsatz', icon: '🆘', vehicle: 'medevac', crew: [1, 2], hours: [6], desc: 'Gleiter birgt Versprengte: eine seltene oder epische Figur schließt sich an (kostenlos).' },
  fortify: { name: 'Stellungsbau', icon: '🏗️', vehicle: 'stomper', crew: [2, 3], hours: [5], desc: 'Stampfer rammt Fundamente ein: der nächste Überfall trifft eine um 35 % schwächere Angreifertruppe.' },
  calibrate: { name: 'Zielübung', icon: '🔆', vehicle: 'prism', crew: [1, 3], hours: [3], desc: 'Prisma-Panzer eicht die Mannschaft: jede Figur steigt eine Stufe auf (kostenlos).' },
  sapper: { name: 'Pionierkonvoi', icon: '🧨', vehicle: 'miner', crew: [1, 2], hours: [4], desc: 'Minenraupe schafft Werkstoff heran: das nächste Fahrzeug-Upgrade kostet 35 % weniger.' },
  airlift: { name: 'Anwerbeflug', icon: '🛩️', vehicle: 'dropship', crew: [1, 2], hours: [6], desc: 'Landungsschiff holt Freiwillige: 3 zusätzliche Markt-Wechsel (bis zur nächsten Marktauffrischung).' },
  bounty: { name: 'Kopfgeldjagd', icon: '🎯', vehicle: 'bike', crew: [1, 2], hours: [2], desc: 'Jagdbike spürt Freiwillige auf: 2 zusätzliche Anwerbungen im Markt.' },
  logistics: { name: 'Logistikflug', icon: '📡', vehicle: 'carrier', crew: [1, 2], hours: [3], desc: 'Drohnenträger beschleunigt den Nachschub: alle anderen laufenden Missionen 2 Std. schneller.' },
  firesupport: { name: 'Feuerleitung', icon: '☄️', vehicle: 'artillery', crew: [1, 2], hours: [4], desc: 'Artillerie sichert den Rückzug: die nächste Niederlage kostet keine Rückzugszeit.' },
  strike: { name: 'Luftschlag', icon: '🎯', vehicle: 'gunship', crew: [1, 2], hours: [3], desc: 'Kanonenboot bombardiert Gegnerlager: 12 Std. keine Überfälle auf die Basis.' },
};
export const MISSION_IDS = Object.keys(MISSIONS);

/**
 * Missionen im Flottenmodus: Kompanien fliegen mit einem Begleitschiff (ship = Klasse aus flagship.js ESCORTS, null = zu Fuß).
 * Jede Klasse hat genau eine Mission. Das Schiff bleibt im Verband (kämpft weiter), ist aber für eine zweite Mission belegt.
 * Der Schiffs-Level kürzt die Dauer wie früher der Fahrzeug-Level.
 */
export const FLEET_MISSIONS = {
  recon: { name: 'Spähtrupp', icon: '🧭', ship: null, crew: [1, 1], hours: [1, 4, 8], desc: 'Eine Kompanie klärt zu Fuß auf: Credits.' },
  supply: { name: 'Nachschubflug', icon: '📦', ship: 'frigate', crew: [1, 3], hours: [1, 4, 8], desc: 'Fregatte fliegt bis zu 3 Kompanien: Credits für alle, +10 % Ladung.' },
  assault: { name: 'Vorstoß', icon: '💣', ship: 'bomber', crew: [2, 3], hours: [4], desc: 'Bomber setzt Sprengtrupps ab: der nächste Gebietsboss startet mit weniger Leben.' },
  rescue: { name: 'Bergung', icon: '🆘', ship: 'fighter', crew: [1, 2], hours: [6], desc: 'Jäger birgt Versprengte: eine neue Kompanie schließt sich an (kostenlos, wenn die Kaserne Platz hat).' },
  strike: { name: 'Luftschlag', icon: '🎯', ship: 'destroyer', crew: [1, 2], hours: [3], desc: 'Zerstörer bombardiert Gegnerlager: 12 Std. keine Überfälle auf die Basis.' },
  calibrate: { name: 'Drill', icon: '🔆', ship: null, crew: [1, 3], hours: [3], desc: 'Gemeinsame Übung: jede teilnehmende Kompanie steigt eine Stufe auf (kostenlos).' },
};
export const FLEET_MISSION_IDS = Object.keys(FLEET_MISSIONS);
/** Missionsarten des Spielstands (Flotte oder Trupp). */
export const missionTable = (state) => (isFleetMode(state) ? FLEET_MISSIONS : MISSIONS);
export const missionIdsOf = (state) => Object.keys(missionTable(state));
const CREDITS_TYPES = ['recon', 'supply'];

// Alte Expeditionswerte (Aufklärung). Playtest Runde 5: höchstens ~1/3 des Offline-Kampfeinkommens.
export const EXP_OPTIONS = [
  { hours: 1, mult: 1, label: '1 Std.' },
  { hours: 4, mult: 1.15, label: '4 Std.' },
  { hours: 8, mult: 1.3, label: '8 Std.' },
];
const BASE_PER_HOUR = 45;
export const EXP_LEVEL_CAP = 100;
export const EXP_INCOME_SHARE = 0.055; // je Figur und Stunde, vom Kampfeinkommen (Credits/s) des Trupps
export const SUPPLY_CARGO = 1.1; // Ladefläche: +10 % auf die Credits der Fahrt
export const SUPPLY_EXTRA = 0.4; // Mitfahrer 2 und 3 bringen je 40 % (Balancing: Missionen bleiben Zusatz)
export const CREDIT_SLOTS = 2; // höchstens 2 Credit-Missionen gleichzeitig, weitere Plätze für Sondermissionen
export const VEHICLE_MISSION = { perLevel: 0.04, maxCut: 0.36 }; // Fahrzeug-Level: Mission kürzer
export const BREACH = { base: 0.12, perLevel: 0.015, max: 0.3 }; // Vorstoß: Boss-Leben weniger
export const STRIKE_SHIELD = 12 * H;
export const FORT_CUT = 0.35; // Stellungsbau: nächster Überfall schwächer
export const SAPPER_DISCOUNT = 0.35; // Pionierkonvoi: nächstes Fahrzeug-Upgrade günstiger
export const AIRLIFT_REROLLS = 3;
export const BOUNTY_HIRES = 2; // Kopfgeldjagd: zusätzliche Anwerbungen
export const LOGISTICS_HOURS = 2; // Logistikflug: andere Missionen schneller
export const RESCUE_EPIC = { base: 0.1, perLevel: 0.05 }; // Rettung: Chance auf episch

/** Missionsplätze der Basis (Feldlager 2, Außenposten 3, Festung 4). */
export const missionSlots = (state) => baseTier(state).missions;
/** Alte Konstante (Feldlager); maßgeblich ist missionSlots(state). */
export const EXP_SLOTS = BASE_TIERS[0].missions;

export const expList = (state) => state.expeditions ?? [];
export const crewOf = (e) => e.crew ?? [e.charId];
/** Fahrzeuge, die gerade auf Mission sind. */
export const vehiclesAway = (state) => expList(state).map((e) => e.vehicle).filter(Boolean);

/** Credits einer Figur auf einer Credit-Mission (Aufklärung-Formel). */
export function expReward(state, charId, hours) {
  // Flottenmodus: Kompanie-Stufe 1-10 entspricht dem Figuren-Level 10-100
  const c = isFleetMode(state) ? BK.companies(state).find((x) => x.id === charId) : state.roster.find((x) => x.id === charId);
  const opt = EXP_OPTIONS.find((o) => o.hours === hours);
  if (!c || !opt) return 0;
  const lvl = isFleetMode(state) ? (c.level ?? 1) * 10 : c.level;
  const formula = BASE_PER_HOUR * hours * opt.mult * (1 + Math.min(lvl, EXP_LEVEL_CAP) / 100) * frontierReward(state);
  // Deckel: höchstens ein Anteil des tatsächlichen Kampfeinkommens (gleitender Mittelwert). Die Formel allein
  // hing nur an der vordersten Zone und überholte das Einkommen eines festsitzenden Trupps um das Mehrfache.
  const cap = state.incomeAvg === undefined ? Infinity : EXP_INCOME_SHARE * state.incomeAvg * H * hours * opt.mult;
  return Math.ceil(Math.min(formula, cap));
}

const vehicleLevel = (state, id) => (id ? garage(state).owned[id] ?? 0 : 0);

/** Begleitschiffe, die gerade auf Mission sind (Flottenmodus). */
export const shipsAway = (state) => expList(state).map((e) => e.ship).filter(Boolean);
/** Das beste freie Begleitschiff der Klasse (Flottenmodus) oder null. */
export function freeShip(state, cls) {
  if (!cls) return null;
  const away = shipsAway(state);
  return [...getFlagship(state).escorts].filter((e) => e.type === cls && !away.includes(e.id)).sort((a, b) => b.level - a.level)[0] ?? null;
}
/** Fahrzeug- bzw. Schiffs-Level der Mission. */
const toolLevel = (state, m) => (isFleetMode(state) ? freeShip(state, m?.ship)?.level ?? 0 : vehicleLevel(state, m?.vehicle));
const needsTool = (state, m) => (isFleetMode(state) ? !!m?.ship : !!m?.vehicle);

/** Missionsdauer in Stunden: Fahrzeug- oder Schiffs-Level kürzt (bis −36 %). */
export function missionHours(state, type, hours) {
  const m = missionTable(state)[type];
  const lvl = toolLevel(state, m);
  const cut = needsTool(state, m) ? Math.min(VEHICLE_MISSION.maxCut, VEHICLE_MISSION.perLevel * (lvl - 1)) : 0;
  return hours * (1 - cut);
}

/** Belohnung einer Mission: { credits, breach, recruit, shield }. */
export function missionReward(state, type, crew, hours) {
  const m = missionTable(state)[type];
  const lvl = toolLevel(state, m);
  if (type === 'recon') return { credits: expReward(state, crew[0], hours) };
  if (type === 'supply') {
    const each = crew.map((id) => expReward(state, id, hours)).sort((a, b) => b - a);
    return { credits: Math.ceil(each.reduce((n, x, i) => n + x * (i === 0 ? 1 : SUPPLY_EXTRA), 0) * SUPPLY_CARGO) };
  }
  if (type === 'assault') return { breach: Math.min(BREACH.max, BREACH.base + BREACH.perLevel * (lvl - 1) + 0.02 * (crew.length - 2)) };
  if (type === 'rescue') return { recruit: Math.min(0.6, RESCUE_EPIC.base + RESCUE_EPIC.perLevel * (lvl - 1) + 0.05 * (crew.length - 1)) };
  if (type === 'strike') return { shield: STRIKE_SHIELD };
  if (type === 'bounty') return { hires: BOUNTY_HIRES + Math.floor((lvl - 1) / 4) };
  if (type === 'logistics') return { speed: LOGISTICS_HOURS };
  if (type === 'firesupport') return { retreat: 1 };
  if (type === 'fortify') return { fort: Math.min(0.6, FORT_CUT + 0.02 * (lvl - 1)) };
  if (type === 'calibrate') return { levels: 1 };
  if (type === 'sapper') return { discount: Math.min(0.6, SAPPER_DISCOUNT + 0.02 * (lvl - 1)) };
  if (type === 'airlift') return { rerolls: AIRLIFT_REROLLS + Math.floor((lvl - 1) / 3) };
  return {};
}

/** Warum eine Mission gerade nicht startet (null = geht). */
export function missionBlock(state, type, crew) {
  const m = missionTable(state)[type];
  if (!m) return 'Unbekannt';
  if (isFleetMode(state)) return fleetMissionBlock(state, type, m, crew);
  if (expList(state).length >= missionSlots(state)) return 'Alle Missionsplätze belegt';
  if (CREDITS_TYPES.includes(type) && expList(state).filter((e) => CREDITS_TYPES.includes(e.type ?? 'recon')).length >= CREDIT_SLOTS) return `Höchstens ${CREDIT_SLOTS} Credit-Missionen`;
  if (m.vehicle) {
    if (!garage(state).owned[m.vehicle]) return `${VEHICLES[m.vehicle].icon} ${VEHICLES[m.vehicle].name} fehlt`;
    if (vehiclesAway(state).filter((v) => v === m.vehicle).length >= vehicleCount(state, m.vehicle)) return `${VEHICLES[m.vehicle].icon} schon unterwegs`;
  }
  if (type === 'assault' && getBase(state).breach > 0) return 'Bresche liegt schon bereit';
  if (type === 'rescue' && state.roster.length + expList(state).filter((e) => e.type === 'rescue').length >= rosterCapacity(state)) return 'Kader voll';
  if (!crew || crew.length < m.crew[0]) return `Mindestens ${m.crew[0]} Figur${m.crew[0] > 1 ? 'en' : ''}`;
  if (crew.length > m.crew[1] || new Set(crew).size !== crew.length) return 'Zu viele Figuren';
  if (!crew.every((id) => state.roster.some((c) => c.id === id) && atBase(state, id))) return 'Figur nicht frei';
  return null;
}

function fleetMissionBlock(state, type, m, crew) {
  if (expList(state).length >= missionSlots(state)) return 'Alle Missionsplätze belegt';
  if (CREDITS_TYPES.includes(type) && expList(state).filter((e) => CREDITS_TYPES.includes(e.type ?? 'recon')).length >= CREDIT_SLOTS) return `Höchstens ${CREDIT_SLOTS} Credit-Missionen`;
  if (m.ship) {
    const cls = ESCORTS[m.ship];
    if (!getFlagship(state).escorts.some((e) => e.type === m.ship)) return `${cls.icon} ${cls.name} fehlt`;
    if (!freeShip(state, m.ship)) return `${cls.icon} schon unterwegs`;
  }
  if (type === 'assault' && getBase(state).breach > 0) return 'Bresche liegt schon bereit';
  if (type === 'rescue') {
    if (!BK.hasBarracks(state)) return 'Erst die Kaserne bauen';
    if (BK.companies(state).length + expList(state).filter((e) => e.type === 'rescue').length >= BK.slotCount(state)) return 'Kaserne voll';
  }
  if (!crew || crew.length < m.crew[0]) return `Mindestens ${m.crew[0]} Kompanie${m.crew[0] > 1 ? 'n' : ''}`;
  if (crew.length > m.crew[1] || new Set(crew).size !== crew.length) return 'Zu viele Kompanien';
  if (!crew.every((id) => atBase(state, id))) return 'Kompanie nicht frei';
  return null;
}

/** Freie Figuren für eine Mission, beste zuerst (Vorschlag im Sheet). */
export function suggestCrew(state, type) {
  const m = missionTable(state)[type];
  if (isFleetMode(state)) return freeCompanies(state).filter((c) => !isGuard(state, c.id)).sort(byLevel).slice(0, m.crew[1]).map((c) => c.id);
  return state.roster.filter((c) => atBase(state, c.id) && !isGuard(state, c.id)).sort((a, b) => b.level - a.level).slice(0, m.crew[1]).map((c) => c.id);
}

export function sendMission(state, type, crew, hours, now = state.lastTick ?? Date.now()) {
  const m = missionTable(state)[type];
  if (!m || !m.hours.includes(hours) || missionBlock(state, type, crew)) return state;
  const reward = missionReward(state, type, crew, hours);
  let s = state;
  if (isFleetMode(state)) {
    const ship = freeShip(state, m.ship);
    const e = { type, charId: crew[0], crew, ship: ship?.id ?? null, shipType: m.ship, start: now, hours: missionHours(state, type, hours), reward: reward.credits ?? 0, effect: reward };
    return { ...s, expeditions: [...expList(s), e] };
  }
  // Fährt der eingesetzte Wagen los, fehlt er dem Trupp bis zur Rückkehr
  if (m.vehicle && garage(s).active === m.vehicle && vehicleCount(s, m.vehicle) - vehiclesOnMission(s, m.vehicle) <= 1) s = setVehicle(s, null);
  const e = { type, charId: crew[0], crew, vehicle: m.vehicle, start: now, hours: missionHours(state, type, hours), reward: reward.credits ?? 0, effect: reward };
  return { ...s, expeditions: [...expList(s), e] };
}

/** Alte Schnittstelle: eine Figur zu Fuß auf Aufklärung. */
export const canSendExpedition = (state, charId) => !missionBlock(state, 'recon', [charId]);
export const sendExpedition = (state, charId, hours, now) => sendMission(state, 'recon', [charId], hours, now);

export function expStatus(state, now = state.lastTick ?? Date.now()) {
  return expList(state).map((e, index) => {
    const c = state.roster.find((x) => x.id === e.charId);
    const total = e.hours * H * 1e3;
    // Geräteuhr zurückgestellt: nie länger als die Dauer, nie negativer Fortschritt
    const left = Math.min(total, Math.max(0, e.start + total - now));
    return { ...e, type: e.type ?? 'recon', index, char: c, left: left / 1000, progress: Math.max(0, Math.min(1, 1 - left / total)), ready: left <= 0 };
  });
}

export function claimExpedition(state, index, now = state.lastTick ?? Date.now(), rng = Math.random) {
  const e = expStatus(state, now)[index];
  if (!e || !e.ready) return state;
  const fx = e.effect ?? {};
  let s = {
    ...state,
    credits: state.credits + (e.reward ?? 0),
    expeditions: expList(state).filter((_, i) => i !== index),
    stats: { ...state.stats, expeditions: (state.stats?.expeditions ?? 0) + 1 },
  };
  const base = { ...getBase(s) };
  if (fx.breach) base.breach = Math.max(base.breach ?? 0, fx.breach);
  if (fx.shield) base.shield = Math.max(base.shield ?? 0, fx.shield);
  if (fx.fort) base.fort = Math.max(base.fort ?? 0, fx.fort);
  if (fx.retreat) base.retreat = 1;
  if (fx.discount) base.discount = Math.max(base.discount ?? 0, fx.discount);
  s = { ...s, base };
  if (isFleetMode(s)) {
    if (fx.levels) {
      const b = BK.getBarracks(s);
      s = { ...s, barracks: { ...b, companies: b.companies.map((c) => (crewOf(e).includes(c.id) && c.level < BK.MAX_COMPANY_LEVEL ? { ...c, level: c.level + fx.levels } : c)) } };
    }
    if (fx.speed) s = { ...s, expeditions: expList(s).map((x) => ({ ...x, start: x.start - fx.speed * H * 1e3 })) };
    if (fx.recruit !== undefined) {
      const g = BK.grantCompany(s, rng);
      if (g) s = { ...g, stats: { ...g.stats, rescued: (g.stats?.rescued ?? 0) + 1 } };
    }
    return s;
  }
  if (fx.levels) {
    s = { ...s, roster: s.roster.map((c) => (crewOf(e).includes(c.id) && c.level < EXP_LEVEL_CAP ? { ...c, level: c.level + fx.levels } : c)) };
    s = { ...s, team: s.team };
  }
  if (fx.speed) s = { ...s, expeditions: expList(s).map((x) => ({ ...x, start: x.start - fx.speed * H * 1e3 })) };
  if (fx.hires && s.market) s = { ...s, market: { ...s.market, hires: Math.max(-fx.hires, (s.market.hires ?? 0) - fx.hires) } };
  if (fx.rerolls) {
    const m = s.market;
    if (m) s = { ...s, market: { ...m, rerolls: Math.max(-fx.rerolls, (m.rerolls ?? 0) - fx.rerolls) } };
  }
  if (fx.recruit !== undefined && s.roster.length < rosterCapacity(s)) {
    const c = generateCandidate(rng, { rarity: rng() < fx.recruit ? 'epic' : 'rare' });
    s = { ...s, roster: [...s.roster, c], lastRecruit: c.id, stats: { ...s.stats, rescued: (s.stats?.rescued ?? 0) + 1 } };
    if (canJoinTeam(s, c)) s = { ...s, team: [...s.team, c.id] };
  }
  // Zurückgekehrtes Fahrzeug wieder einsetzen, wenn gerade keins fährt
  if (e.vehicle && !garage(s).active && garage(s).owned[e.vehicle]) s = setVehicle(s, e.vehicle);
  return s;
}

// ---------- Überfälle ----------

/**
 * interval: Sekunden zwischen Überfällen (echte Zeit, auch offline). relative: Stärke der Angreifer
 * als Anteil der voll besetzten Basis (empty: Anteil des Trupps, wenn niemand außerhalb des Trupps ist). loot: Beute bei Abwehr in Kills der vordersten Zone.
 * plunder: Anteil der Credits aus zurückgekehrten, nicht abgeholten Missionen, den Plünderer mitnehmen. tierMult: Festung ruft stärkere Angreifer (die volle Besetzung wächst sonst davon). steal: Anteil der Credits auf der Hand, den sie bei einer Niederlage zusätzlich erbeuten.
 */
export const RAID = { interval: 4 * H, relative: 1.2, empty: 0.15, roll: [0.85, 1.15], steep: 1.2, approachBonus: 0.02, fleetRelative: 1.0, loot: 25, plunder: 0.7, steal: 0.04, tierMult: [1, 1, 1.8], logSize: 5 };
const RAID_FACTIONS = ['rust', 'swarm', 'iron'];
export const raidsActive = (state) => baseLevel(state) >= 1;

/** Fraktion der Angreifer: wechselt mit dem Gebiet, in dem der Trupp steht. */
export function raidFaction(state) {
  const p = planetOf(state);
  const i = Math.max(0, p.regions.findIndex((r) => r.id === state.location?.region));
  return RAID_FACTIONS[i % RAID_FACTIONS.length];
}

/**
 * Kampfkraft der Angreifer (ohne Würfel): Anteil dessen, was deine Basis voll besetzt aufbieten könnte
 * (die stärksten Figuren außerhalb des Trupps, auch wenn sie gerade auf Mission sind). Wer Figuren
 * losschickt, verteidigt also schwächer gegen gleich starke Angreifer.
 */
export function raidPower(state) {
  const n = baseTier(state).defenders;
  if (isFleetMode(state)) {
    const pool = raidPool(state).sort(byLevel).slice(0, n);
    if (!pool.length) return LD.rawPower(state, [{ level: 1 }]) * RAID.empty;
    return LD.rawPower(state, pool) * RAID.fleetRelative * (RAID.tierMult[baseLevel(state)] ?? 1);
  }
  const pool = state.roster
    .filter((c) => !state.team.includes(c.id) && !isGarrisoned(state, c.id) && !onCruiser(state, c.id))
    .sort((a, b) => charStats(b).atk * charStats(b).hp - charStats(a).atk * charStats(a).hp)
    .slice(0, n)
    .map((c) => c.id);
  if (!pool.length) return sidePower(squadSide(state, state.team)) * RAID.empty;
  return sidePower(squadSide(state, pool)) * RAID.relative * (RAID.tierMult[baseLevel(state)] ?? 1);
}

/**
 * Gefecht Angreifer gegen Verteidiger. Konter, Boni und Angriffsmuster zählen wie im Krieg (warCombat).
 * Anlauf-Beschuss: Die Verteidiger schießen approach Sekunden, bevor die Angreifer heran sind
 * (die Angreifer verlieren so viel Leben). Bewusst weicher als ein Kriegsgefecht (RAID.steep),
 * damit eine halb besetzte Basis noch eine Chance hat. Liefert die Abwehrchance (0..1).
 */
export function raidClash(state, power = raidPower(state)) {
  if (isFleetMode(state)) {
    const list = defenders(state);
    if (!list.length) return { chance: 0, approachDmg: 0, defenders: 0 };
    // Pioniere stärken die Stellungen (wie Garnison), der Anlauf-Beschuss und ein Begleitschiff im Hangar kommen dazu
    const fx = BK.landingEffects(state, list);
    const approach = 1 + RAID.approachBonus * baseTier(state).approach;
    const def = LD.rawPower(state, list) * (1 + (fx.garrison ?? 0)) * approach * (1 + vehicleDefense(state));
    return { chance: winChance(def, power), approachDmg: 0, defenders: list.length };
  }
  const ids = defenders(state).map((c) => c.id);
  const def = squadSide(state, ids);
  const vd = vehicleDefense(state);
  if (!def.empty && vd > 0) { def.dps *= 1 + vd; def.hp *= 1 + vd; def.ts = { ...def.ts, hp: def.hp }; }
  if (def.empty) return { chance: 0, approachDmg: 0, defenders: 0 };
  const att = aiSide(power, raidFaction(state), anchorBoss());
  const approachDmg = Math.min(att.hp * 0.9, def.dps * baseTier(state).approach * (1 - (att.ts.armor ?? 0)));
  const hp = att.hp - approachDmg;
  const r = clash({ ...att, hp, ts: { ...att.ts, hp } }, def);
  // Zeitverhältnis aus dem Gefecht, aber flachere Kurve
  const q = Math.pow(Math.max(1e-9, r.killB) / Math.max(1e-9, r.killA), RAID.steep / 2);
  const chance = Number.isFinite(q) ? q / (1 + q) : 1;
  return { chance, approachDmg: approachDmg / att.hp, defenders: ids.length };
}

/**
 * Ein einziges Fahrzeug verteidigt die Basis: Schaden und Leben der Verteidiger +6 % plus 1,5 % je Stufe (höchstens +25 %).
 * Der Spieler wählt es im Hangar (base.defender). Ohne Wahl nimmt die Basis automatisch das stärkste geparkte Fahrzeug.
 * Das Fahrzeug muss daheim geparkt sein (nicht im Trupp, nicht auf Mission).
 */
export const VEHICLE_DEFENSE = { base: 0.06, perLevel: 0.015, max: 0.25 };
/** Fahrzeuge, die gerade geparkt sind und verteidigen könnten. */
export function parkedVehicles(state) {
  const g = garage(state);
  return Object.entries(g.owned).filter(([id]) => VEHICLES[id] && vehicleCount(state, id) - vehiclesOnMission(state, id) - (g.active === id ? 1 : 0) - armyList(state).filter((a) => a === id).length > 0).map(([id]) => id);
}
/** Das verteidigende Fahrzeug (Wahl des Spielers, sonst das stärkste geparkte) oder null. */
export function defenderVehicle(state) {
  const parked = parkedVehicles(state);
  const pick = getBase(state).defender;
  if (pick && parked.includes(pick)) return pick;
  const g = garage(state);
  return parked.sort((a, b) => g.owned[b] - g.owned[a])[0] ?? null;
}
/** Verteidiger-Fahrzeug wählen; dasselbe nochmal antippen = zurück zur Automatik. */
export function setDefenderVehicle(state, id) {
  const base = getBase(state);
  if (!id || base.defender === id) return { ...state, base: { ...base, defender: null } };
  if (!garage(state).owned[id]) return state;
  return { ...state, base: { ...base, defender: id } };
}
export function vehicleDefense(state) {
  if (isFleetMode(state)) {
    // Ein Begleitschiff (das beste freie) deckt die Basis aus der Luft
    const best = [...getFlagship(state).escorts].filter((e) => !shipsAway(state).includes(e.id)).sort((a, b) => b.level - a.level)[0];
    return best ? Math.min(VEHICLE_DEFENSE.max, VEHICLE_DEFENSE.base + VEHICLE_DEFENSE.perLevel * best.level) : 0;
  }
  const id = defenderVehicle(state);
  if (!id) return 0;
  return Math.min(VEHICLE_DEFENSE.max, VEHICLE_DEFENSE.base + VEHICLE_DEFENSE.perLevel * garage(state).owned[id]);
}

/** Credits, die Plünderer bei einer Niederlage mitnehmen würden. */
export function plunderable(state, now = state.lastTick ?? Date.now()) {
  return expStatus(state, now).filter((e) => e.ready).reduce((n, e) => n + Math.floor((e.reward ?? 0) * RAID.plunder), 0);
}

/** Uhr der Basis vorstellen (dt Sekunden echte Zeit). Gibt { state, raid } zurück. */
export function advanceBase(state, dt, rng = Math.random) {
  let base = getBase(state);
  if (dt <= 0) return { state, raid: null };
  const shield = Math.max(0, (base.shield ?? 0) - dt);
  if (!raidsActive(state)) return { state: shield !== base.shield ? { ...state, base: { ...base, shield } } : state, raid: null };
  base = { ...base, shield, raidClock: (base.raidClock ?? RAID.interval) - dt };
  let s = { ...state, base };
  let raid = null;
  while (s.base.raidClock <= 0) {
    s.base = { ...s.base, raidClock: s.base.raidClock + RAID.interval };
    if ((s.base.shield ?? 0) > 0) continue; // Luftschlag: Gegnerlager zerstört
    raid = resolveRaid(s, rng);
    s = raid.state;
  }
  return { state: s, raid: raid?.result ?? null };
}

/** Einen Überfall jetzt auflösen (auch für den Testmodus). */
export function resolveRaid(state, rng = Math.random) {
  const [lo, hi] = RAID.roll;
  const fort = getBase(state).fort ?? 0;
  const power = raidPower(state) * (lo + (hi - lo) * rng()) * (1 - fort);
  const { chance, defenders: n } = raidClash(state, power);
  const won = rng() < chance;
  const faction = raidFaction(state);
  let s = { ...state };
  let loot = 0;
  let lost = 0;
  if (won) {
    loot = Math.ceil(RAID.loot * frontierReward(state));
    s.credits = s.credits + loot;
  } else {
    const now = state.lastTick ?? Date.now();
    const ready = new Set(expStatus(state, now).filter((e) => e.ready).map((e) => e.index));
    s.expeditions = expList(state).map((e, i) => {
      if (!ready.has(i) || !e.reward) return e;
      const take = Math.floor(e.reward * RAID.plunder);
      lost += take;
      return { ...e, reward: e.reward - take };
    });
    const stolen = Math.floor(s.credits * RAID.steal);
    s.credits -= stolen;
    lost += stolen;
  }
  const result = { won, loot, lost, faction, defenders: n, chance, n: (state.stats?.raidsWon ?? 0) + (state.stats?.raidsLost ?? 0) + 1 };
  const text = won
    ? `🛡️ Überfall abgewehrt (${n} Verteidiger): +${loot} Credits Beute`
    : n === 0
      ? `🔥 Basis überrannt, niemand zur Verteidigung${lost ? `: ${lost} Credits geplündert` : ''}`
      : `🔥 Überfall nicht abgewehrt${lost ? `: ${lost} Credits geplündert` : ''}`;
  const base = getBase(s);
  s.base = { ...base, fort: 0, log: [text, ...(base.log ?? [])].slice(0, RAID.logSize), lastRaid: result };
  s.stats = { ...s.stats, raidsWon: (s.stats?.raidsWon ?? 0) + (won ? 1 : 0), raidsLost: (s.stats?.raidsLost ?? 0) + (won ? 0 : 1) };
  return { state: s, result };
}

/** Bresche des Vorstoßes für einen Boss verbrauchen: liefert Anteil weniger Leben. */
export const breachOf = (state) => getBase(state).breach ?? 0;

/** Kurzfassung für Chip und Hinweise. */
export function baseSummary(state, now = state.lastTick ?? Date.now()) {
  const st = expStatus(state, now);
  const base = getBase(state);
  return {
    tier: baseTier(state),
    level: baseLevel(state),
    running: st.length,
    ready: st.filter((e) => e.ready).length,
    slots: missionSlots(state),
    defenders: defenders(state).length,
    raids: raidsActive(state),
    vehicleDefense: vehicleDefense(state),
    nextRaid: base.raidClock ?? RAID.interval,
    shield: base.shield ?? 0,
    breach: base.breach ?? 0,
    fort: base.fort ?? 0,
    retreat: base.retreat ?? 0,
    discount: base.discount ?? 0,
  };
}

