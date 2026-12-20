// Galaxiekrieg und Kommando (Prestige). Reine Logik, gibt neue Zustände zurück.
//
// Aufbau, damit später echte Spieler andocken:
// - state.war.sector ist die gemeinsame Karte: pro Planet die Eigentümer der Gebiete.
//   Eigentümer sind IDs: PLAYER ('me', online die Firebase-UID), eine KI-Fraktion oder später andere UIDs.
//   Lokal simuliert advanceWar die KI. Online kommt der Sektor vom Server, und Angriffe
//   werden dort aufgelöst (resolveAttack bleibt dieselbe Rechnung).
// - state.command ist dauerhaft und persönlich: Skillpunkte, Kommando-Baum, Ausbilder.
import { teamStats, regionCleared, zoneInfo, teamMembers, frontierReward, isAway, hasShip } from './engine.js';
import { resolveSiege, retreatCruiser } from './siege.js';
import { advanceRaids } from './stationRaid.js';
import { stationSystem, stationDefMult, advanceFleet, cruiserName } from './fleet.js';
import { orbitDefMult, interceptIncoming } from './flotilla.js';
import { record } from './chronicle.js';
import { FLEET as SHIPS } from './shipData.js';
import { matchupFactor, FACTION_PROFILES } from './matchup.js';
import { squadSide, fleetSide, aiSide, clash, sidePower } from './warCombat.js';
import { WORLD, RARITIES } from './data.js';
import { pvpOpen, calmOn } from './season.js';
import { CATCHUP, mentorFloor } from './catchup.js';
import { metaCombat } from './meta.js';
import { lanes, typeFx, attackDefMult, holdDefMult, normalizeSector, isMoon } from './world.js';
import { occBonus, campaignCleared, syncOccupation } from './occupation.js';
import { landingChance, garrisonPower as landGarrisonPower, garrison as landGarrison, referencePower, companiesOf, casualties, applyCasualties, leaveGarrison, releaseLost } from './landing.js';
import { companyName } from './barracks.js';
import { PLAYER, FACTIONS, SECTOR, WAR, COMMAND_TREE, PLANET_BONUS, JUMPS, SYSTEMS, HOME_SYSTEM, SYSTEM_BONUS_PVP_KEYS } from './warData.js';

export const PLAYER_ID = PLAYER;
const H = 3600;
export const DAY = 24 * H;

// ---------- Zustand ----------

export function newWar() {
  const sector = {};
  for (const p of SECTOR.planets) {
    sector[p.id] = { owners: p.regions.map(() => p.owner), hq: p.owner, fort: 0, claimed: false, claimSeq: 0, held: 0, shield: 0, cooldown: 0, lastAi: p.owner };
  }
  return { sector, jumps: {}, op: null, garrisons: {}, aiClock: WAR.aiInterval, window: { left: DAY, count: 0 }, seq: 0, log: [] };
}

export function newCommand() {
  return { points: 0, earned: 0, skills: {}, mentors: {}, retired: [], abandoned: 0 };
}

// normalizeSector: alte Spielstände bekommen neue Monde/Welten nachgetragen (world.js)
export const getWar = (state) => (state.war ? normalizeSector(state.war) : newWar());
export const getCommand = (state) => state.command ?? newCommand();
export const planetDef = (id) => SECTOR.planets.find((p) => p.id === id);
export const isFaction = (owner) => !!FACTIONS[owner];

function addWarLog(war, text) {
  war.log = [text, ...(war.log ?? [])].slice(0, WAR.logSize);
}

/** Galaxiekrieg nach ganz Kepler-7 (wie Raumfahrt). */
export function warUnlocked(state) {
  const p = WORLD[0];
  return p.regions.every((r) => regionCleared(state, p.id, r.id)) || !!state.war?.forceUnlock;
}

// ---------- Wege: Nachbarn und Sprungpunkte ----------

export const HOME_PLANET = WORLD[0].id;
export const systemOf = (pid) => (pid === HOME_PLANET ? HOME_SYSTEM : planetDef(pid)?.system);
export const jumpOpen = (state, jid) => !!getWar(state).jumps?.[jid];

/** Hast du auf dem Planeten Fuß gefasst? Kepler-7 zählt immer. */
export function hasPresence(state, pid) {
  if (pid === HOME_PLANET) return warUnlocked(state);
  const war = getWar(state);
  const sp = war.sector[pid];
  return !!sp && (playerRegions(war, pid) > 0 || hqOwner(sp) === PLAYER);
}

/** Nachbarplaneten über Flugrouten und offene Sprungpunkte. */
export function neighbors(state, pid) {
  const out = [];
  for (const [a, b] of lanes()) {
    if (a === pid) out.push(b);
    else if (b === pid) out.push(a);
  }
  for (const [jid, j] of Object.entries(JUMPS)) {
    if (!jumpOpen(state, jid)) continue;
    if (j.from === pid) out.push(j.to);
    else if (j.to === pid) out.push(j.from);
  }
  return out;
}

/** Erreichbar: eigener Planet oder Nachbar eines eigenen. */
export function reachable(state, pid) {
  return hasPresence(state, pid) || neighbors(state, pid).some((n) => hasPresence(state, n));
}

/** Wer kontrolliert ein offenes Tor? Alte Spielstände ('gate'/'breached') gehören dir. */
export function gateOwner(state, jid) {
  const j = getWar(state).jumps?.[jid];
  if (!j) return null;
  return typeof j === 'string' ? PLAYER : j.owner;
}
export const gateKind = (state, jid) => {
  const j = getWar(state).jumps?.[jid];
  return typeof j === 'string' ? j : j?.kind ?? null;
};

/**
 * Weg zu einem Planeten: frei über eigene Planeten, Flugrouten und eigene Tore.
 * Geht es nur über ein fremdes Tor, kostet es Maut und Zeit (toll = Tor-ID).
 */
export function routeTo(state, pid) {
  if (!reachable(state, pid)) return { ok: false, toll: null };
  // Funkstille am Saisonstart: Die Sprungnetze werden wiederhergestellt, niemand verlässt sein Heimatsystem
  if (calmOn(state) && systemOf(pid) !== HOME_SYSTEM && !hasPresence(state, pid)) return { ok: false, toll: null, calm: true };
  if (hasPresence(state, pid)) return { ok: true, toll: null };
  for (const [a, b] of lanes()) {
    if ((a === pid && hasPresence(state, b)) || (b === pid && hasPresence(state, a))) return { ok: true, toll: null };
  }
  let toll = null;
  for (const [jid, j] of Object.entries(JUMPS)) {
    if (!jumpOpen(state, jid)) continue;
    const other = j.from === pid ? j.to : j.to === pid ? j.from : null;
    if (!other || !hasPresence(state, other)) continue;
    if (gateOwner(state, jid) === PLAYER) return { ok: true, toll: null };
    toll = toll ?? jid;
  }
  return { ok: true, toll };
}

/** Maut pro Operation durch ein fremdes Tor: Anteil der Beute am Zielplaneten. */
export const tollCost = (pid, state) => Math.round(captureLoot(pid, state) * WAR.toll.lootShare);

/** Das Heimatsystem ist abgegrenzt, bis ein Sprungpunkt dorthin offen ist. */
export function systemSealed(state, sysId) {
  if (!SYSTEMS[sysId]?.home) return false;
  return !Object.entries(JUMPS).some(([jid, j]) => jumpOpen(state, jid) && (systemOf(j.from) === sysId || systemOf(j.to) === sysId));
}

export function blockadePower(jid) {
  const j = JUMPS[jid];
  return aiGarrisonPower(j.tier, j.faction) * WAR.blockade;
}

export function gateCost(jid) {
  const p = WORLD[0];
  const bossReward = zoneInfo(p.id, p.regions.at(-1).id, 20).bossReward;
  return Math.round(bossReward * WAR.gate.base * Math.pow(WAR.gate.step, JUMPS[jid].tier - 1));
}

/** Von welcher Seite du am Sprungpunkt stehst (null = keine). */
const jumpSide = (state, jid) => hasPresence(state, JUMPS[jid].from) || hasPresence(state, JUMPS[jid].to);

export function canBuildGate(state, jid) {
  const war = getWar(state);
  return !!war.joined && !!JUMPS[jid] && !jumpOpen(state, jid) && jumpSide(state, jid) && state.credits >= gateCost(jid);
}

