// Angriffe auf die EIGENE Raumstation (Gegenstück zu siege.js).
//
// Quellen: vor allem Mitspieler ("Rivalen", heute Stellvertreter; Datenquelle austauschbar über raidAttacker),
// gelegentlich Raubflotten (Event) und in den Vorboten des Purge dessen Verheerer-Schwärme.
// state.siege.raid = { clock, inc, day:{left,count}, lastEnd, seq, history[] }   (Zeiten in Kriegszeit)
//   inc = { id, src: 'rival'|'event'|'purge', rid?, name, icon, faction?, from, arrive, alarm }
// Station: state.fleet.station.hurt = Kriegszeit, bis zu der die Station beschädigt ist (Abwehr -1, kein Nachschub).
//
// Fairness: Angreifer greifen nur an, wenn deine Abwehr >= 70 % ihrer Kraft hat (canTargetPlayer); sonst kommen sie nicht.
// Underdog-Schutz (mehr Rumpf für dich), PvP-Deckel (pvpFleet), höchstens zwei Angriffe je Tag, Pause zwischen Angriffen.
import { FLEET as SHIPS } from './shipData.js';
import { simulateBattle, fleetPower, pvpFleet, battleDigest } from './spaceBattle.js';
import * as FL from './flotilla.js';
import * as F from './fleet.js';
import * as W from './war.js';
import * as SG from './siege.js';
import { frontierReward } from './engine.js';
import { pvpOpen, calmOn, phaseAt } from './season.js';
import { record } from './chronicle.js';

export const RAID = {
  interval: 2 * 3600, // alle 2 h Kriegszeit wird gewürfelt
  chance: 0.35,
  rivalScale: 0.95, // Angriffsflotte im Verhältnis zu ihrer Verteidigungsflotte
  dayCap: 2, // höchstens zwei Angriffe je 24 h
  gap: 6 * 3600, // Schonfrist nach einem Angriff
  travel: [6 * 60, 12 * 60], // Anflugzeit (Warnung!)
  alarmLevels: 1, // Alarm: Verteidiger +1 Stufe
  hurtLevels: 1, // beschädigte Station: Türme -1
  hurt: 4 * 3600, // Station nach Niederlage beschädigt
  repairShare: 0.03, // Soforthilfe-Reparatur: Anteil des Stationspreises
  plunder: 0.15, // Niederlage: Anteil der Credits (gedeckelt über Beute)
  bountyShare: 0.3, // Sieg: Anteil der Angreifer-Beute
  weights: { rival: 0.7, event: 0.2, purge: 0.5 }, // purge nur in den Vorboten
  eventFactions: ['rust', 'swarm', 'iron'],
  keepHistory: 6,
};

const warTime = (state) => state.war?.time ?? 0;
const emptyRaid = () => ({ clock: RAID.interval, inc: null, day: { left: 24 * 3600, count: 0 }, lastEnd: -1e9, seq: 0, history: [] });
export const getRaid = (state) => ({ ...emptyRaid(), ...(state.siege?.raid ?? {}) });
const withRaid = (state, raid) => ({ ...state, siege: { ...SG.getSiege(state), raid } });

export const stationHurt = (state) => (state.fleet?.station?.hurt ?? 0) > warTime(state);
export const raidIncoming = (state) => getRaid(state).inc;

// ---------- Verteidigung und Angreifer ----------

/** Freie Kreuzer im Stationssystem (stationierte schützen ihren Planeten). */
export const stationDefenders = (state) => [
  // Flaggschiff verteidigt mit, wenn es im Dock liegt (kein Raum- und kein Bodeneinsatz) und heil ist
  ...[FL.getFlagship(state)].filter((c) => c && !c.op && !FL.flagshipBusy(state) && FL.cruiserReady(state, c)),
  ...FL.getCruisers(state).filter((c) => !c.op && !FL.cruiserPost(state, c) && FL.cruiserReady(state, c) && F.cruiserManned(state, c)),
];

