// Galaxiekrieg und Kommando (Prestige). Reine Logik, gibt neue Zustände zurück.
//
// Aufbau, damit später echte Spieler andocken:
// - state.war.sector ist die gemeinsame Karte: pro Planet die Eigentümer der Gebiete.
//   Eigentümer sind IDs: PLAYER ('me', online die Firebase-UID), eine KI-Fraktion oder später andere UIDs.
//   Lokal simuliert advanceWar die KI. Online kommt der Sektor vom Server, und Angriffe
//   werden dort aufgelöst (resolveAttack bleibt dieselbe Rechnung).
// - state.command ist dauerhaft und persönlich: Skillpunkte, Kommando-Baum, Ausbilder.
import { teamStats, regionCleared, zoneInfo } from './engine.js';
import { WORLD, RARITIES } from './data.js';
import { PLAYER, FACTIONS, SECTOR, WAR, COMMAND_TREE, PLANET_BONUS } from './warData.js';

export const PLAYER_ID = PLAYER;
const H = 3600;
export const DAY = 24 * H;

// ---------- Zustand ----------

export function newWar() {
  const sector = {};
  for (const p of SECTOR.planets) {
    sector[p.id] = { owners: p.regions.map(() => p.owner), fort: 0, claimed: false, claimSeq: 0, held: 0, shield: 0, cooldown: 0, lastAi: p.owner };
  }
  return { sector, op: null, garrisons: {}, aiClock: WAR.aiInterval, window: { left: DAY, count: 0 }, seq: 0, log: [] };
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
  const ehp = ts.hp / (1 - (ts.armor ?? 0)) + (ts.heal ?? 0) * 10;
  return Math.sqrt(Math.max(0, ts.atk) * Math.max(0, ehp));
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

/** Verteidigung eines Gebiets, egal wem es gehört. */
export function defensePower(state, pid, idx) {
  const war = getWar(state);
  const owner = war.sector[pid].owners[idx];
  if (owner === PLAYER) return playerGarrisonPower(state, pid);
  return aiGarrisonPower(planetDef(pid).tier, owner, war.sector[pid].fort);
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
  return true;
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
  if (!sp?.claimed) return 0;
  const hold = Math.min(WAR.holdBonusMax, sp.held / (WAR.holdBonusHours * H));
  return Math.round(WAR.abandonPointsPerTier * planetDef(pid).tier * share(war, pid) * (1 + hold));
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
  return { ...state, war, command: { ...cmd, points: cmd.points + pts, earned: cmd.earned + pts, abandoned: (cmd.abandoned ?? 0) + 1 } };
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
    sp.owners.forEach((o, idx) => { if (o === PLAYER) targets.push({ pid: p.id, idx }); });
  }
  if (!targets.length) return null;
  return targets[Math.floor(rng() * targets.length) % targets.length];
}

/** Lässt dt Sekunden Krieg vergehen: Operation, Haltezeiten, Schilde, KI-Angriffe. */
export function advanceWar(state, dt, rng = Math.random) {
  if (!state.war?.joined) return { state, events: {} };
  const events = {};
  let war = { ...state.war, sector: { ...state.war.sector } };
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
        const loot = captureLoot(op.planet);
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
    const atk = aiGarrisonPower(p.tier, faction, sp.fort) * (1 + WAR.aiOverextendAggro * over) * rollIn(WAR.aiPowerRoll, rng);
    const def = playerGarrisonPower(s2, t.pid);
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