/** Sprungtor bauen: kostet Credits, öffnet den Weg dauerhaft. */
export function buildGate(state, jid) {
  if (!canBuildGate(state, jid)) return state;
  const war = { ...getWar(state), jumps: { ...getWar(state).jumps, [jid]: { kind: 'gate', owner: PLAYER } } };
  addWarLog(war, `⛩️ Sprungtor gebaut: ${JUMPS[jid].name}. Du kontrollierst es.`);
  return { ...state, credits: state.credits - gateCost(jid), war };
}

export function canBreach(state, jid) {
  const war = getWar(state);
  return !!war.joined && !war.op && !!JUMPS[jid] && !jumpOpen(state, jid) && jumpSide(state, jid);
}

/** Fremd kontrolliertes Tor besetzen: danach reist du frei, andere zahlen dir Maut. */
export function canSeize(state, jid) {
  const war = getWar(state);
  return !!war.joined && !war.op && jumpOpen(state, jid) && gateOwner(state, jid) !== PLAYER && jumpSide(state, jid);
}

export function seizePower(state, jid) {
  return blockadePower(jid) * WAR.seize;
}

export function startSeize(state, jid) {
  if (!canSeize(state, jid)) return state;
  const war = getWar(state);
  const total = WAR.opBaseTime * JUMPS[jid].tier * (1 - skillValue(state, 'recon'));
  const next = { ...war, op: { jump: jid, seize: true, left: total, total, power: fleetWar(state) ? fleetPowerOf(state) : teamPower(state), team: opTeam(state) } };
  addWarLog(next, `🚀 Angriff auf die Torwache am ${JUMPS[jid].name} gestartet.`);
  return { ...state, war: next };
}

/** Blockade am Sprungpunkt freikämpfen (Operation mit dem Einsatzteam). */
export function startBreach(state, jid) {
  if (!canBreach(state, jid)) return state;
  const war = getWar(state);
  const total = WAR.opBaseTime * JUMPS[jid].tier * (1 - skillValue(state, 'recon'));
  const next = { ...war, op: { jump: jid, left: total, total, power: fleetWar(state) ? fleetPowerOf(state) : teamPower(state), team: opTeam(state) } };
  addWarLog(next, `🚀 Angriff auf die Blockade am ${JUMPS[jid].name} gestartet.`);
  return { ...state, war: next };
}

// ---------- Kommando-Baum ----------

export const skillLevel = (state, id) => getCommand(state).skills[id] ?? 0;
export const skillValue = (state, id) => skillLevel(state, id) * COMMAND_TREE[id].per;

export function skillCost(state, id) {
  const lvl = skillLevel(state, id);
  return lvl >= COMMAND_TREE[id].max ? Infinity : COMMAND_TREE[id].cost(lvl + 1);
}

export function buySkill(state, id) {
  const cmd = getCommand(state);
  const cost = skillCost(state, id);
  if (!COMMAND_TREE[id] || cmd.points < cost) return state;
  return { ...state, command: { ...cmd, points: cmd.points - cost, skills: { ...cmd.skills, [id]: skillLevel(state, id) + 1 } } };
}

/** Kampf- und Credit-Boni aus dem Kommando-Baum (Schlüssel wie Synergien). */
export function commandBonus(state, { pvp = false } = {}) {
  let atk = skillValue(state, 'firepower');
  let hpPct = skillValue(state, 'plating');
  if (pvp) {
    // Ewigkeits-Deckel: Wer Monate früher eingestiegen ist, darf im Spielerkampf nur begrenzt davon profitieren
    atk = Math.min(atk, WAR.pvpCommandCap, CATCHUP.pvpEternalCap);
    hpPct = Math.min(hpPct, WAR.pvpCommandCap, CATCHUP.pvpEternalCap);
  }
  return { atk, hpPct, credits: skillValue(state, 'supply') };
}

/** Ausbilder (Veteranen im Ruhestand): +3 % Schaden/Leben für ihre Klasse. */
export function mentorMult(state, classId, { pvp = false } = {}) {
  // Leih-Ausbilder: Sockel je Klasse, wächst mit den Saisons (Späteinsteiger, catchup.js)
  const own = Math.max(getCommand(state).mentors?.[classId] ?? 0, mentorFloor(state.season?.id ?? 1));
  const n = Math.min(pvp ? CATCHUP.pvpMentorCap : WAR.mentorMax, own);
  return 1 + n * WAR.mentorBonus;
}

/**
 * Kommandolimit: so viele Planeten (ohne Monde) ohne Überdehnung. Wächst mit Logistik (Kommando) und mit
 * überstandenen Saisons (Veteran, Konto), damit Dauerfortschritt mehr Systeme erlaubt (docs/progress-curve.md).
 */
export const commandLimit = (state) => WAR.baseCommandLimit + skillValue(state, 'logistics') + veteranCommand(state);
export const veteranCommand = (state) => Math.min(WAR.veteranCommandMax, Math.floor(state.account?.veteran ?? 0)) * WAR.veteranCommand;
/**
 * Planetengrenze: Über das Kommandolimit hinaus (mit Überdehnung) höchstens overreach weitere Planeten.
 * Darüber keine neuen Planeten: So bleibt auf der gemeinsamen Karte Platz für alle (keiner muss kämpfen).
 */
export const planetCap = (state) => commandLimit(state) + WAR.overreach;
export const heldCount = (state) => heldPlanets(state).filter((id) => !isMoon(id)).length;
/** Darf auf diesem Planeten ein neuer Brückenkopf entstehen? Gehaltene Planeten und Monde gehen immer. */
export function canExpandTo(state, pid) {
  if (isMoon(pid)) return true;
  const sp = getWar(state).sector[pid];
  if (sp && (sp.owners.includes(PLAYER) || hqOwner(sp) === PLAYER)) return true;
  return heldCount(state) < planetCap(state);
}
/** Zeitdehnung: gewählter Faktor, begrenzt auf die freigeschaltete Stufe (x2 / x4). Offline immer x1. */
export const warpMax = (state) => 2 ** skillLevel(state, 'timewarp');
export function warpFactor(state) {
  if (state.offline) return 1;
  return Math.max(1, Math.min(state.warp ?? 1, warpMax(state)));
}
export function setWarp(state, f) {
  return { ...state, warp: Math.max(1, Math.min(f, warpMax(state))) };
}
export const offlineBonusHours = (state) => skillValue(state, 'standby');
export const autopilotUnlocked = (state) => skillLevel(state, 'autopilot') > 0;

// ---------- Herrschaft ----------

/** Index des Hauptquartiers in Operationen und Angriffen (Gebiete sind 0..n-1). */
export const HQ = -1;
export const hqOwner = (sp) => sp.hq ?? sp.owners[0];
export const ownerAt = (sp, idx) => (idx === HQ ? hqOwner(sp) : sp.owners[idx]);

export function playerRegions(war, pid) {
  return war.sector[pid].owners.filter((o) => o === PLAYER).length;
}

/** Hält jemand die Mehrheit der Gebiete (Voraussetzung für einen HQ-Angriff)? */
export function holdsMajority(sp, owner) {
  return sp.owners.filter((o) => o === owner).length * 2 > sp.owners.length;
}

export function share(war, pid) {
  return playerRegions(war, pid) / planetDef(pid).regions.length;
}

/** Planeten, auf denen du ein Gebiet oder das HQ hältst. */
export function heldPlanets(state) {
  const war = getWar(state);
  return SECTOR.planets.filter((p) => playerRegions(war, p.id) > 0 || hqOwner(war.sector[p.id]) === PLAYER).map((p) => p.id);
}

export function overextension(state) {
  // Monde zählen nicht zur Überdehnung (kleine Außenposten im Orbit)
  return Math.max(0, heldCount(state) - commandLimit(state));
}

/**
 * Herrschaftsboni: Das HQ bringt hqShare des Bonus, die Gebiete den Rest anteilig (Teilboni).
 * Reihenfolge nach Eroberung des HQ, jeder weitere Planet zählt weniger.
 */
export function warBonusList(state) {
  const war = getWar(state);
  const held = heldPlanets(state)
    .map((id) => planetDef(id))
    .sort((a, b) => (war.sector[a.id].claimed ? war.sector[a.id].claimSeq : 1e9) - (war.sector[b.id].claimed ? war.sector[b.id].claimSeq : 1e9));
  return held.map((p, i) => {
    const sp = war.sector[p.id];
    const part = (sp.claimed ? WAR.hqShare : 0) + (1 - WAR.hqShare) * share(war, p.id);
    const f = Math.pow(WAR.diminish, i) * part * typeFx(p.id).bonus; // Planetentyp (z. B. Kristallwelt, junge Welt)
    return { id: p.id, factor: f, bonus: Object.fromEntries(Object.entries(p.bonus).map(([k, v]) => [k, v * f])) };
  });
}

