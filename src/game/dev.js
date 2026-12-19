// Test- und Cheat-Funktionen. Nur über das Entwickler-Panel erreichbar (?dev=1).
// Alle Funktionen sind rein: Sie nehmen einen Zustand und geben einen neuen zurück.
import * as G from './engine.js';
import { SYSTEM_IDS, MAX_STAGE } from './flagship.js';
import * as W from './war.js';
import * as B from './base.js';
import * as M from './meta.js';
import { JUMPS } from './warData.js';
import { WORLD, VEHICLES, VEHICLE_MAX_LEVEL, ZONES_PER_REGION, WAVES_PER_ZONE, CLASSES, MARKET_SIZE, regionOrdinal } from './data.js';

export const DEV_FLAG_KEY = 'nova-vanguard-dev';
export const DEV_SETTINGS_KEY = 'nova-vanguard-dev-settings';
export const INFINITE_CREDITS = 1e15;
export const SPEEDS = [1, 2, 5, 10, 50];

/** Dev-Modus: ?dev=1 schaltet ein, ?dev=0 aus, sonst gilt der gespeicherte Schalter. */
export function devEnabledFromUrl(search, stored) {
  const v = new URLSearchParams(search).get('dev');
  if (v === '1' || v === 'true') return true;
  if (v === '0' || v === 'false') return false;
  return stored === '1';
}

export function addCredits(state, amount) {
  return { ...state, credits: Math.max(0, state.credits + amount) };
}

/** Hält die Credits bei "unendlich". */
export function topUpCredits(state) {
  return state.credits >= INFINITE_CREDITS ? state : { ...state, credits: INFINITE_CREDITS };
}

const cleared = () => ({ kills: WAVES_PER_ZONE, cleared: true });

/** Markiert alle Zonen vor dem Ziel als erobert (über alle Gebiete und Planeten). */
function clearBefore(state, planetId, regionId, index) {
  const target = regionOrdinal(planetId, regionId);
  const zones = { ...state.zones };
  for (const p of WORLD) {
    for (const r of p.regions) {
      const ord = regionOrdinal(p.id, r.id);
      if (ord > target) continue;
      const upTo = ord < target ? ZONES_PER_REGION : index - 1;
      for (let i = 1; i <= upTo; i++) zones[G.zoneKey(p.id, r.id, i)] = cleared();
    }
  }
  return { ...state, zones };
}

/** Schenkt alle Fahrzeuge (Level wie angegeben); ein aktives bleibt aktiv. */
export function grantVehicles(state, level = 1) {
  const g = G.garage(state);
  const owned = { ...g.owned };
  for (const id of Object.keys(VEHICLES)) owned[id] = Math.max(owned[id] ?? 0, Math.min(level, VEHICLE_MAX_LEVEL));
  const active = g.active ?? Object.keys(VEHICLES).find((id) => VEHICLES[id].kind === 'ground');
  return withHp({ ...state, vehicles: { owned, active } });
}

const withHp = (state) => (state.battle ? { ...state, battle: { ...state.battle, teamHp: G.teamStats(state).hp } } : state);

/** Springt direkt in eine Zone; alles davor gilt als erobert, ein Bodenfahrzeug kommt dazu. */
export function jumpTo(state, planetId, regionId, index) {
  let s = clearBefore(state, planetId, regionId, index);
  if (s.flagship && regionOrdinal(planetId, regionId) > 0 && !s.flagship.escorts?.length) s = grantEscort(s);
  if (!s.flagship && !G.ownsGroundVehicle(s) && regionOrdinal(planetId, regionId) > 0) {
    const g = G.garage(s);
    s = { ...s, vehicles: { owned: { ...g.owned, transport: g.owned.transport ?? 1 }, active: g.active ?? 'transport' } };
  }
  s = { ...s, location: { planet: planetId, region: regionId, zone: `z${index}`, zoneIndex: index } };
  return withHp(G.resetBattle(s));
}

/** Alles freischalten: alle Zonen aller Planeten erobert, alle Fahrzeuge. Ort bleibt. */
export function unlockAll(state) {
  const last = WORLD[WORLD.length - 1];
  const lastRegion = last.regions[last.regions.length - 1];
  let s = clearBefore(state, last.id, lastRegion.id, ZONES_PER_REGION + 1);
  s = grantVehicles(s, 1);
  if (s.flagship) s = { ...s, flagship: { ...s.flagship, sys: Object.fromEntries(SYSTEM_IDS.map((k) => [k, MAX_STAGE])), escorts: s.flagship.escorts?.length ? s.flagship.escorts : ['fighter', 'frigate', 'bomber'].map((type, i) => ({ id: `dev${i}`, type, level: 1 })) } };
  return withHp(G.resetBattle(s));
}

