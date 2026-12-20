// Koordinierte Flottenangriffe auf Stationen anderer Spieler ("Rivalen") und Rückzug nach verlorenen Schlachten.
//
// Mitspieler gibt es noch nicht online. Die Rivalen sind Stellvertreter (Geisterflotten mit eigener Station), deren Stärke
// sich an deiner Flotte orientiert (RIVALS[].mult). Das Datenformat (Station, Verteidigungsflotte) ist dasselbe, das später
// echte Spieler-Schnappschüsse liefern: siegeTarget(state, rid) ersetzen, der Rest bleibt.
//
// state.siege = { rivals: { [rid]: { down, alert } }, morale: { v, until }, wins }   (Zeiten in Kriegszeit)
//   down   Kriegszeit, bis die Station des Rivalen wieder steht (nach Niederlage: Wrack auf der Karte)
//   alert  Kriegszeit, bis die Station nach einem Angriff in Alarmbereitschaft ist
// Kreuzer: c.op = { kind: 'siege', rid, group, planet, left, total } beim Anflug,
//          c.op = { kind: 'retreat', planet, left, total, losses } beim Rückflug zur Station.
import { FLEET as SHIPS, SHIP_CLASSES, focusDef } from './shipData.js';
import { simulateBattle, fleetPower, fleetLevel, composition, pvpFleet, battleDigest } from './spaceBattle.js';
import * as FL from './flotilla.js';
import * as F from './fleet.js';
import * as W from './war.js';
import { frontierReward } from './engine.js';
import { SECTOR } from './warData.js';
import { pvpOpen } from './season.js';
import { record } from './chronicle.js';

export const SIEGE = {
  minCruisers: 2, // koordinierter Angriff braucht mindestens zwei Kreuzer
  time: 10 * 60, // Anflug im Stationssystem
  farTime: 6 * 60, // zusätzlich in ein Nachbarsystem
  down: 12 * 3600, // so lange liegt die Station des Verlierers als Wrack
  alert: 2 * 3600, // Alarmbereitschaft nach einem Angriff
  coord: 1, // Stufen je zusätzlichem Kreuzer (Koordinierter Schlag)
  coordMax: 2,
  mixed: 1, // Mischverband (mind. drei Schiffsklassen)
  far: 1, // Fernflug: Nachbarsystem kostet Stufen
  alertLevels: 1,
  towers: { 1: 1, 2: 2, 3: 3 }, // Geschütztürme der Rivalenstation je Stufe
  moraleMax: 2,
  moraleTime: 3600,
  supplyRepair: 0.5, // Nachschub: Reparaturzeit x0,5 (Station ab Stufe 2)
  supplyLevel: 2,
  lootKills: 120, // Beute: so viele Kills der vordersten Zone je Stationsstufe
  chanceSims: 12,
};

/** Stellvertreter-Rivalen (Geisterflotten). Bleiben als Ersatz, solange online wenige echte Spieler da sind. */
export const GHOSTS = [
  { id: 'r1', name: 'Nachtfalken', icon: '🦅', pid: 'w2', level: 1, mult: 1.0, ships: ['fighter', 'frigate', 'destroyer', 'fighter'], look: 'falcon', focus: 'yard' },
  { id: 'r2', name: 'Graue Lanzen', icon: '🔱', pid: 'w5', level: 2, mult: 1.7, ships: ['destroyer', 'bomber', 'frigate', 'fighter', 'destroyer'], look: 'lance', focus: 'fort' },
  { id: 'r3', name: 'Orion-Syndikat', icon: '🌠', pid: 'w6', level: 3, mult: 2.6, ships: ['bomber', 'destroyer', 'fighter', 'frigate', 'bomber', 'destroyer'], look: 'orion', focus: 'command' },
  // Neue Systeme (galaxyGen.js): Zwischenstufen, damit kleine und mittlere Flotten passende Ziele finden
  { id: 'r4', name: 'Rostkorsaren', icon: '☠️', pid: 's5a', level: 1, mult: 0.6, ships: ['fighter', 'frigate', 'fighter'], look: 'falcon', focus: 'yard' },
  { id: 'r5', name: 'Sporenklan', icon: '🍄', pid: 's6b', level: 1, mult: 0.8, ships: ['fighter', 'fighter', 'bomber', 'frigate'], look: 'orion', focus: 'command' },
  { id: 'r6', name: 'Eisenfaust', icon: '✊', pid: 's7a', level: 2, mult: 1.2, ships: ['destroyer', 'frigate', 'bomber', 'destroyer'], look: 'lance', focus: 'fort' },
  { id: 'r8', name: 'Corvane-Garde', icon: '🦾', pid: 's8b', level: 3, mult: 4.5, ships: ['destroyer', 'bomber', 'frigate', 'fighter', 'destroyer', 'bomber'], look: 'lance', focus: 'command' },
  { id: 'r7', name: 'Kobalt-Kartell', icon: '💠', pid: 's9a', level: 2, mult: 2.1, ships: ['bomber', 'fighter', 'destroyer', 'frigate', 'bomber'], look: 'orion', focus: 'yard' },
];
/**
 * Aktuelle Rivalen: echte Spieler (online.js, real: true, fleet = Verteidigung aus ihrem Schnappschuss) plus
 * Stellvertreter als Ersatz. Wird an Ort und Stelle getauscht (setRivals), damit alle Importe aktuell bleiben.
 */