/**
 * Systembonus: Wer in einem System alle Planeten besetzt (HQ) und überall die Gebietsmehrheit hält,
 * bekommt den Bonus des Systems (unabhängig von der Abnahme pro Planet, aber unter dem Kampf-Deckel).
 * Liefert pro System Fortschritt und Status (auch für die Anzeige auf der Karte).
 */
export function systemProgress(state, sysId) {
  const war = getWar(state);
  const planets = SECTOR.planets.filter((p) => p.system === sysId && !p.moonOf); // Monde sind optional
  const owned = planets.filter((p) => war.sector[p.id]?.claimed && holdsMajority(war.sector[p.id], PLAYER));
  const meta = SYSTEMS[sysId]?.bonus;
  // Kettenreaktion (Sternbruch): Ein eingebrochenes System bringt bis zum Saisonende keinen Bonus
  const broken = war.quake?.sys === sysId;
  return { id: sysId, total: planets.length, owned: owned.length, broken, active: !broken && !!meta && planets.length > 0 && owned.length === planets.length, bonus: meta };
}

export function systemBonusList(state) {
  if (!state.war) return [];
  return Object.keys(SYSTEMS).map((id) => systemProgress(state, id)).filter((x) => x.active);
}

export function systemBonus(state) {
  const total = {};
  for (const { bonus } of systemBonusList(state)) for (const [k, v] of Object.entries(bonus)) if (typeof v === 'number') total[k] = (total[k] ?? 0) + v;
  return total;
}

export function warBonus(state, { pvp = false } = {}) {
  const total = {};
  if (!state.war) return total;
  for (const [k, v] of Object.entries(occBonus(state))) total[k] = (total[k] ?? 0) + v;
  for (const { bonus } of warBonusList(state)) for (const [k, v] of Object.entries(bonus)) total[k] = (total[k] ?? 0) + v;
  for (const [k, v] of Object.entries(systemBonus(state))) if (!pvp || SYSTEM_BONUS_PVP_KEYS.includes(k)) total[k] = (total[k] ?? 0) + v;
  return total;
}

/**
 * Alle Boni aus Galaxiekrieg + Kommando für teamStats (additiv wie vehicleBonus).
 * Schaden und Leben zusammen gedeckelt (WAR.combatCap), damit Prestige nur abkürzt.
 */
export function prestigeBonus(state, opts) {
  if (!state.war && !state.command) return {};
  const out = { ...warBonus(state, { pvp: !!opts?.pvp }) };
  delete out.discount;
  const cmd = commandBonus(state);
  // Ewige Kampfboni aus Forschung, Relikten und Erfolgen (klein, siehe meta.js)
  const meta = metaCombat(state);
  const pvp = !!opts?.pvp;
  for (const k of ['atk', 'hpPct']) {
    // Im Spielerkampf zählen Kommando + Forschung/Relikte/Erfolge zusammen nur bis zum Ewigkeits-Deckel (Späteinsteiger)
    const eternal = (cmd[k] ?? 0) + (meta[k] ?? 0);
    out[k] = (out[k] ?? 0) + (pvp ? Math.min(eternal, WAR.pvpCommandCap, CATCHUP.pvpEternalCap) : eternal);
  }
  out.credits = (out.credits ?? 0) + (cmd.credits ?? 0);
  out.atk = Math.min(WAR.combatCap, out.atk ?? 0);
  out.hpPct = Math.min(WAR.combatCap, out.hpPct ?? 0);
  return out;
}

export const marketDiscount = (state) => Math.min(0.5, (warBonus(state).discount ?? 0) + skillValue(state, 'recruiting'));

export function formatBonus(bonus) {
  return Object.entries(bonus).map(([k, v]) => PLANET_BONUS[k]?.fmt(v) ?? k).join(', ');
}

// ---------- Stärke ----------

/** Kampfkraft einer Gruppe aus Schaden und (effektivem) Leben. */
export function powerOfStats(ts) {
  // Eigene Bonus-Mechaniken zählen mit: Barriere als Zusatzleben, Reaktivpanzer/Stim als Faktor,
  // Überladung als Zusatzschaden.
  // Eingraben (Grenzsiedler): im Mittel drei Viertel des vollen Schutzes
  const ehp = (((ts.hp + (ts.barrier ?? 0) * 2) / (1 - (ts.armor ?? 0)) + (ts.heal ?? 0) * 10) * (1 + (ts.stim ?? 0))) / (1 - (ts.dodge ?? 0)) / (1 - (ts.entrench ?? 0) * 0.75);
  // Gegenschlag (Aschenorden): grob ein gegnerischer Treffer alle 2,5 s.
  // Dividende (Freihändler): im Schnitt halb gefüllte Stapel. Nervengift (Syndikat): grob 20 s Gefecht.
  // Stellungsfeuer (Grenzsiedler): drei Viertel von ENTRENCH.fire.
  const atk = ((ts.atk ?? 0) + (ts.burst ?? 0) / 6) * (1 + (ts.reflect ?? 0) * 0.5) * (1 + ((ts.dodge ?? 0) * (ts.riposte ?? 0)) / 2.5)
    * (1 + (ts.dividend ?? 0) * 5) * (1 + (ts.venom ?? 0) * 20) * (1 + (ts.entrench ?? 0) * 0.6);
  return Math.sqrt(Math.max(0, atk) * Math.max(0, ehp));
}

export function groupPower(state, ids) {
  if (!ids.length) return 0;
  return powerOfStats(teamStats({ ...state, team: ids }, { ground: true }));
}

/**
 * Flottenmodus (Outlander statt Trupp, Kern-Umbau): Soldaten und Einsatzteam zählen im Krieg nicht mehr.
 * Am Boden kämpfen Kompanien (landing.js), im Raum die Flotte (Outlander + Begleiter, warCombat.fleetSide).
 */
export const fleetWar = (state) => !!state.flagship;
/** Einsatzteam für Operationen: im Flottenmodus leer (nur das alte Trupp-Spiel schickt Soldaten). */
const opTeam = (state) => (fleetWar(state) ? [] : [...state.team]);

// Flottenmodus: die Kompanien (landing.js) sind die Bezugsgröße für KI-Stärke und Beute
export const teamPower = (state) => (fleetWar(state) ? referencePower(state) : groupPower(state, state.team));
/** Kampfkraft der Flotte (Outlander + Begleiter), Bezug für Operationen im Raum (Tore, Blockaden). */
export const fleetPowerOf = (state) => sidePower(fleetSide(state));

/** Bezugsgröße: Kampfkraft des letzten Gebietsbosses von Kepler-7 (folgt jedem Balancing von SCALE). */
export function anchorPower() {
  const p = WORLD[0];
  const boss = zoneInfo(p.id, p.regions.at(-1).id, 20).boss;
  return Math.sqrt(boss.hp * boss.atk);
}

/** Stärke einer KI-Garnison pro Gebiet. */
export function aiGarrisonPower(tier, faction, fort = 0) {
  return anchorPower() * WAR.garrison.base * Math.pow(WAR.garrison.step, tier - 1) * (FACTIONS[faction]?.power ?? 1) * (1 + fort);
}

export const garrisonOf = (state, pid) => (fleetWar(state) ? [] : (getWar(state).garrisons[pid] ?? []).filter((id) => state.roster.some((c) => c.id === id)));

export function isGarrisoned(state, charId) {
  return Object.values(getWar(state).garrisons).some((ids) => ids.includes(charId));
}

/** Verteidigung eines deiner Planeten: Garnison + Befestigung, geschwächt durch Überdehnung. */
export function playerGarrisonPower(state, pid) {
  const over = overextension(state);
  const ext = Math.max(WAR.overextendFloor, 1 - WAR.overextendPenalty * over);
  return (groupPower(state, garrisonOf(state, pid)) + landGarrisonPower(state, pid)) * (1 + skillValue(state, 'fortify')) * ext;
}

