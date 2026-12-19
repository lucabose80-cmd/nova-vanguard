// Ereignisse greifen eroberte, aber unbesetzte oder schwach besetzte Kampagnenplaneten an (Kepler-7, Hyperion).
//
// Idee: Wer einen Planeten erobert und dann sich selbst überlässt, riskiert Plünderung. Eine Garnison von
// mindestens OCC_RAID.safePosts Figuren macht den Planeten sicher (kein Angriff). Unbesetzt oder mit nur einem Posten
// kommen gelegentlich KI-Banden (in den Vorboten der Invasion auch Verheerer). Der Angriff wird angekündigt (Anflugzeit),
// du kannst eine Garnison einteilen und Alarm geben. Läuft in echter Zeit, auch offline (wie die Basis-Überfälle).
//
// Folgen sind mild: Es gehen nie Zonen verloren. Bei Niederlage ist der Planet kurz geplündert (Credits, Besatzungsbonus
// ruht OCC_RAID.hurt Sekunden). Fairness: Stärke höchstens aiRelative x Teamkraft, Underdog-Schutz, Schonfrist nach der
// Eroberung, Pause nach einem Angriff, höchstens zwei Angriffe am Tag, keine Angriffe in der Ruhephase.
//
// Zustand: state.occRaid = { t, clock, inc, day:{left,count}, lastEnd, seq, seen:{pid:t}, hurt:{pid:until}, history[] }
//   inc = { id, pid, faction, name, icon, from, arrive, alarm }   (Zeiten in echten Sekunden seit t=0 des Zustands)
import { garrison as landGarrison } from './landing.js';
import { WORLD } from './data.js';
import { frontierReward } from './engine.js';
import { campaignCleared } from './occupation.js';
import { aiGarrisonPower, teamPower, defendClash, underdogFactor, lootFactor, garrisonOf } from './war.js';
import { FACTIONS, WAR } from './warData.js';
import { calmOn, phaseAt } from './season.js';

export const OCC_RAID = {
  interval: 3 * 3600, // alle 3 h wird gewürfelt
  chance: 0.4,
  safePosts: 2, // ab so vielen Posten wird der Planet nicht angegriffen
  grace: 2 * 3600, // Schonfrist nach der Eroberung
  gap: 6 * 3600, // Pause nach einem Angriff
  dayCap: 2,
  travel: [8 * 60, 15 * 60], // Anflug (Warnung!)
  roll: [0.7, 1.0], // Angriffsstärke relativ zur Planeten-KI
  hurt: 4 * 3600, // geplünderter Planet: Besatzungsbonus ruht
  plunder: 0.1, // Anteil der Credits bei Niederlage ...
  plunderCap: 60, // ... höchstens so viele Zonenbelohnungen
  loot: 25, // Beute bei Sieg in Zonenbelohnungen
  factions: { p1: 'rust', p2: 'swarm' },
  keepHistory: 6,
};

const emptyRaid = () => ({ t: 0, clock: OCC_RAID.interval, inc: null, day: { left: 24 * 3600, count: 0 }, lastEnd: -1e9, seq: 0, seen: {}, hurt: {}, history: [] });
export const getOccRaid = (state) => ({ ...emptyRaid(), ...(state.occRaid ?? {}) });
export const occIncoming = (state) => state.occRaid?.inc ?? null;

export const postCount = (state, pid) => garrisonOf(state, pid).length + landGarrison(state, pid).length;
/** Erobert, aber zu schwach besetzt (angreifbar)? */
export const isWeak = (state, pid) => campaignCleared(state, pid) && postCount(state, pid) < OCC_RAID.safePosts;
export const isHurt = (state, pid) => (getOccRaid(state).hurt[pid] ?? 0) > getOccRaid(state).t;
export const hurtLeft = (state, pid) => Math.max(0, (getOccRaid(state).hurt[pid] ?? 0) - getOccRaid(state).t);

const tierOf = (pid) => WORLD.findIndex((p) => p.id === pid) + 1;
const planetName = (pid) => WORLD.find((p) => p.id === pid)?.name ?? pid;

/** Wer greift an? In den Vorboten der Invasion Verheerer, sonst die Bande des Planeten. */
function sourceFor(state, pid) {
  const omens = phaseAt(state)?.id === 'omens';
  const faction = omens ? 'purge' : OCC_RAID.factions[pid] ?? 'rust';
  const f = FACTIONS[faction];
  return { faction, name: omens ? 'Vorboten der Invasion' : f.name, icon: f.icon };
}

/** Angriffsstärke (Kampfkraft) gegen den Planeten: KI-Garnison, gedeckelt durch deine Teamkraft. */
export function attackPower(state, pid, faction, rollv = 1) {
  const raw = Math.min(aiGarrisonPower(tierOf(pid), faction), teamPower(state) * WAR.aiRelative);
  return raw * rollv;
}

/** Vorschau für die Anzeige: Stärke, deine Haltechance (mit Alarm und Underdog-Schutz). */
export function occPreview(state, inc = occIncoming(state)) {
  if (!inc) return null;
  const atk = attackPower(state, inc.pid, inc.faction, inc.roll ?? 1);
  const buff = underdogFactor(atk, teamPower(state)) * (inc.alarm ? WAR.travel.alarmBuff : 1);
  const lose = defendClash(state, inc.pid, atk, inc.faction, { buff }).chance;
  return { atk, hold: 1 - lose, posts: postCount(state, inc.pid) };
}