export const RIVALS = [...GHOSTS];
const KNOWN = new Map(GHOSTS.map((r) => [r.id, r]));
/** Rivalenliste tauschen (online.js). Bekannte Rivalen bleiben auffindbar, damit laufende Angriffe sie noch kennen. */
export function setRivals(list) {
  RIVALS.splice(0, RIVALS.length, ...list);
  for (const r of list) KNOWN.set(r.id, r);
}
export const rivalDef = (rid) => RIVALS.find((r) => r.id === rid) ?? KNOWN.get(rid);
const planetDef = (pid) => SECTOR.planets.find((p) => p.id === pid);
export const rivalSystem = (r) => planetDef(r.pid)?.system;

const warTime = (state) => state.war?.time ?? 0;
export const getSiege = (state) => state.siege ?? { rivals: {}, morale: { v: 0, until: 0 }, wins: 0 };

// ---------- Rivalen ----------

/** Vergleichsstärke: die stärksten (bis zu drei) Kreuzer, ohne Rücksicht auf Reparaturen. */
function refPower(state) {
  const list = FL.getCruisers(state).map((c) => fleetPower({ capital: { level: FL.cruiserLevel(c) }, ships: FL.escortsOf(c) })).sort((a, b) => b - a);
  const n = Math.max(2, Math.min(3, list.length));
  const base = fleetPower({ capital: { level: 1 }, ships: SHIPS.starter.map((cls) => ({ cls, level: 1 })) });
  let sum = 0;
  for (let i = 0; i < n; i++) sum += list[i] ?? base;
  return sum;
}

/** Verteidigungsflotte der Rivalen-Station (ohne Boni): Stufe so gewählt, dass die Kraft mult x deiner Vergleichsstärke trifft. */
export function rivalFleet(state, rid, scale = 1) {
  const r = rivalDef(rid);
  // Echter Spieler: seine veröffentlichte Verteidigung (Stationswache oder Kreuzerverband), unverändert
  if (r.fleet) return { ...r.fleet, name: r.name, look: r.look };
  const target = r.mult * scale * refPower(state);
  let best = null;
  for (let L = 1; L <= SHIPS.maxLevel; L++) {
    const f = { name: r.name, look: r.look, capital: { level: L }, ships: r.ships.map((cls) => ({ cls, level: L })) };
    const d = Math.abs(fleetPower(f) - target);
    if (!best || d < best.d) best = { f, d };
  }
  return best.f;
}

/** Echter Spieler, der gerade unter Schutz steht (Schonzeit nach einem Angriff, Neuling). */
export const rivalShielded = (rid, now = Date.now()) => (rivalDef(rid)?.shieldUntil ?? 0) > now;
export const rivalStatus = (state, rid) => getSiege(state).rivals?.[rid] ?? {};
export const rivalDown = (state, rid) => (rivalStatus(state, rid).down ?? 0) > warTime(state);
export const rivalAlert = (state, rid) => (rivalStatus(state, rid).alert ?? 0) > warTime(state);
export const morale = (state) => {
  const m = getSiege(state).morale;
  return m && m.until > warTime(state) ? m.v : 0;
};

// ---------- Vorschau und Auswahl ----------