/** Gestalt der KI-Wachen: wie der Endboss von Kepler-7 (Leben/Angriff-Verhältnis). */
export function anchorBoss() {
  const p = WORLD[0];
  return zoneInfo(p.id, p.regions.at(-1).id, 20).boss;
}

const membersOf = (state, ids) => ids.map((id) => state.roster.find((c) => c.id === id)).filter(Boolean);
const edgeVs = (members, faction) => (members.length && FACTION_PROFILES[faction] ? matchupFactor(members, FACTION_PROFILES[faction]) : 1);

/** Befestigung (Kommando) und Überdehnung als Faktor auf deine Garnisonen. */
export function garrisonMult(state) {
  const ext = Math.max(WAR.overextendFloor, 1 - WAR.overextendPenalty * overextension(state));
  return (1 + skillValue(state, 'fortify')) * ext;
}

/**
 * Gefecht deines Einsatzteams gegen ein Gebiet/HQ einer KI-Fraktion (warCombat.clash):
 * Teamwerte, Konter gegen das Fraktionsmuster, Bonus-Mechaniken und Gefechtsvorteil.
 */
export function attackClash(state, pid, idx, teamIds = state.team, support = 1) {
  const sp = getWar(state).sector[pid];
  const owner = ownerAt(sp, idx);
  const faction = isFaction(owner) ? owner : sp.lastAi ?? planetDef(pid).owner;
  const att = squadSide(state, teamIds);
  const def = aiSide(aiGarrisonPower(planetDef(pid).tier, faction, sp.fort), faction, anchorBoss());
  // Planetentyp und Orbitalhoheit (eigener Mond) wirken auf die Abwehr
  // Raumschlacht: geräumter Orbit schwächt die Abwehr, Feuerunterstützung des siegreichen Kreuzers stärkt die Landung
  const terrain = (attackDefMult(getWar(state), pid) * orbitDefMult(state, pid)) / support;
  return clash(att, def, { defMult: (idx === HQ ? WAR.hqMult : 1) * terrain, edge: edgeVs(membersOf(state, teamIds), faction) });
}
export const attackChance = (state, pid, idx, teamIds, support) => attackClash(state, pid, idx, teamIds, support).chance;

/** Gefecht gegen Blockade (freikämpfen) oder Torwache (besetzen). */
export function jumpChance(state, jid, seize = false, teamIds = state.team) {
  const j = JUMPS[jid];
  const ctl = gateOwner(state, jid);
  const faction = seize && isFaction(ctl) ? ctl : j.faction;
  const power = seize ? seizePower(state, jid) : blockadePower(jid);
  // Flottenmodus: Tore und Blockaden liegen im Raum, dort kämpft die Flotte (kein Matchup, keine Soldaten)
  if (fleetWar(state)) return clash(fleetSide(state), aiSide(power, faction, anchorBoss())).chance;
  return clash(squadSide(state, teamIds), aiSide(power, faction, anchorBoss()), { edge: edgeVs(membersOf(state, teamIds), faction) }).chance;
}

/** Gefecht einer KI-Fraktion (Kampfkraft atk) gegen deine Garnison auf pid. */
export function defendClash(state, pid, atk, faction, { hq = false, buff = 1 } = {}) {
  const ids = garrisonOf(state, pid);
  // Kompanien-Garnison (landing.js): unsichtbar, nur als Kampfkraft
  const co = landGarrisonPower(state, pid);
  const def = co > 0 ? aiSide(groupPower(state, ids) + co, null, anchorBoss()) : squadSide(state, ids);
  const edge = edgeVs(membersOf(state, ids), faction);
  const terrain = holdDefMult(getWar(state), pid) * stationDefMult(state, pid); // Station im System: Versorgung aus dem Orbit
  return clash(aiSide(atk, faction, anchorBoss()), def, { defMult: garrisonMult(state) * (hq ? WAR.hqMult : 1) * buff * edge * terrain });
}

/** Gefechtsvorteil deines Einsatzteams gegen die typische Aufstellung einer KI-Fraktion (matchup.js). */
export function teamEdgeVs(state, faction) {
  const profile = FACTION_PROFILES[faction];
  const members = teamMembers(state);
  return profile && members.length ? matchupFactor(members, profile) : 1;
}

/**
 * Verteidigung eines Gebiets, egal wem es gehört. Gegen KI-Fraktionen ist der Gefechtsvorteil deines
 * aktuellen Einsatzteams schon eingerechnet (Fraktionsring, Klassen-Konter), damit Anzeige und Ausgang passen.
 */
export function defensePower(state, pid, idx) {
  const war = getWar(state);
  const owner = ownerAt(war.sector[pid], idx);
  const mult = idx === HQ ? WAR.hqMult : 1;
  if (owner === PLAYER) return playerGarrisonPower(state, pid) * mult * holdDefMult(war, pid) * stationDefMult(state, pid);
  return (aiGarrisonPower(planetDef(pid).tier, owner, war.sector[pid].fort) * mult * attackDefMult(war, pid) * orbitDefMult(state, pid)) / teamEdgeVs(state, owner);
}

/** Flugzeit in ein System, in dem du noch nicht Fuß gefasst hast (Systemsprung). */
export function opTravel(state, pid) {
  const sys = systemOf(pid);
  const there = SECTOR.planets.some((p) => p.system === sys && hasPresence(state, p.id)) || (sys === HOME_SYSTEM && warUnlocked(state)) || stationSystem(state) === sys;
  return there ? 0 : WAR.travel.systemHop * (1 - skillValue(state, 'recon'));
}

export function opDuration(state, pid) {
  const base = WAR.opBaseTime * planetDef(pid).tier * (1 - skillValue(state, 'recon')) * typeFx(pid).time; // Planetentyp: Gasriese länger, Mond kürzer
  return (routeTo(state, pid).toll ? base * WAR.toll.delay : base) + opTravel(state, pid);
}

/** Alarm: Verteidiger bereit machen (einmal pro Angriff, kostenlos). Zeigt die verbleibende Anflugzeit als Chance. */
export function callAlarm(state, incId) {
  const war = getWar(state);
  const inc = (war.incoming ?? []).find((i) => i.id === incId);
  if (!inc || inc.alarm) return state;
  const list = war.incoming.map((i) => (i.id === incId ? { ...i, alarm: true } : i));
  const next = { ...war, incoming: list };
  addWarLog(next, `📯 Alarm für ${incomingLabel(inc)}: Garnison +${Math.round((WAR.travel.alarmBuff - 1) * 100)} %.`);
  return { ...state, war: next };
}

/**
 * Spielerkampf soll sich lohnen, ist aber nie Pflicht (docs/progress-curve.md): Ein Gebiet von einem Spieler
 * erobern bringt mehr Beute als von der KI, Zurückerobern (Vergeltungsrecht) mindestens so viel wie ein KI-Gebiet,
 * und eine Abwehr gegen einen Spieler bringt ein Kopfgeld. kind: 'capture' | 'retake' | 'defend'.
 * Echte Spielerkämpfe (serverseitig) rufen das auf; PvE allein erreicht die Zielkurve trotzdem.
 */
export function pvpLoot(pid, state, kind = 'capture') {
  const mult = { capture: WAR.pvp.captureLoot, retake: WAR.pvp.retakeLoot, defend: WAR.pvp.defendBounty }[kind] ?? 0;
  return Math.round(captureLoot(pid, state) * mult);
}

/**
 * Beute bei Eroberung: loot.kills Kills der vordersten Zone (x step je Planetenstufe), wächst also mit dem Fortschritt.
 * Die feste Boss-Belohnung von Planet 1 passte nur für Frühspieler. Die Maut ist ein Anteil der Beute.
 */
export function captureLoot(pid, state) {
  const p = WORLD[0];
  const tierMult = Math.pow(WAR.loot.step, planetDef(pid).tier - 1) * typeFx(pid).loot; // Planetentyp: Gasernte, Trümmer
  const bossReward = zoneInfo(p.id, p.regions.at(-1).id, 20).bossReward;
  if (!state) return Math.round(bossReward * WAR.loot.base * tierMult); // ohne Spielstand: alte feste Beute (nur Fallback)
  return Math.round(frontierReward(state) * WAR.loot.kills * tierMult);
}

/**
 * Schutz bei großem Kraftunterschied: Ist der Angreifer mehr als gap.ratio-mal stärker,
 * verteidigt sich ein Spieler mit Underdog-Bonus (wächst mit dem Abstand, höchstens +maxBuff).
 */