export const canAlarm = (state) => !!occIncoming(state) && !occIncoming(state).alarm;
export function occAlarm(state) {
  if (!canAlarm(state)) return state;
  const raid = getOccRaid(state);
  return { ...state, occRaid: { ...raid, inc: { ...raid.inc, alarm: true } } };
}

/** Angriff trifft ein. Gibt { state, result } zurück. */
function resolve(state, rng) {
  const raid = getOccRaid(state);
  const inc = raid.inc;
  const pre = occPreview(state, inc);
  // Wurde der Planet inzwischen geopfert, ist niemand mehr da: Angreifer ziehen ab
  if (!campaignCleared(state, inc.pid)) {
    return { state: { ...state, occRaid: { ...raid, inc: null, lastEnd: raid.t } }, result: null };
  }
  const held = rng() < pre.hold;
  const reward = frontierReward(state);
  let credits = state.credits;
  let line;
  const hurt = { ...raid.hurt };
  if (held) {
    const loot = Math.round(OCC_RAID.loot * reward * lootFactor(pre.atk, teamPower(state)));
    credits += loot;
    line = `🛡️ ${inc.name} greifen ${planetName(inc.pid)} an und werden abgewehrt (+${loot} Credits Beute).`;
  } else {
    const plunder = Math.min(Math.round(credits * OCC_RAID.plunder), Math.round(OCC_RAID.plunderCap * reward));
    credits -= plunder;
    hurt[inc.pid] = raid.t + OCC_RAID.hurt;
    line = `💥 ${inc.name} haben ${planetName(inc.pid)} geplündert: ${plunder} Credits weg, Besatzungsbonus ruht ${Math.round(OCC_RAID.hurt / 3600)} Std. Garnison einteilen schützt künftig.`;
  }
  const history = [{ t: raid.t, pid: inc.pid, name: inc.name, held, line }, ...raid.history].slice(0, OCC_RAID.keepHistory);
  const next = { ...state, credits, occRaid: { ...raid, inc: null, lastEnd: raid.t, hurt, history } };
  return { state: next, result: { pid: inc.pid, held, name: inc.name, line } };
}

/** Zeitschritt in echten Sekunden (aus engine.tick). events.occIncoming = Anflug, events.occResult = Ergebnis. */
export function advanceOccRaids(state, dt, rng = Math.random, events = {}) {
  if (dt <= 0) return state;
  let s = state;
  let raid = getOccRaid(s);
  // Schonfrist: Zeitpunkt der ersten Beobachtung der Eroberung merken, bei Verlust vergessen
  const seen = { ...raid.seen };
  let seenChanged = false;
  for (const p of WORLD) {
    if (campaignCleared(s, p.id)) { if (seen[p.id] == null) { seen[p.id] = raid.t; seenChanged = true; } }
    else if (seen[p.id] != null) { delete seen[p.id]; seenChanged = true; }
  }
  if (!seenChanged && !raid.inc && !WORLD.some((p) => campaignCleared(s, p.id))) return s; // noch nichts erobert
  raid = { ...raid, seen, t: raid.t + dt };
  s = { ...s, occRaid: raid };
  if (raid.inc && raid.inc.arrive <= raid.t) {
    const r = resolve(s, rng);
    s = r.state;
    if (r.result) events.occResult = r.result;
    raid = getOccRaid(s);
  }
  raid = { ...raid, day: { ...raid.day, left: raid.day.left - dt }, clock: raid.clock - dt };
  if (raid.day.left <= 0) raid.day = { left: 24 * 3600, count: 0 };
  let guard = 0;
  while (raid.clock <= 0 && guard++ < 12) {
    const fireTime = raid.t + raid.clock;
    raid.clock += OCC_RAID.interval;
    if (raid.inc || raid.day.count >= OCC_RAID.dayCap || fireTime - raid.lastEnd < OCC_RAID.gap || calmOn(s)) continue;
    if (rng() >= OCC_RAID.chance) continue;
    const targets = WORLD.filter((p) => isWeak(s, p.id) && fireTime - (raid.seen[p.id] ?? fireTime) >= OCC_RAID.grace && (raid.hurt[p.id] ?? 0) <= fireTime);
    if (!targets.length) continue;
    // Ganz leere Planeten sind das bevorzugte Ziel
    const bag = targets.flatMap((p) => (postCount(s, p.id) === 0 ? [p, p] : [p]));
    const pid = bag[Math.floor(rng() * bag.length)].id;
    const src = sourceFor(s, pid);
    const travel = OCC_RAID.travel[0] + rng() * (OCC_RAID.travel[1] - OCC_RAID.travel[0]);
    const [lo, hi] = OCC_RAID.roll;
    raid.seq += 1;
    raid.day = { ...raid.day, count: raid.day.count + 1 };
    raid.inc = { id: raid.seq, pid, faction: src.faction, name: src.name, icon: src.icon, from: fireTime, arrive: fireTime + travel, alarm: false, roll: lo + (hi - lo) * rng() };
    s = { ...s, occRaid: raid };
    if (raid.inc.arrive > raid.t) {
      events.occIncoming = { id: raid.inc.id, pid, eta: raid.inc.arrive - raid.t, name: src.name };
      break;
    }
    // Offline eingetroffen: sofort austragen
    const r = resolve(s, rng);
    s = r.state;
    if (r.result) events.occResult = r.result;
    raid = getOccRaid(s);
    raid.lastEnd = Math.max(raid.lastEnd, fireTime);
  }
  return { ...s, occRaid: raid };
}