/** Flottenkern: Hangardeck notdürftig und ein Jäger (wie früher das Bodenfahrzeug für spätere Gebiete). */
function grantEscort(s) {
  const f = s.flagship;
  return { ...s, flagship: { ...f, sys: { ...f.sys, hangar: Math.max(1, f.sys?.hangar ?? 0) }, escorts: [{ id: 'dev0', type: 'fighter', level: Math.max(1, Math.floor(f.guns / 2)) }] } };
}

/** Boss sofort: springt in Zone 20 des aktuellen Gebiets und startet den Bosskampf. */
export function spawnBoss(state) {
  const { planet, region } = state.location;
  let s = state.location.zoneIndex === ZONES_PER_REGION ? state : jumpTo(state, planet, region, ZONES_PER_REGION);
  const key = G.zoneKey(planet, region, ZONES_PER_REGION);
  s = { ...s, zones: { ...s.zones, [key]: { ...(s.zones[key] ?? { cleared: false }), kills: WAVES_PER_ZONE } } };
  s = withHp(G.resetBattle(s, true));
  return s;
}

/** Aktueller Gegner hat nur noch 1 HP. */
export function weakenEnemy(state) {
  if (!state.battle) return state;
  return { ...state, battle: { ...state.battle, enemy: { ...state.battle.enemy, hp: Math.min(1, state.battle.enemy.hp) } } };
}

export function healTeam(state) {
  return withHp({ ...state, battle: state.battle && { ...state.battle, recoverIn: 0, dot: null } });
}

/** Markt sofort neu würfeln, Kontingente zurücksetzen, ohne Kosten. */
export function freeReroll(state, opts = {}) {
  const offers = [];
  for (let i = 0; i < MARKET_SIZE; i++) offers.push(G.generateCandidate(Math.random, opts));
  return { ...state, market: { offers, refreshIn: state.market?.refreshIn ?? 600, hires: 0, rerolls: 0 } };
}

export function resetMarketLimits(state) {
  return { ...state, market: { ...state.market, hires: 0, rerolls: 0 } };
}

/** Markt mit epischen Kandidaten jeder Klasse füllen. */
export function epicMarket(state) {
  const classes = Object.keys(CLASSES);
  const offers = Array.from({ length: MARKET_SIZE }, (_, i) => G.generateCandidate(Math.random, { rarity: 'epic', classId: classes[i % classes.length] }));
  return { ...state, market: { offers, refreshIn: state.market?.refreshIn ?? 600, hires: 0, rerolls: 0 } };
}

export function addRosterSlots(state, n) {
  return { ...state, bonusRosterSlots: (state.bonusRosterSlots ?? 0) + n };
}

/** Alle Crewmitglieder um n Level anheben (kostenlos). */
export function levelAll(state, n) {
  const roster = state.roster.map((c) => ({ ...c, level: Math.max(1, c.level + n) }));
  return withHp({ ...state, roster });
}

/** Spielstand als JSON-Text (für Export) und zurück. */
export function exportSave(state) {
  return G.serialize(state);
}

export function importSave(text, now = Date.now()) {
  const s = G.deserialize(text);
  return s ? { ...s, lastTick: now } : null;
}

// ---------- Galaxiekrieg und Kommando ----------

/** Krieg sofort freischalten und beitreten (ohne Kepler-7 zu erobern). */
export function warUnlock(state) {
  const war = { ...W.getWar(state), forceUnlock: true };
  return W.joinWar({ ...state, war, fleet: { ...(state.fleet ?? {}), ship: true } }); // Test-Modus: Raumschiff gleich dazu
}

export function addSkillPoints(state, n) {
  const cmd = W.getCommand(state);
  return { ...state, command: { ...cmd, points: cmd.points + n, earned: cmd.earned + n } };
}

/** Laufende Operation sofort beenden (mit normalem Zufallswurf). */
export function finishOperation(state) {
  if (!state.war?.op) return state;
  return W.advanceWar(state, state.war.op.left + 0.01).state;
}