export function underdogFactor(atk, def) {
  if (def <= 0 || atk <= def * WAR.gap.ratio) return 1;
  return Math.min(1 + WAR.gap.maxBuff, Math.sqrt(atk / (def * WAR.gap.ratio)));
}

/** Beute-Faktor für den Angreifer: weniger, je schwächer das Ziel im Vergleich ist. */
export function lootFactor(atk, def) {
  if (def <= 0) return WAR.gap.minLoot;
  if (atk <= def * WAR.gap.ratio) return 1;
  return Math.max(WAR.gap.minLoot, (def * WAR.gap.ratio) / atk);
}

/**
 * PvP-Regel (für später): Ein Spieler darf nur Ziele angreifen, die nicht viel schwächer sind.
 * Ausnahme Vergeltungsrecht (revenge = true): Das Gebiet wurde dir von diesem Spieler abgenommen. Der
 * Underdog-Bonus des Verteidigers (underdogFactor) gilt weiterhin.
 */
export function canTargetPlayer(attackerPower, defenderPower, revenge = false) {
  return revenge || defenderPower >= attackerPower * WAR.minTargetRatio;
}

// ---------- Vergeltungsrecht ----------
// war.revenge[`${pid}:${idx}`] = { against: Spieler-ID des Besetzers, until: Kriegszeit in s }.
// Gilt nur für genau dieses Gebiet und diesen Besetzer, keine Ausweitung auf andere Gebiete des Angreifers.

const revengeKey = (pid, idx) => `${pid}:${idx}`;

/** Der bisherige Besitzer erhält 24 h Vergeltungsrecht auf das verlorene Gebiet (idx HQ = Hauptquartier). */
export function grantRevenge(state, pid, idx, takerId) {
  const war = getWar(state);
  const revenge = { ...(war.revenge ?? {}), [revengeKey(pid, idx)]: { against: takerId, until: (war.time ?? 0) + WAR.revengeTime } };
  return { ...state, war: { ...war, revenge } };
}

/** Verbleibende Sekunden Vergeltungsrecht auf dieses Gebiet gegen diesen Besetzer (0 = keins). */
export function revengeLeft(state, pid, idx, takerId) {
  const war = getWar(state);
  const r = war.revenge?.[revengeKey(pid, idx)];
  if (!r || (takerId !== undefined && r.against !== takerId)) return 0;
  return Math.max(0, r.until - (war.time ?? 0));
}

export const hasRevenge = (state, pid, idx, takerId) => revengeLeft(state, pid, idx, takerId) > 0;

/** Darf der Spieler dieses von einem Spieler gehaltene Gebiet angreifen? (Stärkeregel + Vergeltung) */
export function canTargetTerritory(state, pid, idx, takerId, attackerPower, defenderPower) {
  // Im Finale der Saison ruhen alle Spielerkämpfe (siehe season.js)
  return pvpOpen(state) && canTargetPlayer(attackerPower, defenderPower, hasRevenge(state, pid, idx, takerId));
}

/** Kurzanzeige fürs Handy: "⚔️ 23 h" bzw. "⚔️ 45 min". */
export function formatRevenge(sec) {
  if (sec <= 0) return '';
  return sec >= 3600 ? `⚔️ ${Math.ceil(sec / 3600)} h` : `⚔️ ${Math.ceil(sec / 60)} min`;
}

/** Siegchance: gleich stark 50 %, steigt weich mit dem Kräfteverhältnis (WAR.winSteep). */
export function winChance(atk, def) {
  if (def <= 0) return 1;
  if (atk <= 0) return 0;
  const r = Math.pow(atk / def, WAR.winSteep);
  return r / (r + 1);
}

// ---------- Aktionen ----------

/** Ohne Raumschiff (fleet.js) kein Flug zu anderen Planeten, also auch kein Krieg. */
export function joinWar(state) {
  if (!warUnlocked(state) || state.war?.joined || !hasShip(state)) return state;
  const war = { ...getWar(state), joined: true };
  addWarLog(war, `🛰️ Du trittst dem Krieg im ${SECTOR.name} bei.`);
  return { ...state, war, command: getCommand(state) };
}

export function canAttack(state, pid, idx) {
  const war = getWar(state);
  if (!war.joined || war.op || state.fleet?.flag?.op) return false;
  const sp = war.sector[pid];
  if (!sp) return false;
  const owner = ownerAt(sp, idx);
  if (owner === PLAYER || owner === undefined) return false;
  if (sp.cooldown > 0) return false;
  if (idx === HQ && !holdsMajority(sp, PLAYER)) return false;
  if (!canExpandTo(state, pid)) return false;
  const route = routeTo(state, pid);
  if (!route.ok) return false;
  return !route.toll || state.credits >= tollCost(pid, state);
}

/** Flottenmodus ohne Bodentrupp: Planeten nimmt nur der Landungsträger ein (landing.js). */
export const noGroundTeam = (state) => fleetWar(state);

/** Startet eine Operation mit der Stärke des aktuellen Einsatzteams. */
export function startOperation(state, pid, idx) {
  if (!canAttack(state, pid, idx) || noGroundTeam(state)) return state;
  const war = getWar(state);
  const total = opDuration(state, pid);
  const p = planetDef(pid);
  const { toll } = routeTo(state, pid);
  const fee = toll ? tollCost(pid, state) : 0;
  const next = { ...war, op: { planet: pid, idx, left: total, total, travel: opTravel(state, pid), power: teamPower(state), team: opTeam(state), toll } };
  const label = idx === HQ ? 'das Hauptquartier' : p.regions[idx];
  addWarLog(next, `🚀 Operation gegen ${label} (${p.name}) gestartet.`);
  if (toll) addWarLog(next, `💸 Maut am ${JUMPS[toll].name}: ${fee} Credits an ${FACTIONS[gateOwner(state, toll)]?.name ?? 'den Torherrn'}, längere Anreise.`);
  return { ...state, credits: state.credits - fee, war: next };
}

export function cancelOperation(state) {
  const war = getWar(state);
  if (!war.op) return state;
  return { ...state, war: { ...war, op: null } };
}

function setOwner(war, pid, idx, owner) {
  const sp = { ...war.sector[pid], owners: [...war.sector[pid].owners], hq: hqOwner(war.sector[pid]) };
  if (idx === HQ) sp.hq = owner;
  else sp.owners[idx] = owner;
  // Wer das HQ hält, besitzt den Planeten
  if (sp.hq === PLAYER && !sp.claimed) {
    war.seq = (war.seq ?? 0) + 1;
    sp.claimed = true;
    sp.claimSeq = war.seq;
    sp.held = 0;
  }
  if (sp.hq !== PLAYER && sp.claimed) {
    sp.claimed = false;
    sp.held = 0;
  }
  war.sector = { ...war.sector, [pid]: sp };
}

/** Garnison setzen: Mitglieder aus dem Kader, die nicht im Einsatzteam sind. */
export function setGarrison(state, pid, ids) {
  const war = getWar(state);
  const campaign = campaignCleared(state, pid); // Kampagnenplanet (Kepler-7, Hyperion): erobert = besetzbar
  if (!campaign && (!war.sector[pid] || (playerRegions(war, pid) === 0 && hqOwner(war.sector[pid]) !== PLAYER))) return state;
  if (fleetWar(state)) return state; // Flottenmodus: Garnisonen stellen Kompanien (landing.js)
  const clean = ids
    .filter((id) => state.roster.some((c) => c.id === id) && !state.team.includes(id))
    .filter((id) => !Object.entries(war.garrisons).some(([p, list]) => p !== pid && list.includes(id)))
    .slice(0, WAR.garrisonSize);
  const next = { ...state, war: { ...war, garrisons: { ...war.garrisons, [pid]: clean } } };
  return campaign ? syncOccupation(next, pid) : next;
}

export function toggleGarrison(state, pid, charId) {
  if (isAway(state, charId)) return state;
  const cur = garrisonOf(state, pid);
  return setGarrison(state, pid, cur.includes(charId) ? cur.filter((x) => x !== charId) : [...cur, charId]);
}

