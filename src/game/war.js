// Galaxiekrieg und Kommando (Prestige). Reine Logik, gibt neue Zustände zurück.
//
// Aufbau, damit später echte Spieler andocken:
// - state.war.sector ist die gemeinsame Karte: pro Planet die Eigentümer der Gebiete.
//   Eigentümer sind IDs: PLAYER ('me', online die Firebase-UID), eine KI-Fraktion oder später andere UIDs.
//   Lokal simuliert advanceWar die KI. Online kommt der Sektor vom Server, und Angriffe
//   werden dort aufgelöst (resolveAttack bleibt dieselbe Rechnung).
// - state.command ist dauerhaft und persönlich: Skillpunkte, Kommando-Baum, Ausbilder.
import { teamStats, regionCleared, zoneInfo, teamMembers } from './engine.js';
import { matchupFactor, FACTION_PROFILES } from './matchup.js';
import { WORLD, RARITIES } from './data.js';
import { PLAYER, FACTIONS, SECTOR, WAR, COMMAND_TREE, PLANET_BONUS, LANES, JUMPS, SYSTEMS, HOME_SYSTEM } from './warData.js';

export const PLAYER_ID = PLAYER;
const H = 3600;
export const DAY = 24 * H;

// ---------- Zustand ----------

export function newWar() {
  const sector = {};
  for (const p of SECTOR.planets) {
    sector[p.id] = { owners: p.regions.map(() => p.owner), fort: 0, claimed: false, claimSeq: 0, held: 0, shield: 0, cooldown: 0, lastAi: p.owner };
  }
  return { sector, jumps: {}, op: null, garrisons: {}, aiClock: WAR.aiInterval, window: { left: DAY, count: 0 }, seq: 0, log: [] };
}

export function newCommand() {
  return { points: 0, earned: 0, skills: {}, mentors: {}, retired: [], abandoned: 0 };
}

export const getWar = (state) => state.war ?? newWar();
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
  return !!war.sector[pid] && playerRegions(war, pid) > 0;
}

/** Nachbarplaneten über Flugrouten und offene Sprungpunkte. */
export function neighbors(state, pid) {
  const out = [];
  for (const [a, b] of LANES) {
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
  const war = { ...getWar(state), jumps: { ...getWar(state).jumps, [jid]: 'gate' } };
  addWarLog(war, `⛩️ Sprungtor gebaut: ${JUMPS[jid].name}.`);
  return { ...state, credits: state.credits - gateCost(jid), war };
}

export function canBreach(state, jid) {
  const war = getWar(state);
  return !!war.joined && !war.op && !!JUMPS[jid] && !jumpOpen(state, jid) && jumpSide(state, jid);
}

/** Blockade am Sprungpunkt freikämpfen (Operation mit dem Einsatzteam). */
export function startBreach(state, jid) {
  if (!canBreach(state, jid)) return state;
  const war = getWar(state);
  const total = WAR.opBaseTime * JUMPS[jid].tier * (1 - skillValue(state, 'recon'));
  const next = { ...war, op: { jump: jid, left: total, total, power: teamPower(state) } };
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
    atk = Math.min(atk, WAR.pvpCommandCap);
    hpPct = Math.min(hpPct, WAR.pvpCommandCap);
  }
  return { atk, hpPct, credits: skillValue(state, 'supply') };
}

/** Ausbilder (Veteranen im Ruhestand): +3 % Schaden/Leben für ihre Klasse. */
export function mentorMult(state, classId) {
  const n = Math.min(WAR.mentorMax, getCommand(state).mentors?.[classId] ?? 0);
  return 1 + n * WAR.mentorBonus;
}

export const commandLimit = (state) => WAR.baseCommandLimit + skillValue(state, 'logistics');
export const offlineBonusHours = (state) => skillValue(state, 'standby');

// ---------- Herrschaft ----------

export function playerRegions(war, pid) {
  return war.sector[pid].owners.filter((o) => o === PLAYER).length;
}

export function share(war, pid) {
  return playerRegions(war, pid) / planetDef(pid).regions.length;
}

/** Planeten, auf denen du mindestens ein Gebiet hältst. */
export function heldPlanets(state) {
  const war = getWar(state);
  return SECTOR.planets.filter((p) => playerRegions(war, p.id) > 0).map((p) => p.id);
}

export function overextension(state) {
  return Math.max(0, heldPlanets(state).length - commandLimit(state));
}