/** Nächster KI-Angriff sofort (Schilde aus, Tageslimit zurückgesetzt). */
export function aiAttackNow(state) {
  if (!state.war?.joined) return state;
  const sector = Object.fromEntries(Object.entries(state.war.sector).map(([k, v]) => [k, { ...v, shield: 0 }]));
  const war = { ...state.war, sector, aiClock: 0, window: { ...state.war.window, count: 0 } };
  const sent = W.advanceWar({ ...state, war }, 0.01).state;
  // Anflug überspringen: Flotte ist sofort da
  const w2 = { ...sent.war, incoming: (sent.war.incoming ?? []).map((i) => ({ ...i, arrive: 0 })) };
  return W.advanceWar({ ...sent, war: w2 }, 0.01).state;
}

/** Einen Planeten sofort komplett erobern. */
export function claimPlanet(state, pid) {
  const war = { ...W.getWar(state), joined: true };
  const sp = war.sector[pid];
  war.seq = (war.seq ?? 0) + 1;
  war.sector = { ...war.sector, [pid]: { ...sp, owners: sp.owners.map(() => W.PLAYER_ID), hq: W.PLAYER_ID, claimed: true, claimSeq: war.seq, held: 0, shield: 0, cooldown: 0 } };
  return { ...state, war };
}

/** Haltezeit aller eroberten Planeten verlängern (für Aufgeben-Punkte). */
export function addHoldTime(state, seconds) {
  if (!state.war) return state;
  const sector = Object.fromEntries(Object.entries(state.war.sector).map(([k, v]) => [k, v.claimed ? { ...v, held: v.held + seconds } : v]));
  return { ...state, war: { ...state.war, sector } };
}

/** Alle Sprungpunkte öffnen (als gebaute Tore). */
export function openAllJumps(state) {
  const war = W.getWar(state);
  return { ...state, war: { ...war, jumps: Object.fromEntries(Object.keys(JUMPS).map((j) => [j, 'gate'])) } };
}

/** Basis: laufende Missionen sofort fertig (Startzeit zurückdrehen). */
export function finishMissions(state) {
  const now = state.lastTick ?? Date.now();
  return { ...state, expeditions: (state.expeditions ?? []).map((e) => ({ ...e, start: now - e.hours * 3600e3 - 1000 })) };
}

/** Basis: Überfall jetzt (normal gewürfelt). */
export function raidNow(state) {
  return B.resolveRaid(state).state;
}

// ---------- Forschung und Relikte ----------

/** Schenkt Forschungsdaten (als Doppelfund-Bonus). */
export function addResearchData(state, n) {
  const r = M.getResearch(state);
  return { ...state, research: { ...r, bonus: r.bonus + n } };
}

/** Laufendes Forschungsprojekt sofort abschließen. */
export function finishResearch(state) {
  const a = state.research?.active;
  return a ? M.syncResearch(state, a.end) : state;
}

/** Alle Relikte (auf Stufe n) ins Sammelbuch legen. */
export function grantRelics(state, level = 1) {
  const rel = M.getRelics(state);
  const owned = { ...rel.owned };
  for (const r of M.RELICS) owned[r.id] = Math.max(owned[r.id] ?? 0, level);
  return { ...state, relics: { ...rel, owned } };
}

/** Würfelt sofort einen Relikt-Fund (ohne Glück-Würfel). */
export function findRelic(state, rng = Math.random) {
  const rel = M.getRelics(state);
  return M.rollRelic({ ...state, relics: { ...rel, pity: 3 } }, rng).state;
}

/**
 * Test-Freischaltungen (Krieg per forceUnlock, Gratis-Raumschiff) gehören nur in den Test-Modus.
 * Bleibt so ein Stand im normalen Spiel liegen, ohne dass Kepler-7 erobert ist, werden sie zurückgenommen.
 */
export function stripTestUnlocks(state) {
  if (!state?.war?.forceUnlock) return state;
  const home = WORLD[0];
  if (home.regions.every((r) => G.regionCleared(state, home.id, r.id))) return { ...state, war: { ...state.war, forceUnlock: false } };
  const { forceUnlock, ...war } = state.war; // eslint-disable-line no-unused-vars
  const fleet = state.fleet?.ship ? { ...state.fleet, ship: false } : state.fleet;
  return { ...state, war: { ...war, joined: false, op: null }, ...(fleet ? { fleet } : {}) };
}