/** Eigene Abwehr: freie Kreuzer als Verband, ohne Kreuzer die Stationsbesatzung (kleine Wache). */
export function defenseSide(state, alarm = false) {
  const cs = stationDefenders(state);
  const lvl = Math.max(1, F.stationLevel(state));
  const guard = { name: 'Stationswache', capital: { level: lvl }, ships: [...SHIPS.starter, 'frigate'].map((cls) => ({ cls, level: lvl })) };
  let fleet = guard;
  let owners = [];
  let lead = null;
  let used = [];
  if (cs.length) {
    const w = SG.wing(state, cs.map((c) => c.id), 'defend');
    // Die Kreuzer kämpfen vorne; ist die feste Stationswache stärker, hält sie die Linie (Kreuzer bleiben unversehrt)
    if (fleetPower(w.fleet) >= fleetPower(guard)) { fleet = w.fleet; owners = w.owners; lead = w.lead; used = cs; }
  }
  const list = [];
  const foc = FL.stationFocus(state);
  let up = Math.max(0, (SG.SIEGE.towers[lvl] ?? 1) + foc.towers);
  list.push({ id: 'towers', good: true, icon: '🗼', name: 'Stationsabwehr', text: `Geschütztürme: +${up} Stufen${foc.towers ? ` (${foc.icon} ${foc.name} ${foc.towers > 0 ? '+' : ''}${foc.towers})` : ''}`, levels: up });
  if (stationHurt(state)) { up -= RAID.hurtLevels; list.push({ id: 'hurt', good: false, icon: '🔧', name: 'Station beschädigt', text: `Türme geschwächt: -${RAID.hurtLevels} Stufe (Reparatur im Lager)`, levels: -RAID.hurtLevels }); }
  if (alarm) { up += RAID.alarmLevels; list.push({ id: 'alarm', good: true, icon: '📯', name: 'Alarm', text: `Alle auf Gefechtsstation: +${RAID.alarmLevels} Stufe`, levels: RAID.alarmLevels }); }
  const m = SG.morale(state);
  if (m !== 0) { up += m; list.push({ id: 'morale', good: m > 0, icon: m > 0 ? '🔥' : '💤', name: m > 0 ? 'Siegesmoral' : 'Gedrückte Moral', text: `${m > 0 ? '+' : ''}${m} Stufen`, levels: m }); }
  if (!used.length) list.push({ id: 'empty', good: false, icon: '⚓', name: 'Nur Stationswache', text: 'Flaggschiff und Kreuzer im Dock (frei, repariert, Kreuzer mit Crew, nicht stationiert) verstärken die Abwehr.', levels: 0 });
  const lift = (f, d) => ({ ...f, capital: { ...f.capital, level: Math.max(1, (f.capital?.level ?? 1) + d) }, ships: f.ships.map((s) => ({ ...s, level: Math.max(1, s.level + d) })) });
  // base = Verband ohne Stufen-Boni (für den Online-Schnappschuss: Angreifer rechnen Türme selbst dazu)
  return { fleet: lift(fleet, up), base: fleet, owners, lead, list, defenders: used };
}

/**
 * Angreifer einer Quelle. Rivalen: später echte Spieler-Schnappschüsse hier einsetzen
 * (rivalFleet(state, rid) durch die Angriffsflotte des Spielers ersetzen), alles andere bleibt.
 */
export function raidAttacker(state, inc) {
  const lvl = Math.max(1, F.stationLevel(state));
  if (inc.src === 'rival') {
    return SG.rivalFleet(state, inc.rid, RAID.rivalScale); // Rivalen schicken nur einen Teil ihrer Flotte
  }
  return FL.factionFleet(inc.faction, lvl, inc.src === 'purge' ? 1 : 0);
}

/** Vorschau für die Anzeige: Kräfte, Boni, Siegchance der Verteidigung. */
export function raidPreview(state, inc = raidIncoming(state)) {
  if (!inc) return null;
  const d = defenseSide(state, inc.alarm);
  const att = raidAttacker(state, inc);
  const dp = fleetPower(pvpFleet(d.fleet));
  const ap = fleetPower(pvpFleet(att));
  const hp = W.underdogFactor(ap, dp);
  let w = 0;
  const n = 10;
  for (let i = 0; i < n; i++) if (simulateBattle(pvpFleet(d.fleet), pvpFleet(att), raidSeed(state, inc, i + 1), { hpA: hp }).winner === 'a') w++;
  return { defense: d, attacker: att, defPower: dp, atkPower: ap, hp, chance: w / n };
}

