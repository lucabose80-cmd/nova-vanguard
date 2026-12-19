// Besatzung der Kampagnenplaneten (Kepler-7, Hyperion).
// Ist ein Planet Zone für Zone erobert, muss er besetzt werden: Garnison aus dem Kader (wie bei Kriegsplaneten,
// gleiche Struktur state.war.garrisons[pid]) bringt den Planetenbonus und die Haltezeit zählt.
// Hyperion lässt sich (wie Kriegsplaneten) für Skillpunkte opfern, auch vor einer Verheerung. Kepler-7 ist Heimat und bleibt.
import { WORLD } from './data.js';
import { zoneKey, regionCleared, planetCleared, resetBattle } from './engine.js';
import { getCommand, getWar } from './war.js';
import { WAR } from './warData.js';
import { garrison as landGarrison } from './landing.js';

const H = 3600;

/** Bonus bei voller Besatzung (Kampagnenplaneten haben keinen Kriegsbonus). Eigene Schlüssel, die der Krieg schon kennt. */
export const OCC_BONUS = {
  p1: { credits: 0.05 },
  p2: { hpPct: 0.06 },
};
/** Ohne volle Garnison gibt es nur einen Teil des Bonus (mindestens ein Posten nötig). */
export const OCC_MIN_SHARE = 0.4;
/** Heimatplanet kann nicht geopfert werden. */
export const OCC_HOME = WORLD[0].id;

export const occData = (state) => state.occ ?? {};
export const isCampaign = (pid) => WORLD.some((p) => p.id === pid);
export const campaignCleared = (state, pid) => isCampaign(pid) && planetCleared(state, pid);
const garrisonIds = (state, pid) => [...(state.war?.garrisons?.[pid] ?? []).filter((id) => state.roster.some((c) => c.id === id)), ...landGarrison(state, pid).map((c) => c.id)];

/** Erobert, aber (noch) ohne Garnison? */
export const isUnmanned = (state, pid) => campaignCleared(state, pid) && garrisonIds(state, pid).length === 0;

/** Besetzungsgrad 0..1 (Garnison / Plätze). */
export const occFill = (state, pid) => Math.min(1, garrisonIds(state, pid).length / WAR.garrisonSize);

export function occFactor(state, pid) {
  if (!campaignCleared(state, pid)) return 0;
  if ((state.occRaid?.hurt?.[pid] ?? 0) > (state.occRaid?.t ?? 0)) return 0; // geplündert: Bonus ruht (occupationRaid.js)
  const fill = occFill(state, pid);
  return fill > 0 ? OCC_MIN_SHARE + (1 - OCC_MIN_SHARE) * fill : 0;
}

/** Summe der Besatzungsboni aller Kampagnenplaneten. */
export function occBonus(state) {
  const total = {};
  for (const p of WORLD) {
    const f = occFactor(state, p.id);
    if (f <= 0) continue;
    for (const [k, v] of Object.entries(OCC_BONUS[p.id] ?? {})) total[k] = (total[k] ?? 0) + v * f;
  }
  return total;
}

/** Haltezeit in Sekunden (zählt ab dem ersten Posten, bricht bei leerer Garnison ab). */
export function heldSeconds(state, pid, now = Date.now()) {
  const since = occData(state)[pid]?.since;
  return since ? Math.max(0, (now - since) / 1000) : 0;
}

/** Hält die Garnison-Änderung in occ fest: Haltezeit beginnt/endet. */
export function syncOccupation(state, pid, now = Date.now()) {
  const occ = { ...occData(state) };
  const cur = occ[pid] ?? {};
  const has = garrisonIds(state, pid).length > 0 && campaignCleared(state, pid);
  if (has && !cur.since) occ[pid] = { ...cur, since: now };
  else if (!has && cur.since) occ[pid] = { ...cur, since: null };
  else return state;
  return { ...state, occ };
}

export const canSacrifice = (state, pid) => campaignCleared(state, pid) && pid !== OCC_HOME;

/** Punkte fürs Opfern: Stufe x Besetzungsgrad, mehr je länger gehalten, Wiederholung halbiert (wie Kriegsplaneten). */
export function sacrificePoints(state, pid, now = Date.now()) {
  if (!canSacrifice(state, pid)) return 0;
  const held = heldSeconds(state, pid, now);
  if (held < WAR.minHoldHours * H) return 0;
  const tier = WORLD.findIndex((p) => p.id === pid) + 1;
  const hold = Math.min(WAR.holdBonusMax, held / (WAR.holdBonusHours * H));
  const recent = (occData(state)[pid]?.log ?? []).filter((t) => now - t < WAR.repeatWindow * 1000).length;
  return Math.round(WAR.abandonPointsPerTier * tier * (0.5 + 0.5 * occFill(state, pid)) * (1 + hold) * Math.pow(WAR.repeatFactor, recent));
}

/** Planet opfern: Zonen gehen zurück (neu erobern möglich), Garnison wird frei, Skillpunkte. */
export function sacrificePlanet(state, pid, now = Date.now()) {
  if (!canSacrifice(state, pid)) return state;
  const pts = sacrificePoints(state, pid, now);
  const planet = WORLD.find((p) => p.id === pid);
  const zones = Object.fromEntries(Object.entries(state.zones).filter(([k]) => !k.startsWith(`${pid}-`)));
  const war = { ...getWar(state), garrisons: { ...getWar(state).garrisons } };
  delete war.garrisons[pid];
  const cmd = getCommand(state);
  const log = (occData(state)[pid]?.log ?? []).filter((t) => now - t < WAR.repeatWindow * 1000);
  let next = {
    ...state,
    zones,
    war,
    occ: { ...occData(state), [pid]: { since: null, log: [...log, now] } },
    command: { ...cmd, points: cmd.points + pts, earned: cmd.earned + pts, abandoned: (cmd.abandoned ?? 0) + 1 },
  };
  if (next.location.planet === pid) {
    const prev = WORLD[WORLD.findIndex((p) => p.id === pid) - 1] ?? WORLD[0];
    next = resetBattle({ ...next, location: { planet: prev.id, region: prev.regions.at(-1).id, zone: 'z20', zoneIndex: 20 } });
  }
  return next;
}

export { zoneKey, regionCleared };