const attackerCruisers = (state, cids) => [...new Set(cids)].map((id) => FL.findCruiser(state, id)).filter(Boolean);

export const stationReach = (state, rid) => F.stationRange(state).includes(rivalSystem(rivalDef(rid)));
const farAway = (state, rid) => rivalSystem(rivalDef(rid)) !== F.stationSystem(state);

/** Warum dieser Kreuzer nicht mitkann (null = kann). */
export function cruiserBlock(state, c) {
  if (!c) return 'unbekannt';
  if (c.op) return 'unterwegs';
  if (FL.isFlagship(c) && FL.flagshipBusy(state)) return 'am Boden im Einsatz';
  if (FL.cruiserPost(state, c)) return 'stationiert';
  if (!F.cruiserManned(state, c)) return 'ohne Crew';
  if (!FL.cruiserReady(state, c)) return 'in Reparatur';
  return null;
}

/** Kreuzer, die für einen koordinierten Angriff bereitstehen. */
export const readyCruisers = (state) => [FL.getFlagship(state), ...FL.getCruisers(state)].filter((c) => c && !cruiserBlock(state, c));

/** Boni und Mali eines Angriffs: Stufen für Angreifer (atk) und Verteidiger (def), Lebensfaktor des Verteidigers, Liste für die Anzeige. */
export function siegeMods(state, rid, cids) {
  const r = rivalDef(rid);
  const cs = attackerCruisers(state, cids);
  const list = [];
  let atk = 0;
  let def = 0;
  if (cs.length >= 2) {
    const v = Math.min(SIEGE.coordMax, (cs.length - 1) * SIEGE.coord);
    atk += v;
    list.push({ id: 'coord', good: true, icon: '🎯', name: 'Koordinierter Schlag', text: `${cs.length} Kreuzer greifen gleichzeitig an: +${v} Stufen`, levels: v });
  }
  const classes = new Set(cs.flatMap((c) => FL.escortsOf(c).map((e) => e.cls)));
  if (classes.size >= 3) {
    atk += SIEGE.mixed;
    list.push({ id: 'mixed', good: true, icon: '🧩', name: 'Mischverband', text: `${classes.size} Schiffsklassen, der Gegner kann nicht alle kontern: +${SIEGE.mixed} Stufe`, levels: SIEGE.mixed });
  }
  if (F.stationLevel(state) >= SIEGE.supplyLevel) list.push({ id: 'supply', good: true, icon: '📦', name: 'Nachschub', text: `Station Stufe ${SIEGE.supplyLevel}+: Schäden sind in der halben Zeit repariert`, levels: 0 });
  const m = morale(state);
  if (m !== 0) {
    atk += m;
    list.push({ id: 'morale', good: m > 0, icon: m > 0 ? '🔥' : '💤', name: m > 0 ? 'Siegesmoral' : 'Gedrückte Moral', text: `${m > 0 ? 'Zuletzt gesiegt' : 'Zuletzt verloren'}: ${m > 0 ? '+' : ''}${m} Stufen (1 h)`, levels: m });
  }
  if (farAway(state, rid)) {
    atk -= SIEGE.far;
    list.push({ id: 'far', good: false, icon: '⛽', name: 'Fernflug', text: `Rivale im Nachbarsystem: -${SIEGE.far} Stufe, ${Math.round(SIEGE.farTime / 60)} Min. länger unterwegs`, levels: -SIEGE.far });
  }
  const rfoc = focusDef(r.focus);
  const t = Math.max(0, (SIEGE.towers[r.level] ?? 1) + rfoc.towers);
  def += t;
  list.push({ id: 'towers', good: false, icon: '🗼', name: 'Stationsabwehr', text: `Geschütztürme der Station: +${t} Stufen für den Verteidiger${rfoc.towers ? ` (${rfoc.icon} ${rfoc.name})` : ''}`, levels: -t });
  if (r.bonus) {
    def += r.bonus;
    list.push({ id: 'state', good: r.bonus < 0, icon: r.bonus < 0 ? '🔧' : '🔥', name: r.bonus < 0 ? 'Station angeschlagen' : 'Siegesmoral', text: `Zustand der Station: ${r.bonus > 0 ? '+' : ''}${r.bonus} Stufen für den Verteidiger`, levels: -r.bonus });
  }
  if (rivalAlert(state, rid)) {
    def += SIEGE.alertLevels;
    list.push({ id: 'alert', good: false, icon: '🚨', name: 'Alarmbereitschaft', text: `Kürzlich angegriffen: +${SIEGE.alertLevels} Stufe für den Verteidiger`, levels: -SIEGE.alertLevels });
  }
  // Fairness: Underdog-Schutz (mehr Rumpf für den Schwächeren) und PvP-Deckel (hohe Stufen zählen halb)
  const atkPower = cs.reduce((n, c) => n + fleetPower(FL.cruiserFleet(state, c, 'assault')), 0);
  const defPower = fleetPower(rivalFleet(state, rid));
  const hp = W.underdogFactor(atkPower, defPower);
  if (hp > 1) list.push({ id: 'underdog', good: false, icon: '🛡️', name: 'Underdog-Schutz', text: `Du bist deutlich stärker: Rumpf des Rivalen +${Math.round((hp - 1) * 100)} %, weniger Beute`, levels: 0 });
  return { atk, def, hp, list, atkPower, defPower };
}