function raidSeed(state, inc, salt = 0) {
  let h = 2166136261 ^ Math.floor(inc.arrive);
  for (const ch of `${inc.id}:${inc.src}:${salt}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

// ---------- Alarm und Reparatur ----------

export const canAlarm = (state) => !!raidIncoming(state) && !raidIncoming(state).alarm;
export function raidAlarm(state) {
  if (!canAlarm(state)) return state;
  const raid = getRaid(state);
  const war = { ...state.war, log: [`📯 Alarm auf der Station: Verteidiger +${RAID.alarmLevels} Stufe.`, ...(state.war.log ?? [])].slice(0, 12) };
  return withRaid({ ...state, war }, { ...raid, inc: { ...raid.inc, alarm: true } });
}

export const stationRepairCost = (state) => Math.max(1, Math.round(F.stationFullCost(state) * RAID.repairShare));
export const canRepairStation = (state) => stationHurt(state) && state.credits >= stationRepairCost(state);
export function repairStation(state) {
  if (!canRepairStation(state)) return state;
  const { hurt, ...st } = state.fleet.station;
  return { ...state, credits: state.credits - stationRepairCost(state), fleet: { ...state.fleet, station: st } };
}

// ---------- Auflösung ----------

function bountyOf(state, inc, ap, dp) {
  const lvl = inc.src === 'rival' ? SG.rivalDef(inc.rid).level : 1;
  const base = Math.max(1, frontierReward(state)) * SG.SIEGE.lootKills * lvl * W.lootFactor(ap, dp);
  return Math.round(base * RAID.bountyShare);
}

/** Der Angriff trifft ein: Raumschlacht an der Station. Gibt den neuen Zustand zurück. */
export function resolveRaid(state) {
  const raid = getRaid(state);
  const inc = raid.inc;
  if (!inc) return state;
  const now = warTime(state);
  const pv = raidPreview(state, inc);
  const d = pv.defense;
  const seed = raidSeed(state, inc, 0);
  const res = simulateBattle(pvpFleet(d.fleet), pvpFleet(pv.attacker), seed, { hpA: pv.hp });
  const won = res.winner === 'a';
  // Verluste der Verteidiger in die Reparatur der Kreuzer
  const hit = new Set(res.lost.a);
  const dmg = (c) => {
    if (!d.defenders.some((x) => x.id === c.id)) return c;
    const escorts = FL.escortsOf(c).map((e) => ({ ...e }));
    let cap = c.repair;
    d.owners.forEach((o, i) => {
      if (o.cid !== c.id || !hit.has(i)) return;
      if (o.escort === 'capital') cap = now + SHIPS.repair.capital * FL.repairMult(state);
      else escorts[o.escort].repair = now + SHIPS.repair.escort * FL.repairMult(state);
    });
    if (hit.has('capital') && c.id === d.lead) cap = now + SHIPS.repair.capital * FL.repairMult(state);
    return { ...c, repair: cap, escorts };
  };
  const cruisers = FL.getCruisers(state).map(dmg);
  let flag = state.fleet.flag;
  if (FL.hasFlagship(state) && d.defenders.some((x) => x.id === FL.FLAG_ID)) {
    const { id, flag: f, name, crew, ...rest } = dmg(FL.getFlagship(state));
    flag = rest;
  }
  let credits = state.credits;
  let station = state.fleet.station;
  let line;
  const bounty = bountyOf(state, inc, pv.atkPower, pv.defPower);
  if (won) {
    credits += bounty;
    line = `✅ ${inc.name} bei der Station abgewehrt! +${bounty} Credits Beute.`;
  } else {
    const plunder = Math.min(Math.round(credits * RAID.plunder), bounty * 2);
    credits -= plunder;
    station = { ...station, hurt: now + RAID.hurt };
    line = `💥 ${inc.name} hat die Station getroffen: ${plunder} Credits geplündert, Station ${Math.round(RAID.hurt / 3600)} h beschädigt (Reparatur im Lager).`;
  }
  const rep = { id: `${Math.floor(now)}-raid-${inc.id}`, t: now, kind: 'raid', station: 'a', cid: d.lead, pid: null, seed, a: pvpFleet(d.fleet), b: pvpFleet(pv.attacker), opts: { hpA: pv.hp }, won, aName: d.fleet.name, bName: inc.name, focus: FL.stationFocusId(state) };
  const war = { ...state.war, log: [line, ...(state.war.log ?? [])].slice(0, 12), spaceLog: [rep, ...(state.war.spaceLog ?? [])].slice(0, 6) };
  record(war, { kind: won ? 'station-held' : 'station-hit', name: inc.name, src: inc.src, replay: { type: 'space', a: rep.a, b: rep.b, seed, won, aName: rep.aName, bName: rep.bName, opts: rep.opts, station: 'a', focus: rep.focus } });
  const siege0 = SG.getSiege(state);
  const mor = SG.morale(state);
  const m2 = Math.max(-SG.SIEGE.moraleMax, Math.min(SG.SIEGE.moraleMax, mor + (won ? 1 : -1)));
  const history = [{ t: now, src: inc.src, name: inc.name, won }, ...(raid.history ?? [])].slice(0, RAID.keepHistory);
  const next = {
    ...state,
    credits,
    war,
    fleet: { ...state.fleet, cruisers, station, ...(flag ? { flag } : {}) },
    siege: { ...siege0, morale: { v: m2, until: now + SG.SIEGE.moraleTime }, raid: { ...raid, inc: null, lastEnd: now, history } },
  };
  return next;
}

// ---------- Auswahl und Zeitlauf ----------

function pickSource(state, rng) {
  const out = [];
  const pvp = pvpOpen(state);
  // Nur Stellvertreter würfeln Angriffe: echte Spieler greifen selbst an (Ereignis über online.js, applyPlayerAttack)
  const ghosts = SG.RIVALS.filter((r) => !r.real);
  if (pvp) for (const r of ghosts) if (!SG.rivalDown(state, r.id) && SG.stationReach(state, r.id)) out.push({ src: 'rival', rid: r.id, name: `${r.name}`, icon: r.icon, w: RAID.weights.rival / SG.GHOSTS.length });
  if (!calmOn(state)) {
    const fac = RAID.eventFactions[Math.floor(rng() * RAID.eventFactions.length)];
    out.push({ src: 'event', faction: fac, name: FL.factionFleet(fac, 1).name, icon: '☠️', w: RAID.weights.event });
  }
  if (phaseAt(state).id === 'omens') out.push({ src: 'purge', faction: 'purge', name: FL.factionFleet('purge', 1).name, icon: '👾', w: RAID.weights.purge });
  const total = out.reduce((n, o) => n + o.w, 0);
  if (!total) return null;
  let x = rng() * total;
  for (const o of out) { x -= o.w; if (x <= 0) return o; }
  return out.at(-1);
}

/** Zeitschritt (aus war.advanceWar): Angriffe würfeln, anfliegen lassen, am Ziel austragen. events.raid = Anflug, events.raidResult = Ergebnis. */
export function advanceRaids(state, dt, rng = Math.random, events = {}) {
  if (!state.war?.joined || !F.hasStation(state)) return state;
  let s = state;
  let raid = getRaid(s);
  const now = warTime(s);
  if (raid.inc && raid.inc.arrive <= now) {
    s = resolveRaid(s);
    events.raidResult = { won: SG.getSiege(s).raid.history[0]?.won };
    raid = getRaid(s);
  }
  raid.day = { ...raid.day, left: raid.day.left - dt };
  if (raid.day.left <= 0) raid.day = { left: 24 * 3600, count: 0 };
  raid.clock -= dt;
  let guard = 0;
  while (raid.clock <= 0 && guard++ < 12) {
    const fireTime = now + raid.clock;
    raid.clock += RAID.interval;
    if (raid.inc || !F.stationActive(s) || raid.day.count >= RAID.dayCap || fireTime - raid.lastEnd < RAID.gap) continue;
    if (rng() >= RAID.chance) continue;
    const src = pickSource(s, rng);
    if (!src) continue;
    const travel = RAID.travel[0] + rng() * (RAID.travel[1] - RAID.travel[0]);
    raid.seq += 1;
    const inc = { id: raid.seq, src: src.src, rid: src.rid, faction: src.faction, name: src.name, icon: src.icon, from: fireTime, arrive: fireTime + travel, alarm: false };
    // 70-%-Regel: ein viel zu starker Angreifer kommt nicht (Schutz schwacher Spieler)
    const d = defenseSide(s);
    if (!W.canTargetPlayer(fleetPower(pvpFleet(raidAttacker(s, inc))), fleetPower(pvpFleet(d.fleet)))) continue;
    raid.day = { ...raid.day, count: raid.day.count + 1 };
    raid.inc = inc;
    s = withRaid(s, raid);
    if (inc.arrive > now) {
      events.raid = { id: inc.id, eta: inc.arrive - now, name: inc.name };
      const war = { ...s.war, log: [`🚨 ${inc.icon} ${inc.name} greifen die Station an! Ankunft in ${Math.max(1, Math.round((inc.arrive - now) / 60))} Min. Alarm geben?`, ...(s.war.log ?? [])].slice(0, 12) };
      s = { ...s, war };
      break;
    }
    // Offline eingetroffen: sofort austragen
    s = resolveRaid(s);
    events.raidResult = { won: SG.getSiege(s).raid.history[0]?.won };
    raid = getRaid(s);
    raid.lastEnd = Math.max(raid.lastEnd, fireTime);
  }
  return withRaid(s, raid);
}

// ---------- Angriffe echter Spieler (online.js) ----------

/**
 * Der Angreifer hat die Schlacht auf seinem Gerät ausgetragen (deterministisch aus Flotten + Seed) und meldet das Ergebnis.
 * Der Verteidiger prüft es nach: Die Schlacht muss mit denselben Daten genauso ausgehen, die angegriffene Flotte darf nicht
 * künstlich schwach sein, die Fairness-Regeln (70 %) müssen stimmen. Plünderung und Schaden rechnet der Verteidiger selbst
 * (gedeckelt wie bei jedem Angriff), ein manipuliertes Ereignis kann also höchstens einen normalen Angriff vortäuschen.
 * ev = { id, aName, aIcon, won (Angreifer siegte), seed, a, b, hpB, atkPower, defPower }
 * Gibt { state, ok, won (du hast gehalten) } zurück. ok = false: Ereignis verworfen (nichts passiert).
 */
export function checkPlayerAttack(state, ev) {
  if (!ev || !ev.a?.ships || !ev.b?.ships || !Number.isFinite(ev.seed)) return 'unvollständig';
  if (!(ev.hpB >= 1 && ev.hpB <= 3)) return 'Underdog-Schutz verändert';
  const res = simulateBattle(ev.a, ev.b, ev.seed, { hpB: ev.hpB });
  if ((res.winner === 'a') !== !!ev.won) return 'Ergebnis passt nicht zur Schlacht';
  if (ev.dg && ev.dg !== battleDigest(res)) return 'Schlacht rechnet anders (Spielversion?)';
  const mine = fleetPower(pvpFleet(defenseSide(state).fleet));
  if (fleetPower(ev.b) < mine * 0.6) return 'Verteidigung zu schwach angesetzt';
  if (!W.canTargetPlayer(ev.atkPower ?? 0, ev.defPower ?? 0)) return '70-%-Regel verletzt';
  return null;
}

export function applyPlayerAttack(state, ev) {
  const siege0 = SG.getSiege(state);
  const seen = siege0.seenAttacks ?? [];
  if (seen.includes(ev?.id)) return { state, ok: false, reason: 'schon verbucht' };
  const mark = (s) => ({ ...s, siege: { ...SG.getSiege(s), seenAttacks: [ev?.id, ...seen].slice(0, 30) } });
  if (!state.war?.joined || !F.hasStation(state)) return { state: mark(state), ok: false, reason: 'keine Station' };
  const bad = checkPlayerAttack(state, ev);
  if (bad) return { state: mark(state), ok: false, reason: bad };
  const now = warTime(state);
  const held = !ev.won;
  const name = String(ev.aName ?? 'Eine Kompanie').slice(0, 40);
  const bounty = bountyOf(state, { src: 'player' }, ev.atkPower, ev.defPower);
  let credits = state.credits;
  let station = state.fleet.station;
  let line;
  if (held) {
    credits += bounty;
    line = `✅ Angriff von ${name} an der Station abgewehrt! +${bounty} Credits Beute.`;
  } else {
    const plunder = Math.min(Math.round(credits * RAID.plunder), bounty * 2);
    credits -= plunder;
    station = { ...station, hurt: now + RAID.hurt };
    line = `💥 ${name} hat die Station getroffen: ${plunder} Credits geplündert, Station ${Math.round(RAID.hurt / 3600)} h beschädigt (Reparatur im Lager).`;
  }
  const rep = { id: `${Math.floor(now)}-pvp-${ev.id}`, t: now, kind: 'raid', station: 'b', cid: null, pid: null, seed: ev.seed, a: ev.a, b: ev.b, opts: { hpB: ev.hpB }, won: ev.won, aName: name, bName: 'Deine Station', focus: FL.stationFocusId(state) };
  const war = { ...state.war, log: [line, ...(state.war.log ?? [])].slice(0, 12), spaceLog: [rep, ...(state.war.spaceLog ?? [])].slice(0, 6) };
  record(war, { kind: held ? 'station-held' : 'station-hit', name, src: 'player', replay: { type: 'space', a: ev.a, b: ev.b, seed: ev.seed, won: ev.won, aName: name, bName: 'Deine Station', opts: rep.opts, station: 'b', focus: rep.focus } });
  const raid = getRaid(state);
  const mor = SG.morale(state);
  const m2 = Math.max(-SG.SIEGE.moraleMax, Math.min(SG.SIEGE.moraleMax, mor + (held ? 1 : -1)));
  const history = [{ t: now, src: 'player', name, won: held }, ...(raid.history ?? [])].slice(0, RAID.keepHistory);
  const next = {
    ...state,
    credits,
    war,
    fleet: { ...state.fleet, station },
    siege: { ...siege0, seenAttacks: [ev.id, ...seen].slice(0, 30), morale: { v: m2, until: now + SG.SIEGE.moraleTime }, raid: { ...raid, lastEnd: now, day: { ...raid.day, count: raid.day.count + 1 }, history } },
  };
  return { state: next, ok: true, won: held };
}