/** Herrschaftsboni: nur komplett eroberte Planeten, anteilig nach gehaltenen Gebieten, abnehmend. */
export function warBonusList(state) {
  const war = getWar(state);
  const claimed = SECTOR.planets
    .filter((p) => war.sector[p.id].claimed)
    .sort((a, b) => war.sector[a.id].claimSeq - war.sector[b.id].claimSeq);
  return claimed.map((p, i) => {
    const f = Math.pow(WAR.diminish, i) * share(war, p.id);
    return { id: p.id, factor: f, bonus: Object.fromEntries(Object.entries(p.bonus).map(([k, v]) => [k, v * f])) };
  });
}

export function warBonus(state) {
  const total = {};
  if (!state.war) return total;
  for (const { bonus } of warBonusList(state)) for (const [k, v] of Object.entries(bonus)) total[k] = (total[k] ?? 0) + v;
  return total;
}

/**
 * Alle Boni aus Galaxiekrieg + Kommando für teamStats (additiv wie vehicleBonus).
 * Schaden und Leben zusammen gedeckelt (WAR.combatCap), damit Prestige nur abkürzt.
 */
export function prestigeBonus(state, opts) {
  if (!state.war && !state.command) return {};
  const out = { ...warBonus(state) };
  delete out.discount;
  for (const [k, v] of Object.entries(commandBonus(state, opts))) out[k] = (out[k] ?? 0) + v;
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
  const ehp = ((ts.hp + (ts.barrier ?? 0) * 2) / (1 - (ts.armor ?? 0)) + (ts.heal ?? 0) * 10) * (1 + (ts.stim ?? 0));
  const atk = ((ts.atk ?? 0) + (ts.burst ?? 0) / 6) * (1 + (ts.reflect ?? 0) * 0.5);
  return Math.sqrt(Math.max(0, atk) * Math.max(0, ehp));
}

export function groupPower(state, ids) {
  if (!ids.length) return 0;
  return powerOfStats(teamStats({ ...state, team: ids }));
}

export const teamPower = (state) => groupPower(state, state.team);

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

export const garrisonOf = (state, pid) => (getWar(state).garrisons[pid] ?? []).filter((id) => state.roster.some((c) => c.id === id));

export function isGarrisoned(state, charId) {
  return Object.values(getWar(state).garrisons).some((ids) => ids.includes(charId));
}

/** Verteidigung eines deiner Planeten: Garnison + Befestigung, geschwächt durch Überdehnung. */
export function playerGarrisonPower(state, pid) {
  const over = overextension(state);
  const ext = Math.max(WAR.overextendFloor, 1 - WAR.overextendPenalty * over);
  return groupPower(state, garrisonOf(state, pid)) * (1 + skillValue(state, 'fortify')) * ext;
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
  const owner = war.sector[pid].owners[idx];
  if (owner === PLAYER) return playerGarrisonPower(state, pid);
  return aiGarrisonPower(planetDef(pid).tier, owner, war.sector[pid].fort) / teamEdgeVs(state, owner);
}

export function opDuration(state, pid) {
  return WAR.opBaseTime * planetDef(pid).tier * (1 - skillValue(state, 'recon'));
}