/** Punkte fürs Aufgeben: Stufe x Anteil, mehr je länger gehalten. */
export function abandonPoints(state, pid) {
  const war = getWar(state);
  const sp = war.sector[pid];
  if (!sp?.claimed || sp.held < WAR.minHoldHours * H) return 0;
  const hold = Math.min(WAR.holdBonusMax, sp.held / (WAR.holdBonusHours * H));
  const now = war.time ?? 0;
  const recent = (getCommand(state).abandonLog?.[pid] ?? []).filter((t) => now - t < WAR.repeatWindow).length;
  return Math.round(WAR.abandonPointsPerTier * planetDef(pid).tier * share(war, pid) * (1 + hold) * Math.pow(WAR.repeatFactor, recent));
}

/** Prestige 1: Planet aufgeben. Eine KI-Fraktion übernimmt ihn befestigt. */
export function abandonPlanet(state, pid, rng = Math.random) {
  const war = { ...getWar(state) };
  const sp = war.sector[pid];
  if (!sp?.claimed) return state;
  const pts = abandonPoints(state, pid);
  const p = planetDef(pid);
  const factions = Object.keys(FACTIONS).filter((f) => f !== 'purge');
  const taker = sp.lastAi && FACTIONS[sp.lastAi] ? sp.lastAi : factions[Math.floor(rng() * factions.length)];
  war.sector = {
    ...war.sector,
    [pid]: { ...sp, owners: sp.owners.map(() => taker), hq: taker, claimed: false, held: 0, shield: 0, cooldown: WAR.retakeCooldown, fort: Math.min(WAR.fortifyMax, sp.fort + WAR.fortifyOnAbandon) },
  };
  const { [pid]: _, ...garrisons } = war.garrisons;
  war.garrisons = garrisons;
  if (war.op?.planet === pid) war.op = null;
  addWarLog(war, `🏳️ ${p.name} aufgegeben: +${pts} Skillpunkte. ${FACTIONS[taker].name} übernehmen.`);
  const cmd = getCommand(state);
  const now = war.time ?? 0;
  const log = (cmd.abandonLog?.[pid] ?? []).filter((t) => now - t < WAR.repeatWindow);
  const next = {
    ...state,
    war,
    command: { ...cmd, points: cmd.points + pts, earned: cmd.earned + pts, abandoned: (cmd.abandoned ?? 0) + 1, abandonLog: { ...(cmd.abandonLog ?? {}), [pid]: [...log, now] } },
  };
  // Der Herrschaftsbonus fällt weg: Team-HP nicht über dem neuen Maximum lassen
  if (next.battle) next.battle = { ...next.battle, teamHp: Math.min(next.battle.teamHp, teamStats(next).hp) };
  return next;
}

export function retirePoints(c) {
  if (c.level < WAR.retireMinLevel) return 0;
  return Math.max(1, Math.round(Math.floor(c.level / WAR.retireLevelStep) * (WAR.retireRarity[c.rarity] ?? 1)));
}

export function canRetire(state, charId) {
  const c = state.roster.find((x) => x.id === charId);
  return !!c && state.roster.length > 1 && !state.team.includes(charId) && !isGarrisoned(state, charId) && !isAway(state, charId) && retirePoints(c) > 0;
}

/** Prestige 2: Veteran in den Ruhestand. Wird Ausbilder für seine Klasse. */
export function retireVeteran(state, charId) {
  if (!canRetire(state, charId)) return state;
  const c = state.roster.find((x) => x.id === charId);
  const pts = retirePoints(c);
  const cmd = getCommand(state);
  const war = { ...getWar(state) };
  addWarLog(war, `🎖️ ${c.name} geht in den Ruhestand: +${pts} Skillpunkte, Ausbilder (${RARITIES[c.rarity]?.name ?? c.rarity}).`);
  return {
    ...state,
    roster: state.roster.filter((x) => x.id !== charId),
    war,
    command: {
      ...cmd,
      points: cmd.points + pts,
      earned: cmd.earned + pts,
      mentors: { ...cmd.mentors, [c.classId]: (cmd.mentors[c.classId] ?? 0) + 1 },
      retired: [{ name: c.name, classId: c.classId, level: c.level, rarity: c.rarity }, ...(cmd.retired ?? [])].slice(0, 30),
    },
  };
}

// ---------- Zeit ----------

const rollIn = ([lo, hi], rng) => lo + (hi - lo) * rng();

/** KI wählt ein Ziel: bevorzugt ungeschützte, schwach besetzte Gebiete. */
function pickAiTarget(state, war, rng) {
  const targets = [];
  for (const p of SECTOR.planets) {
    const sp = war.sector[p.id];
    if (sp.shield > 0) continue;
    if (systemSealed({ ...state, war }, p.system)) continue;
    sp.owners.forEach((o, idx) => { if (o === PLAYER) targets.push({ pid: p.id, idx }); });
    // Das HQ greift die KI erst an, wenn sie die Mehrheit der Gebiete hat (gleiche Regel wie für dich)
    if (hqOwner(sp) === PLAYER && sp.owners.filter((o) => o !== PLAYER).length * 2 > sp.owners.length) targets.push({ pid: p.id, idx: HQ });
  }
  // Deine Tore: Die KI kann sie besetzen, wenn ihr ein Endplanet gehört (nie am Heimatplaneten)
  for (const [jid, j] of Object.entries(JUMPS)) {
    if (gateOwner({ ...state, war }, jid) !== PLAYER) continue;
    if (j.from === HOME_PLANET || j.to === HOME_PLANET) continue;
    const ai = [j.from, j.to].map((pid) => war.sector[pid]).find((sp) => sp && isFaction(hqOwner(sp)) && sp.shield <= 0);
    if (ai) targets.push({ jump: jid, faction: hqOwner(ai) });
  }
  // Das letzte Gebiet bleibt dir immer (nie ganz aus dem Krieg gedrängt)
  const total = SECTOR.planets.reduce((n, p) => n + playerRegions(war, p.id) + (hqOwner(war.sector[p.id]) === PLAYER ? 1 : 0), 0);
  if (total <= 1) return null;
  const open = targets.filter((t) => !(war.incoming ?? []).some((i) => (t.jump ? i.jump === t.jump : i.pid === t.pid && i.idx === t.idx)));
  if (!open.length) return null;
  return open[Math.floor(rng() * open.length) % open.length];
}

/** Beschreibung des Anflugziels. */
export function incomingLabel(inc) {
  if (inc.jump) return `das Tor am ${JUMPS[inc.jump].name}`;
  const p = planetDef(inc.pid);
  return `${inc.idx === HQ ? 'das Hauptquartier' : p.regions[inc.idx]} (${p.name})`;
}

/** Ziel noch dein Eigentum? Sonst verpufft der Angriff. */
function incomingValid(state, war, inc) {
  const s2 = { ...state, war };
  if (inc.jump) return gateOwner(s2, inc.jump) === PLAYER;
  const sp = war.sector[inc.pid];
  if (!sp || ownerAt(sp, inc.idx) !== PLAYER) return false;
  const total = SECTOR.planets.reduce((n, p) => n + playerRegions(war, p.id) + (hqOwner(war.sector[p.id]) === PLAYER ? 1 : 0), 0);
  return total > 1;
}

const garrisonNames = (state, pid) => [...membersOf(state, pid ? garrisonOf(state, pid) : []).map((c) => c.name), ...(pid ? landGarrison(state, pid).map(companyName) : [])].slice(0, 5);