const lift = (fleet, d) => ({ ...fleet, capital: { ...fleet.capital, level: Math.max(1, (fleet.capital?.level ?? 1) + d) }, ships: fleet.ships.map((s) => ({ ...s, level: Math.max(1, s.level + d) })) });
function seedOf(state, rid, salt) {
  let h = 2166136261 ^ Math.floor(warTime(state));
  for (const ch of `${rid}:${salt}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/**
 * Der koordinierte Verband: stärkster Kreuzer führt, alle Begleitschiffe fliegen mit, die übrigen Kreuzer kämpfen als
 * Großkampfschiffe an der Seite. owners[i] sagt, wem Schiff i der Kampfflotte gehört (für Schäden): { cid, escort } mit
 * escort = Platz im Kreuzer oder 'capital'.
 */
export function wing(state, cids, ctx = 'assault') {
  const cs = attackerCruisers(state, cids).sort((a, b) => fleetPower(FL.cruiserFleet(state, b, ctx)) - fleetPower(FL.cruiserFleet(state, a, ctx)));
  const now = warTime(state);
  const ships = [];
  const owners = [];
  cs.forEach((c, k) => {
    if (k > 0) { ships.push({ cls: 'capital', ...FL.cruiserFleet(state, c, ctx).capital }); owners.push({ cid: c.id, escort: 'capital' }); }
  });
  for (const c of cs) {
    FL.escortsOf(c).forEach((e, i) => {
      if (e.repair && e.repair > now) return;
      ships.push({ cls: e.cls, level: e.level });
      owners.push({ cid: c.id, escort: i });
    });
  }
  const lead = cs[0];
  return { fleet: { name: 'Koordinierter Verband', capital: lead ? FL.cruiserFleet(state, lead, ctx).capital : { level: 1 }, ships }, owners, lead: lead?.id };
}

/** Eine Schlacht des ganzen Verbands gegen die Station. Gibt { won, res, mine, foe, owners, mods } zurück. `salt` verändert nur den Zufall. */
export function simulateSiege(state, rid, cids, salt = 0) {
  const mods = siegeMods(state, rid, cids);
  const w = wing(state, cids);
  const mine = lift(w.fleet, mods.atk);
  const foe = lift(rivalFleet(state, rid), mods.def);
  const res = simulateBattle(pvpFleet(mine), pvpFleet(foe), seedOf(state, rid, salt), { hpB: mods.hp });
  return { won: res.winner === 'a', res, mine, foe, owners: w.owners, lead: w.lead, mods };
}

/** Siegchance des koordinierten Angriffs (Mittel über mehrere Würfe). */
export function siegeChance(state, rid, cids) {
  let w = 0;
  for (let i = 0; i < SIEGE.chanceSims; i++) if (simulateSiege(state, rid, cids, i + 1).won) w++;
  return w / SIEGE.chanceSims;
}

export const siegeLoot = (state, rid, atkPower, defPower) =>
  Math.round(Math.max(1, frontierReward(state)) * SIEGE.lootKills * rivalDef(rid).level * W.lootFactor(atkPower, defPower));

export const siegeTravel = (state, rid) => SIEGE.time + (farAway(state, rid) ? SIEGE.farTime : 0);

/** Alles zur Anzeige vor dem Start. reason = warum der Angriff gerade nicht geht (null = bereit). */
export function siegePreview(state, rid, cids) {
  const mods = siegeMods(state, rid, cids);
  let reason = null;
  const cs = attackerCruisers(state, cids);
  if (!state.war?.joined || !F.stationActive(state)) reason = 'Erst die Station bauen';
  else if (!pvpOpen(state)) reason = 'Spielerkämpfe ruhen (Funkstille und Invasion)';
  else if (rivalDown(state, rid)) reason = 'Station liegt als Wrack, wird gerade neu gebaut';
  else if (rivalShielded(rid)) reason = 'Station steht nach einem Angriff unter Schutz';
  else if (!stationReach(state, rid)) reason = 'Außerhalb der Stationsreichweite';
  else if (cs.length < SIEGE.minCruisers) reason = `Mindestens ${SIEGE.minCruisers} Kreuzer wählen`;
  else if (cs.some((c) => cruiserBlock(state, c))) reason = 'Ein Kreuzer ist nicht bereit';
  else if (!W.canTargetPlayer(mods.atkPower, mods.defPower)) reason = 'Ziel zu schwach (unter 70 % deiner Kraft): geschützt';
  return {
    reason,
    ok: !reason,
    mods,
    chance: reason ? 0 : siegeChance(state, rid, cids),
    loot: siegeLoot(state, rid, mods.atkPower, mods.defPower),
    travel: siegeTravel(state, rid),
  };
}

// ---------- Aktionen ----------

export function canSiege(state, rid, cids) {
  return !!rivalDef(rid) && attackerCruisers(state, cids).length === new Set(cids).size && !siegePreview(state, rid, cids).reason;
}

/** Koordinierten Angriff starten: alle gewählten Kreuzer fliegen gemeinsam an. */
export function startSiege(state, rid, cids) {
  if (!canSiege(state, rid, cids)) return state;
  const r = rivalDef(rid);
  const total = siegeTravel(state, rid);
  const group = `${rid}-${Math.floor(warTime(state))}`;
  const ids = new Set(cids);
  const op = { kind: 'siege', rid, group, planet: r.pid, left: total, total };
  const cruisers = FL.getCruisers(state).map((c) => (ids.has(c.id) ? { ...c, op } : c));
  const flag = ids.has(FL.FLAG_ID) ? { ...(state.fleet.flag ?? {}), op } : state.fleet.flag;
  const war = { ...state.war, log: [`🚀 Koordinierter Angriff: ${ids.size} ${ids.has(FL.FLAG_ID) ? 'Schiffe (mit Flaggschiff)' : 'Kreuzer'} fliegen zur Station der ${r.name} (${planetDef(r.pid)?.name}).`, ...(state.war.log ?? [])].slice(0, 12) };
  return { ...state, war, fleet: { ...state.fleet, cruisers, ...(flag ? { flag } : {}) } };
}

// ---------- Rückzug ----------

/**
 * Kreuzer zieht sich zur Station zurück: Rückflug dauert FLEET.retreat.time (+ Anreise), danach wieder frei.
 * losses: zusätzliche Verluste (Begleitschiffe, selten der Kreuzer selbst) in die Reparatur, mit rng gewürfelt.
 */
export function retreatCruiser(c, now, { pid, extra = 0, losses = false, rng = Math.random, label = null }) {
  const R = SHIPS.retreat;
  const total = R.time + extra;
  let next = { ...c, op: { kind: 'retreat', planet: pid, left: total, total, losses, label } };
  let lost = 0;
  if (losses) {
    const escorts = FL.escortsOf(c).map((e) => {
      if (e.repair && e.repair > now) return e;
      if (rng() < R.lossChance) { lost++; return { ...e, repair: now + SHIPS.repair.escort * R.repairMult }; }
      return e;
    });
    next = { ...next, escorts };
    if (rng() < R.capitalChance && !(c.repair && c.repair > now)) { lost++; next.repair = now + SHIPS.repair.capital * R.repairMult; }
  }
  next.op = { ...next.op, lost };
  return next;
}

// ---------- Auflösung (aus war.advanceWar) ----------

function pushSpace(war, rep) {
  return { ...war, spaceLog: [rep, ...(war.spaceLog ?? [])].slice(0, 6) };
}

/**
 * Löst einen angekommenen koordinierten Angriff auf. cruisers = alle Kreuzer des Zustands (mit ihrem op);
 * gibt { fleet, war, credits, siege } zurück. Nur aufrufen, wenn die ganze Gruppe angekommen ist.
 */
export function resolveSiege(state, war, cruisers, group, rng = Math.random) {
  // Flaggschiff (state.fleet.flag) und Kreuzer werden gleich behandelt: mapUnits wendet fn auf beide an.
  const withFlag = FL.hasFlagship(state);
  const mapUnits = (fleet, fn) => {
    const out = { ...fleet, cruisers: fleet.cruisers.map(fn) };
    if (withFlag) {
      const u = fn({ id: FL.FLAG_ID, flag: true, ...(fleet.flag ?? {}) });
      const { id, flag, name, crew, ...rest } = u;
      out.flag = rest;
    }
    return out;
  };
  const s0 = { ...state, war, fleet: { ...state.fleet, cruisers } };
  const flagUnit = FL.getFlagship(s0);
  const members = [...cruisers, ...(flagUnit ? [flagUnit] : [])].filter((c) => c.op?.kind === 'siege' && c.op.group === group);
  const rid = members[0]?.op.rid;
  const r = rivalDef(rid);
  // Waffen frei: die Schiffe lösen sich aus ihrer Operation, Boni/Mali werden vom Stand beim Eintreffen bestimmt
  const cids = members.map((c) => c.id);
  const free = { ...s0, fleet: mapUnits(s0.fleet, (c) => (cids.includes(c.id) ? { ...c, op: null } : c)) };
  if (!r || rivalDown(free, rid) || rivalShielded(rid)) {
    return { fleet: free.fleet, war: { ...war, log: [`🛰️ Angriff abgebrochen: Station der ${r?.name ?? 'Rivalen'} ist nicht mehr angreifbar.`, ...(war.log ?? [])].slice(0, 12) }, credits: 0, siege: state.siege };
  }
  const sim = simulateSiege(free, rid, cids, 0);
  const now = war.time ?? 0;
  const supply = F.stationLevel(free) >= SIEGE.supplyLevel;
  const rep = (t) => (supply ? t * SIEGE.supplyRepair : t) * FL.repairMult(state);
  // Schäden: jedes verlorene Schiff des Verbands geht in die Reparatur seines Kreuzers (mit Nachschub in der halben Zeit)
  const hit = new Set(sim.res.lost.a);
  const damaged = mapUnits(free.fleet, (c) => {
    if (!cids.includes(c.id)) return c;
    const escorts = FL.escortsOf(c).map((e) => ({ ...e }));
    let cap = c.repair;
    sim.owners.forEach((o, i) => {
      if (o.cid !== c.id || !hit.has(i)) return;
      if (o.escort === 'capital') cap = now + rep(SHIPS.repair.capital);
      else escorts[o.escort].repair = now + rep(SHIPS.repair.escort);
    });
    if (hit.has('capital') && c.id === sim.lead) cap = now + rep(SHIPS.repair.capital);
    return { ...c, op: null, repair: cap, escorts };
  });
  let cur = { ...free, fleet: damaged, war };
  let w = pushSpace(war, { id: `${Math.floor(now)}-${rid}-siege`, t: now, kind: 'siege', station: 'b', cid: sim.lead, pid: r.pid, seed: seedOf(free, rid, 0), a: pvpFleet(sim.mine), b: pvpFleet(sim.foe), opts: { hpB: sim.mods.hp }, won: sim.won, aName: sim.mine.name, bName: r.name, focus: r.focus ?? 'standard' });
  record(w, { kind: sim.won ? 'siege-won' : 'siege-lost', name: r.name, replay: { type: 'space', a: pvpFleet(sim.mine), b: pvpFleet(sim.foe), seed: seedOf(free, rid, 0), won: sim.won, aName: sim.mine.name, bName: r.name, opts: { hpB: sim.mods.hp }, station: 'b', focus: r.focus ?? 'standard' } });
  const siege0 = getSiege(state);
  const mor = morale(state);
  const m2 = Math.max(-SIEGE.moraleMax, Math.min(SIEGE.moraleMax, mor + (sim.won ? 1 : -1)));
  const rivals = { ...siege0.rivals, [rid]: { ...(siege0.rivals?.[rid] ?? {}), alert: now + SIEGE.alert, ...(sim.won ? { down: now + SIEGE.down } : {}) } };
  // Echter Spieler: Ergebnis in den Postausgang, die Online-Schicht meldet es dem Verteidiger (online.js)
  const outbox = r.real
    ? [...(siege0.outbox ?? []), { id: `${Math.floor(now)}-${rid}`, target: r.uid, won: sim.won, seed: seedOf(free, rid, 0), a: pvpFleet(sim.mine), b: pvpFleet(sim.foe), hpB: sim.mods.hp, atkPower: sim.mods.atkPower, defPower: sim.mods.defPower, dg: battleDigest(sim.res), rname: r.name }].slice(-5)
    : siege0.outbox;
  const siege = { ...siege0, rivals, morale: { v: m2, until: now + SIEGE.moraleTime }, wins: (siege0.wins ?? 0) + (sim.won ? 1 : 0), raids: (siege0.raids ?? 0) + 1, ...(outbox ? { outbox } : {}) };
  let credits = 0;
  const names = cids.length;
  if (sim.won) {
    credits = siegeLoot(free, rid, sim.mods.atkPower, sim.mods.defPower);
    w = { ...w, log: [`✅ Station der ${r.name} bei ${planetDef(r.pid)?.name} zerschlagen! +${credits} Credits. Sie liegt ${Math.round(SIEGE.down / 3600)} h als Wrack.`, ...(w.log ?? [])].slice(0, 12) };
  } else {
    // Niederlage: alle Schiffe fliegen mit ihren Verlusten zurück zur Station
    const back = mapUnits(cur.fleet, (c) => (cids.includes(c.id) ? retreatCruiser(c, now, { pid: r.pid, extra: siegeTravel(free, rid) - SIEGE.time, rng }) : c));
    cur = { ...cur, fleet: back };
    w = { ...w, log: [`💥 Angriff auf die Station der ${r.name} gescheitert: ${names} Schiffe ziehen sich mit Verlusten zur Station zurück.`, ...(w.log ?? [])].slice(0, 12) };
  }
  return { fleet: cur.fleet, war: w, credits, siege };
}

// ---------- Karte ----------

/** Alle Marker für die Karte: Flotten (flotilla.js) plus eigene Station, Wrack und Rivalen-Stationen. */
export function mapMarkers(state) {
  const out = FL.mapFleets(state);
  if (F.hasStation(state)) {
    const st = state.fleet.station;
    out.push({ kind: 'station', id: 'st', name: F.STATION_NAME, system: st.system, pid: null, level: F.stationLevel(state), moving: !!st.moving });
  } else {
    const w = F.stationWreck(state);
    if (w?.system) out.push({ kind: 'wreck', id: 'wreck', name: `Wrack von ${F.STATION_NAME}`, system: w.system, pid: null, level: w.level ?? 1 });
  }
  if (state.war?.joined) {
    for (const r of RIVALS) {
      const f = rivalFleet(state, r.id);
      out.push({ kind: rivalDown(state, r.id) ? 'rivalwreck' : 'rival', id: `rv-${r.id}`, rid: r.id, name: `${r.name}-Station`, icon: r.icon, system: rivalSystem(r), pid: r.pid, level: r.level, fleetLevel: fleetLevel(f), power: fleetPower(f), mix: composition(f) });
    }
  }
  return out;
}

export function markersByPlanet(state) {
  const by = {};
  for (const m of mapMarkers(state)) if (m.pid) (by[m.pid] ??= []).push(m);
  return by;
}

export function markersBySystem(state) {
  const by = {};
  for (const m of mapMarkers(state)) {
    if (!m.system) continue;
    const s = (by[m.system] ??= { own: null, guard: null, incoming: null, station: null, wreck: null, rivals: [], count: 0 });
    s.count++;
    if (m.kind === 'rival' || m.kind === 'rivalwreck') s.rivals.push(m);
    else if (!s[m.kind] || m.level > s[m.kind].level) s[m.kind] = m;
  }
  return by;
}

export const MARKER_ICON = { own: '🚢', guard: '🛸', incoming: '🚨', station: '🛰️', wreck: '🔩', rival: '🏴', rivalwreck: '🔩' };