/** Beute bei Eroberung: etwa eine Boss-Belohnung der Garnisonszone. */
export function captureLoot(pid) {
  const p = WORLD[0];
  const bossReward = zoneInfo(p.id, p.regions.at(-1).id, 20).bossReward;
  return Math.round(bossReward * WAR.loot.base * Math.pow(WAR.loot.step, planetDef(pid).tier - 1));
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

/** PvP-Regel (für später): Ein Spieler darf nur Ziele angreifen, die nicht viel schwächer sind. */
export function canTargetPlayer(attackerPower, defenderPower) {
  return defenderPower >= attackerPower * WAR.minTargetRatio;
}

/** Erfolgschance einer Operation (Zufallsfaktor gleichverteilt in WAR.roll). */
export function winChance(atk, def) {
  if (def <= 0) return 1;
  const [lo, hi] = WAR.roll;
  const need = def / atk;
  if (need <= lo) return 1;
  if (need >= hi) return 0;
  return (hi - need) / (hi - lo);
}

// ---------- Aktionen ----------

export function joinWar(state) {
  if (!warUnlocked(state) || state.war?.joined) return state;
  const war = { ...getWar(state), joined: true };
  addWarLog(war, `🛰️ Du trittst dem Krieg im ${SECTOR.name} bei.`);
  return { ...state, war, command: getCommand(state) };
}

export function canAttack(state, pid, idx) {
  const war = getWar(state);
  if (!war.joined || war.op) return false;
  const sp = war.sector[pid];
  if (!sp || sp.owners[idx] === PLAYER || sp.owners[idx] === undefined) return false;
  if (sp.cooldown > 0) return false;
  return reachable(state, pid);
}

/** Startet eine Operation mit der Stärke des aktuellen Einsatzteams. */
export function startOperation(state, pid, idx) {
  if (!canAttack(state, pid, idx)) return state;
  const war = getWar(state);
  const total = opDuration(state, pid);
  const p = planetDef(pid);
  const next = { ...war, op: { planet: pid, idx, left: total, total, power: teamPower(state) } };
  addWarLog(next, `🚀 Operation gegen ${p.regions[idx]} (${p.name}) gestartet.`);
  return { ...state, war: next };
}

export function cancelOperation(state) {
  const war = getWar(state);
  if (!war.op) return state;
  return { ...state, war: { ...war, op: null } };
}

function setOwner(war, pid, idx, owner) {
  const sp = { ...war.sector[pid], owners: [...war.sector[pid].owners] };
  sp.owners[idx] = owner;
  const all = sp.owners.every((o) => o === PLAYER);
  if (all && !sp.claimed) {
    war.seq = (war.seq ?? 0) + 1;
    sp.claimed = true;
    sp.claimSeq = war.seq;
    sp.held = 0;
  }
  if (!sp.owners.includes(PLAYER)) {
    sp.claimed = false;
    sp.held = 0;
  }
  war.sector = { ...war.sector, [pid]: sp };
}

/** Garnison setzen: Mitglieder aus dem Kader, die nicht im Einsatzteam sind. */
export function setGarrison(state, pid, ids) {
  const war = getWar(state);
  if (playerRegions(war, pid) === 0) return state;
  const clean = ids
    .filter((id) => state.roster.some((c) => c.id === id) && !state.team.includes(id))
    .filter((id) => !Object.entries(war.garrisons).some(([p, list]) => p !== pid && list.includes(id)))
    .slice(0, WAR.garrisonSize);
  return { ...state, war: { ...war, garrisons: { ...war.garrisons, [pid]: clean } } };
}

export function toggleGarrison(state, pid, charId) {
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
  const factions = Object.keys(FACTIONS);
  const taker = sp.lastAi && FACTIONS[sp.lastAi] ? sp.lastAi : factions[Math.floor(rng() * factions.length)];
  war.sector = {
    ...war.sector,
    [pid]: { ...sp, owners: sp.owners.map(() => taker), claimed: false, held: 0, shield: 0, cooldown: WAR.retakeCooldown, fort: Math.min(WAR.fortifyMax, sp.fort + WAR.fortifyOnAbandon) },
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
  return !!c && state.roster.length > 1 && !state.team.includes(charId) && !isGarrisoned(state, charId) && retirePoints(c) > 0;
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
  }
  // Das letzte Gebiet bleibt dir immer (nie ganz aus dem Krieg gedrängt)
  if (targets.length + SECTOR.planets.reduce((n, p) => n + (war.sector[p.id].shield > 0 ? playerRegions(war, p.id) : 0), 0) <= 1) return null;
  if (!targets.length) return null;
  return targets[Math.floor(rng() * targets.length) % targets.length];
}

/** Lässt dt Sekunden Krieg vergehen: Operation, Haltezeiten, Schilde, KI-Angriffe. */
export function advanceWar(state, dt, rng = Math.random) {
  if (!state.war?.joined) return { state, events: {} };
  const events = {};
  let war = { ...state.war, sector: { ...state.war.sector }, time: (state.war.time ?? 0) + dt };
  let credits = state.credits;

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
      const def = blockadePower(op.jump);
      const atk = op.power * rollIn(WAR.roll, rng);
      if (atk >= def) {
        war.jumps = { ...(war.jumps ?? {}), [op.jump]: 'breached' };
        events.breached = op.jump;
        addWarLog(war, `💥 Blockade am ${j.name} durchbrochen! Der Weg ist frei.`);
      } else {
        events.failed = { jump: op.jump };
        addWarLog(war, `❌ Blockade am ${j.name} hält (${Math.round((atk / def) * 100)} % der nötigen Stärke).`);
      }
    } else {
      war.op = null;
      const p = planetDef(op.planet);
      const def = defensePower({ ...state, war }, op.planet, op.idx);
      const atk = op.power * rollIn(WAR.roll, rng);
      if (war.sector[op.planet].owners[op.idx] === PLAYER) {
        // schon deins (z. B. doppelt gestartet)
      } else if (atk >= def) {
        const prev = war.sector[op.planet].owners[op.idx];
        setOwner(war, op.planet, op.idx, PLAYER);
        war.sector[op.planet] = { ...war.sector[op.planet], shield: WAR.captureShield, lastAi: isFaction(prev) ? prev : war.sector[op.planet].lastAi };
        const loot = Math.round(captureLoot(op.planet) * lootFactor(op.power, def));
        credits += loot;
        events.captured = { planet: op.planet, idx: op.idx };
        addWarLog(war, `✅ ${p.regions[op.idx]} (${p.name}) erobert! +${loot} Credits`);
        if (war.sector[op.planet].claimed && war.sector[op.planet].held === 0) {
          addWarLog(war, `👑 ${p.name} komplett erobert: ${formatBonus(p.bonus)}`);
          events.claimed = op.planet;
        }
      } else {
        events.failed = { planet: op.planet, idx: op.idx };
        addWarLog(war, `❌ Angriff auf ${p.regions[op.idx]} abgewehrt (${Math.round((atk / def) * 100)} % der nötigen Stärke).`);
      }
    }
  }

  // Tagesfenster für Angriffe auf dich
  let win = { ...war.window, left: war.window.left - dt };
  if (win.left <= 0) win = { left: DAY, count: 0 };
  war.window = win;

  // KI-Angriffe
  war.aiClock = (war.aiClock ?? WAR.aiInterval) - dt;
  while (war.aiClock <= 0) {
    war.aiClock += WAR.aiInterval;
    if (war.window.count >= WAR.aiDailyCap) continue;
    const t = pickAiTarget(state, war, rng);
    if (!t) continue;
    war.window = { ...war.window, count: war.window.count + 1 };
    const p = planetDef(t.pid);
    const sp = war.sector[t.pid];
    const faction = FACTIONS[sp.lastAi] ? sp.lastAi : p.owner;
    const s2 = { ...state, war };
    const over = overextension(s2);
    // KI richtet sich nach deiner Stärke: Wer schwächer ist, wird auch schwächer angegriffen
    const raw = Math.min(aiGarrisonPower(p.tier, faction, sp.fort), teamPower(s2) * WAR.aiRelative);
    const atk = raw * (1 + WAR.aiOverextendAggro * over) * rollIn(WAR.aiPowerRoll, rng);
    // Gefechtsvorteil der Garnison gegen die angreifende Fraktion (Fraktionsring, Klassen-Konter)
    const garrison = garrisonOf(s2, t.pid).map((id) => s2.roster.find((c) => c.id === id)).filter(Boolean);
    const edge = garrison.length && FACTION_PROFILES[faction] ? matchupFactor(garrison, FACTION_PROFILES[faction]) : 1;
    const base = playerGarrisonPower(s2, t.pid) * edge;
    const buff = underdogFactor(atk, base);
    const def = base * buff;
    if (buff > 1) addWarLog(war, `🛡️ Underdog-Bonus: Garnison auf ${p.name} kämpft mit +${Math.round((buff - 1) * 100)} %.`);
    if (atk > def) {
      setOwner(war, t.pid, t.idx, faction);
      war.sector[t.pid] = { ...war.sector[t.pid], lastAi: faction };
      if (!war.sector[t.pid].owners.includes(PLAYER)) {
        const { [t.pid]: _, ...g } = war.garrisons;
        war.garrisons = g;
      }
      events.lost = { planet: t.pid, idx: t.idx };
      addWarLog(war, `⚠️ ${FACTIONS[faction].name} erobern ${p.regions[t.idx]} (${p.name})!`);
    } else {
      events.defended = { planet: t.pid, idx: t.idx };
      addWarLog(war, `🛡️ Angriff von ${FACTIONS[faction].name} auf ${p.regions[t.idx]} abgewehrt.`);
    }
  }

  return { state: { ...state, war, credits }, events };
}