/** Ein angekommener KI-Angriff wird ausgetragen (Alarm gibt den Verteidigern einen Bonus). */
function resolveIncoming(state, war, t, rng, events) {
  if (!incomingValid(state, war, t)) {
    addWarLog(war, `💨 Die Flotte vor ${incomingLabel(t)} dreht ab (Ziel nicht mehr in deiner Hand).`);
    record(war, { kind: 'turned-away', pid: t.pid, idx: t.idx, jump: t.jump, faction: t.faction });
    return;
  }
  const alarm = t.alarm ? WAR.travel.alarmBuff : 1;
  const icpt = t.intercepted ? (t.defended ? SHIPS.postIntercept : SHIPS.intercept) : 1; // von deinen Kreuzern abgefangen: kommt geschwächt an
  if (t.jump) {
    const j = JUMPS[t.jump];
    const s2 = { ...state, war };
    const raw = Math.min(blockadePower(t.jump), teamPower(s2) * WAR.aiRelative);
    const atk = raw * rollIn(WAR.aiPowerRoll, rng) * icpt;
    // Verteidigt wird das Tor von deiner stärksten Garnison an seinen Enden
    const ends = [j.from, j.to].filter((pid) => hasPresence(s2, pid) && pid !== HOME_PLANET);
    const best = ends.sort((a, b) => playerGarrisonPower(s2, b) - playerGarrisonPower(s2, a))[0];
    const base = best ? playerGarrisonPower(s2, best) : 0;
    const ch = best ? defendClash(s2, best, atk, t.faction, { buff: underdogFactor(atk, base) * alarm }).chance : 1;
    if (rng() < ch) {
      war.jumps = { ...war.jumps, [t.jump]: { kind: gateKind(s2, t.jump), owner: t.faction } };
      events.gateLost = t.jump;
      record(war, { kind: 'gate-lost', jump: t.jump, faction: t.faction, replay: { type: 'ground', atk, def: base, chance: ch, attackerWon: true, seed: t.id * 7919 + 13, names: garrisonNames(s2, best), faction: t.faction } });
      addWarLog(war, `⚠️ ${FACTIONS[t.faction].name} besetzen das Tor am ${j.name}! Durchreise kostet jetzt Maut.`);
    } else {
      events.defended = { jump: t.jump };
      record(war, { kind: 'gate-held', jump: t.jump, faction: t.faction, replay: { type: 'ground', atk, def: base, chance: ch, attackerWon: false, seed: t.id * 7919 + 13, names: garrisonNames(s2, best), faction: t.faction } });
      addWarLog(war, `🛡️ Angriff von ${FACTIONS[t.faction].name} auf das Tor am ${j.name} abgewehrt.`);
    }
    return;
  }
  const p = planetDef(t.pid);
  const sp = war.sector[t.pid];
  const faction = FACTIONS[sp.lastAi] ? sp.lastAi : p.owner;
  const s2 = { ...state, war };
  const over = overextension(s2);
  // KI richtet sich nach deiner Stärke: Wer schwächer ist, wird auch schwächer angegriffen
  const raw = Math.min(aiGarrisonPower(p.tier, faction, sp.fort), teamPower(s2) * WAR.aiRelative);
  const atk = raw * (1 + WAR.aiOverextendAggro * over) * rollIn(WAR.aiPowerRoll, rng) * icpt;
  // Gefecht gegen die Garnison: Konter, Boni und Gefechtsvorteil (Fraktionsring, Klassen-Konter) zählen
  const garrison = membersOf(s2, garrisonOf(s2, t.pid));
  const base = playerGarrisonPower(s2, t.pid) * (t.idx === HQ ? WAR.hqMult : 1) * edgeVs(garrison, faction);
  const buff = underdogFactor(atk, base) * alarm;
  const ch = defendClash(s2, t.pid, atk, faction, { hq: t.idx === HQ, buff }).chance;
  const where = t.idx === HQ ? 'das Hauptquartier' : p.regions[t.idx];
  if (buff > 1) addWarLog(war, `🛡️ Underdog-Bonus: Garnison auf ${p.name} kämpft mit +${Math.round((buff - 1) * 100)} %.`);
  const replay = { type: 'ground', atk, def: base, chance: ch, seed: t.id * 7919 + 13, names: garrisonNames(s2, t.pid), faction };
  if (rng() < ch) {
    const wasClaimed = !!war.sector[t.pid].claimed;
    setOwner(war, t.pid, t.idx, faction);
    war.sector[t.pid] = { ...war.sector[t.pid], lastAi: faction };
    if (!war.sector[t.pid].owners.includes(PLAYER) && hqOwner(war.sector[t.pid]) !== PLAYER) {
      const { [t.pid]: _, ...g } = war.garrisons;
      war.garrisons = g;
    }
    events.lost = { planet: t.pid, idx: t.idx };
    record(war, { kind: 'ground-lost', pid: t.pid, idx: t.idx, faction, lostClaim: wasClaimed && !war.sector[t.pid].claimed, replay: { ...replay, attackerWon: true } });
    addWarLog(war, `⚠️ ${FACTIONS[faction].name} erobern ${where} (${p.name})!`);
  } else {
    events.defended = { planet: t.pid, idx: t.idx };
    record(war, { kind: 'ground-held', pid: t.pid, idx: t.idx, faction, replay: { ...replay, attackerWon: false } });
    addWarLog(war, `🛡️ Angriff von ${FACTIONS[faction].name} auf ${where} (${p.name}) abgewehrt.`);
  }
}

/** Eine angekommene Operation gegen ein Gebiet/HQ austragen (Flaggschiff oder Kreuzer). Gibt die Beute zurück. */
function resolvePlanetOp(state, war, op, rng, events, by = null, post = null) {
  const p = planetDef(op.planet);
  const s2 = { ...state, war };
  const def = defensePower(s2, op.planet, op.idx);
  const team = (op.team ?? state.team).filter((id) => state.roster.some((c) => c.id === id));
  // Landungsträger: Ergebnis allein aus den Kompanie-Effekten (landing.js), Verluste und Garnison danach auf den Spielstand
  const crew = op.landing ? companiesOf(state, op.landing) : null;
  const ch = crew ? landingChance(s2, crew, op.planet, op.idx, op.support ?? 1) : attackChance(s2, op.planet, op.idx, team, op.support ?? 1);
  const label = (op.idx === HQ ? `Hauptquartier` : p.regions[op.idx]) + (by ? ` [${by}]` : '');
  let loot = 0;
  if (ownerAt(war.sector[op.planet], op.idx) === PLAYER) {
    // schon deins (z. B. doppelt gestartet)
  } else if (op.idx === HQ && !holdsMajority(war.sector[op.planet], PLAYER)) {
    events.failed = { planet: op.planet, idx: op.idx };
    addWarLog(war, `❌ Angriff auf das HQ von ${p.name} abgebrochen: Du hältst nicht mehr die Mehrheit der Gebiete.`);
  } else if (rng() < ch) {
    const prev = ownerAt(war.sector[op.planet], op.idx);
    setOwner(war, op.planet, op.idx, PLAYER);
    war.sector[op.planet] = { ...war.sector[op.planet], shield: WAR.captureShield, lastAi: isFaction(prev) ? prev : war.sector[op.planet].lastAi };
    loot = Math.round(captureLoot(op.planet, s2) * lootFactor(op.power, def));
    events.captured = { planet: op.planet, idx: op.idx };
    if (crew) post?.push((st) => leaveGarrison(applyCasualties(st, casualties(st, op.landing, true, rng)), op.carrier, op.planet));
    addWarLog(war, `✅ ${label} (${p.name}) erobert! +${loot} Credits`);
    record(war, { kind: 'captured', pid: op.planet, idx: op.idx, faction: isFaction(prev) ? prev : undefined });
    if (op.idx === HQ) {
      addWarLog(war, `👑 ${p.name} gehört dir: ${formatBonus(p.bonus)}`);
      events.claimed = op.planet;
    }
  } else {
    events.failed = { planet: op.planet, idx: op.idx };
    if (crew) post?.push((st) => applyCasualties(st, casualties(st, op.landing, false, rng)));
    addWarLog(war, `❌ Angriff auf ${label} (${p.name}) abgewehrt (Siegchance war ${Math.round(ch * 100)} %).`);
    record(war, { kind: 'op-failed', pid: op.planet, idx: op.idx });
  }
  return loot;
}

/** Lässt dt Sekunden Krieg vergehen: Operation, Haltezeiten, Schilde, KI-Angriffe. */
export function advanceWar(state, dt, rng = Math.random) {
  if (!state.war?.joined) return { state, events: {} };
  const events = {};
  const w0 = normalizeSector(state.war);
  let war = { ...w0, sector: { ...w0.sector }, time: (state.war.time ?? 0) + dt };
  if (war.revenge) {
    const alive = Object.entries(war.revenge).filter(([, r]) => r.until > war.time);
    if (alive.length !== Object.keys(war.revenge).length) war.revenge = Object.fromEntries(alive);
  }
  let credits = state.credits;
  let fleet = state.fleet;

  for (const p of SECTOR.planets) {
    const sp = war.sector[p.id];
    if (sp.shield > 0 || sp.cooldown > 0 || sp.claimed) {
      war.sector[p.id] = {
        ...sp,
        shield: Math.max(0, sp.shield - dt),
        cooldown: Math.max(0, sp.cooldown - dt),
        held: sp.claimed ? sp.held + dt : sp.held,
      };
    }
  }

  // Laufende Operation
  if (war.op) {
    const op = { ...war.op, left: war.op.left - dt };
    if (op.left > 0) {
      war.op = op;
    } else if (op.jump) {
      war.op = null;
      const j = JUMPS[op.jump];
      const s2 = { ...state, war };
      const team = (op.team ?? state.team).filter((id) => state.roster.some((c) => c.id === id));
      const ch = jumpChance(s2, op.jump, !!op.seize, team);
      if (op.seize && gateOwner(s2, op.jump) === PLAYER) {
        // schon deins
      } else if (op.seize && rng() < ch) {
        war.jumps = { ...(war.jumps ?? {}), [op.jump]: { kind: gateKind(s2, op.jump) ?? 'gate', owner: PLAYER } };
        events.seized = op.jump;
        addWarLog(war, `⛩️ Tor am ${j.name} besetzt! Du reist wieder frei.`);
      } else if (op.seize) {
        events.failed = { jump: op.jump };
        addWarLog(war, `❌ Torwache am ${j.name} hält (Siegchance war ${Math.round(ch * 100)} %).`);
      } else if (rng() < ch) {
        war.jumps = { ...(war.jumps ?? {}), [op.jump]: { kind: 'breached', owner: PLAYER } };
        events.breached = op.jump;
        addWarLog(war, `💥 Blockade am ${j.name} durchbrochen! Der Weg ist frei.`);
      } else {
        events.failed = { jump: op.jump };
        addWarLog(war, `❌ Blockade am ${j.name} hält (Siegchance war ${Math.round(ch * 100)} %).`);
      }
    } else {
      war.op = null;
      credits += resolvePlanetOp(state, war, op, rng, events);
    }
  }

  // Kreuzer-Operationen (Raumstation, fleet.js): gleiche Auflösung wie beim Flaggschiff.
  // Dazu koordinierte Angriffe auf Rivalen-Stationen (siege.js) und der Rückzug nach verlorenen Schlachten.
  let siege = state.siege;
  const post = [];
  if (state.fleet?.cruisers?.some((k) => k.op) || state.fleet?.flag?.op) {
    const groups = new Set();
    // Flaggschiff-Einsatz (nur Raum: Stationsangriff/Rückzug) läuft wie bei den Kreuzern
    let flag = state.fleet.flag;
    if (flag?.op) {
      const op = { ...flag.op, left: flag.op.left - dt };
      if (op.left > 0) flag = { ...flag, op };
      else if (op.kind === 'retreat') {
        addWarLog(war, `🛰️ Das Flaggschiff ist zurück im Dock${op.lost ? ` (${op.lost} Schiffe in Reparatur)` : ''}.`);
        flag = { ...flag, op: null };
      } else if (op.kind === 'siege') {
        groups.add(op.group);
        flag = { ...flag, op };
      }
    }
    let cruisers = state.fleet.cruisers.map((k, i) => {
      if (!k.op) return k;
      const op = { ...k.op, left: k.op.left - dt };
      if (op.left > 0) return { ...k, op };
      if (op.kind === 'retreat') {
        addWarLog(war, `🛰️ ${cruiserName(i)} ist zurück im Dock${op.lost ? ` (${op.lost} Schiffe in Reparatur)` : ''}.`);
        return { ...k, op: null };
      }
      if (op.kind === 'siege') {
        groups.add(op.group);
        return { ...k, op };
      }
      credits += resolvePlanetOp(state, war, op, rng, events, cruiserName(i), post);
      if (ownerAt(war.sector[op.planet], op.idx) === PLAYER) return { ...k, op: null };
      // Landung gescheitert: Rückflug zur Station, nach verlorener Raumschlacht zusätzlich mit Verlusten
      const back = retreatCruiser(k, war.time, { pid: op.planet, extra: op.travel ?? 0, losses: !!op.contested, rng });
      addWarLog(war, op.contested
        ? `💥 ${cruiserName(i)}: Raumschlacht und Landung verloren. Rückzug zur Station mit ${back.op.lost} Verlusten (Rückflug ${Math.max(1, Math.round(back.op.total / 60))} Min.).`
        : `↩️ ${cruiserName(i)} fliegt zur Station zurück (${Math.max(1, Math.round(back.op.total / 60))} Min.).`);
      return back;
    });
    for (const group of groups) {
      const r = resolveSiege({ ...state, credits, siege, fleet: { ...state.fleet, flag } }, war, cruisers, group, rng);
      cruisers = r.fleet.cruisers;
      flag = r.fleet.flag ?? flag;
      war = r.war;
      credits += r.credits;
      siege = r.siege;
      events.siege = group;
    }
    fleet = { ...state.fleet, cruisers, ...(flag ? { flag } : {}) };
  }

  // Tagesfenster für Angriffe auf dich
  let win = { ...war.window, left: war.window.left - dt };
  if (win.left <= 0) win = { left: DAY, count: 0 };
  war.window = win;

  // KI-Angriffe: Die Flotte fliegt an (Reisezeit), du siehst sie kommen und kannst reagieren
  war.aiClock = (war.aiClock ?? WAR.aiInterval) - dt;
  while (war.aiClock <= 0) {
    const fireTime = war.time + war.aiClock; // Abflug (bei Offline-Zeit in der Vergangenheit)
    war.aiClock += WAR.aiInterval;
    if (war.window.count >= WAR.aiDailyCap) continue;
    const t = pickAiTarget(state, war, rng);
    if (!t) continue;
    war.window = { ...war.window, count: war.window.count + 1 };
    const travel = rollIn(WAR.travel.ai, rng) * (1 + skillValue(state, 'recon')) * (t.jump ? 0.7 : 1);
    war.seq2 = (war.seq2 ?? 0) + 1;
    let inc = { id: war.seq2, ...t, arrive: fireTime + travel, alarm: false };
    // Kreuzer im Stationssystem fangen die Angriffsflotte ab (Raumschlacht, flotilla.js)
    if (inc.arrive > war.time) {
      const sys = inc.jump ? [JUMPS[inc.jump].from, JUMPS[inc.jump].to].map(systemOf).find((x) => x === stationSystem(state)) : systemOf(inc.pid);
      const r = interceptIncoming({ ...state, war, fleet: fleet ?? state.fleet }, inc, sys);
      if (r.inc !== inc) {
        war = r.state.war;
        fleet = r.state.fleet;
        inc = r.inc;
        addWarLog(war, inc.intercepted ? (inc.defended ? `🛰️ Deine Verteidigungsflotte stellt die Angreifer im Orbit vor ${incomingLabel(inc)}: Sie kommen nur mit ${Math.round(SHIPS.postIntercept * 100)} % an.` : `🛰️ Deine Kreuzer fangen die Flotte vor ${incomingLabel(inc)} ab: Sie kommt nur mit ${Math.round(SHIPS.intercept * 100)} % an.`) : `💥 Abfangversuch vor ${incomingLabel(inc)} gescheitert, Schiffe in Reparatur.`);
        events.spaceBattle = war.spaceLog?.[0]?.id;
        const sb = war.spaceLog?.[0];
        if (sb) record(war, { kind: 'intercept', pid: inc.pid, jump: inc.jump, faction: inc.faction, replay: { type: 'space', a: sb.a, b: sb.b, seed: sb.seed, won: sb.won, aName: sb.aName, bName: sb.bName } });
      }
    }
    war.incoming = [...(war.incoming ?? []), inc];
    if (inc.arrive > war.time) {
      events.incoming = { id: inc.id, eta: inc.arrive - war.time };
      addWarLog(war, `🚨 Flotte im Anflug auf ${incomingLabel(inc)}, Ankunft in ${Math.max(1, Math.round((inc.arrive - war.time) / 60))} Min.`);
    }
  }

  // Angekommene Angriffe der Reihe nach austragen
  if (war.incoming?.length) {
    const due = war.incoming.filter((i) => i.arrive <= war.time).sort((a, b) => a.arrive - b.arrive);
    if (due.length) {
      war.incoming = war.incoming.filter((i) => i.arrive > war.time);
      for (const inc of due) resolveIncoming(state, war, inc, rng, events);
    }
  }

  let next0 = { ...state, war, credits, ...(fleet ? { fleet } : {}), ...(siege !== state.siege ? { siege } : {}) };
  for (const fn of post) next0 = fn(next0);
  if (events.lost) next0 = releaseLost(next0);
  // Angriffe auf die eigene Station (stationRaid.js)
  const next = advanceRaids(next0, dt, rng, events);
  return { state: state.fleet?.station?.moving ? advanceFleet(next, dt) : next, events };
}
