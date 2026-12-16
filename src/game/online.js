// Echte Mitspieler: Schnappschüsse anderer Spieler (aus Firestore) ersetzen die Stellvertreter.
// Reine Logik ohne Firebase. Die Online-Schicht (src/online/useOnline.js) lädt die Schnappschüsse und ruft setRoster().
//
// Schnappschuss eines Spielers (Firestore players/{uid}, siehe buildSnapshot):
//   { v, name, icon, start, sid, points, power, station: { system, level, focus } | null, def: Flotte | null,
//     bonus, shieldUntil (ms), held: [Planeten-IDs], hist: { [Saison]: { points, bastionHours, donated, scouts, raids } }, seen (ms) }
//
// Was daraus wird:
// - Rivalen (siege.js RIVALS): jeder echte Spieler mit Station wird ein angreifbarer Rivale. Stellvertreter bleiben als Ersatz,
//   solange wenige echte Spieler da sind (je echter Spieler zwei Stellvertreter weniger, die stärksten gehen zuerst).
// - Galaxiegröße (galaxySize.js): Zahl aktiver Spieler, Systeme mit ihren Stationen.
// - Startwelten (startWorld.js): belegte Startwelten (eindeutig über Firestore-Claim, siehe firebase.js claimStart).
// - Ehrentitel (honors.js): echte Werte der vergangenen Saisons, Stellvertreter füllen auf, wenn zu wenige dabei waren.
// - Galaxie-Ergebnis (season.js): Summe der Beitragspunkte aller Spieler der laufenden Saison.
import * as SG from './siege.js';
import * as F from './fleet.js';
import * as FL from './flotilla.js';
import * as S from './season.js';
import { defenseSide, stationHurt } from './stationRaid.js';
import { SECTOR } from './warData.js';
import { setPlayerCountSource, setOccupiedSystemsSource } from './galaxySize.js';
import { setHonorSource, localCompanies, ownStats } from './honors.js';
import { rollStart, setTakenStartsSource } from './startWorld.js';
import { inGrace } from './catchup.js';
import { fleetPower, pvpFleet } from './spaceBattle.js';
import { PLAYER } from './warData.js';

export const ONLINE = {
  activeDays: 7, // so lange zählt ein Spieler als aktiv (Galaxiegröße, Rivale)
  ghostsPerPlayer: 2, // je echtem Rivalen fallen so viele Stellvertreter weg
  ghostDrop: ['r8', 'r3', 'r7', 'r2', 'r6', 'r1', 'r5', 'r4'], // Reihenfolge, in der Stellvertreter gehen (schwache bleiben am längsten)
  shield: 6 * 3600e3, // Schutz nach einem erlittenen Angriff (wie RAID.gap)
  galaxyExp: 0.9, // Galaxie-Schwellen wachsen mit Spielerzahl^galaxyExp (gemeinsam etwas leichter als allein)
  histSeasons: 3, // so viele vergangene Saisons stehen im Schnappschuss (Ehrentitel)
  startStaleDays: 21, // so lange bleibt eine Startwelt nach dem letzten Besuch reserviert
};

const DAY = 24 * 3600e3;
const round = (x) => Math.round(x * 100) / 100;

// ---------- Kompanie-Name ----------

const NAME_A = ['Eisen', 'Asche', 'Sturm', 'Nacht', 'Kobalt', 'Stahl', 'Glut', 'Frost', 'Schatten', 'Donner', 'Rost', 'Nova', 'Grau', 'Blut', 'Stern', 'Orkan'];
const NAME_B = ['wölfe', 'falken', 'lanzen', 'raben', 'klingen', 'hunde', 'garde', 'brecher', 'schakale', 'kobras', 'hammer', 'reiter', 'späher', 'vipern', 'bären', 'drachen'];
const ICONS = ['🐺', '🦅', '🔱', '🐦‍⬛', '⚔️', '🐕', '🛡️', '🔨', '🦊', '🐍', '⚒️', '🏇', '🔭', '🐉', '🐻', '🌩️'];
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Fester Kompanie-Name aus der Konto-ID (keine echten Namen/E-Mails nach außen). */
export function companyFor(uid) {
  const h = hash(uid);
  return { name: `${NAME_A[h % 16]}${NAME_B[(h >>> 4) % 16]}`, icon: ICONS[(h >>> 8) % 16] };
}
/** Eigener Kompanie-Name: selbst gewählt (account.company) oder aus der Konto-ID. */
export function ownCompany(state, uid) {
  const own = S.getAccount(state).company;
  const gen = companyFor(uid ?? 'lokal');
  return { name: cleanName(own?.name) || gen.name, icon: own?.icon || gen.icon };
}
export const cleanName = (n) => String(n ?? '').replace(/[^\p{L}\p{N} \-'.]/gu, '').trim().slice(0, 24);
export const setCompanyName = (state, name) => ({ ...state, account: { ...S.getAccount(state), company: { ...(S.getAccount(state).company ?? {}), name: cleanName(name) } } });

// ---------- Eigener Schnappschuss ----------

const fleetOut = (f) => (f ? { capital: { level: f.capital?.level ?? 1 }, ships: (f.ships ?? []).slice(0, 24).map((s) => ({ cls: String(s.cls), level: Math.max(1, Math.floor(s.level ?? 1)) })) } : null);

/**
 * Was andere Spieler von dir sehen. Nur Spielwerte, keine Konto-Daten. now = echte Zeit (ms).
 * shieldUntil: Schutz nach einem Angriff oder als Neuling in der Schonfrist (Angriffe werden dann abgewiesen).
 */
export function buildSnapshot(state, { uid, now = Date.now() } = {}) {
  const comp = ownCompany(state, uid);
  const s = S.getSeason(state);
  const acc = S.getAccount(state);
  const station = F.hasStation(state) && state.war?.joined ? state.fleet.station : null;
  let def = null;
  let bonus = 0;
  if (station) {
    def = fleetOut(defenseSide(state).base);
    bonus = (stationHurt(state) ? -1 : 0) + SG.morale(state);
  }
  const raid = state.siege?.raid;
  const lastHit = raid?.lastEnd != null && state.war ? now - Math.max(0, (state.war.time ?? 0) - raid.lastEnd) * 1000 : 0;
  const shieldUntil = Math.max(0, inGrace(state) ? S.seasonEnd?.(s.id) ?? 0 : 0, lastHit > 0 ? lastHit + ONLINE.shield : 0);
  const held = state.war?.sector ? Object.entries(state.war.sector).filter(([, v]) => v.claimed && v.hq === PLAYER).map(([k]) => k).slice(0, 80) : [];
  const hist = {};
  for (const a of (acc.seasons ?? []).slice(-ONLINE.histSeasons)) {
    const st = ownStats(state, a.id);
    if (st) hist[a.id] = { points: round(st.points), bastionHours: round(st.bastionHours), donated: Math.round(st.donated), scouts: st.scouts, raids: st.raids };
  }
  return {
    v: 1,
    name: comp.name,
    icon: comp.icon,
    start: acc.start ?? 'k7',
    sid: s.id,
    points: round(s.points ?? 0),
    power: Math.round(def ? fleetPower(def) : 0),
    station: station ? { system: String(station.system), level: Math.max(1, station.level ?? 1), focus: FL.stationFocusId(state) } : null,
    def,
    bonus,
    shieldUntil: Math.round(shieldUntil),
    held,
    hist,
  };
}

/** Grober Vergleich, ob sich ein Neu-Veröffentlichen lohnt (Schreibzugriffe sparen). */
export const snapshotKey = (snap) => JSON.stringify({ ...snap, points: Math.floor(snap.points / 5), power: Math.round(snap.power / 50) });

// ---------- Rivalen aus Schnappschüssen ----------

const firstPlanetIn = (system) => SECTOR.planets.find((p) => p.system === system)?.id ?? null;

/** Ein echter Spieler als Rivale (gleiches Format wie die Stellvertreter in siege.js). null = nicht angreifbar (keine Station). */
export function rivalFromSnapshot(p) {
  if (!p?.uid || !p.station?.system || !p.def?.ships?.length) return null;
  const pid = (p.held ?? []).find((id) => SECTOR.planets.find((x) => x.id === id)?.system === p.station.system) ?? firstPlanetIn(p.station.system);
  if (!pid) return null;
  const look = ['falcon', 'lance', 'orion'][hash(p.uid) % 3];
  return {
    id: `p-${p.uid.slice(0, 12)}`,
    uid: p.uid,
    real: true,
    name: cleanName(p.name) || companyFor(p.uid).name,
    icon: p.icon || companyFor(p.uid).icon,
    pid,
    level: Math.max(1, Math.min(3, p.station.level ?? 1)),
    focus: p.station.focus ?? 'standard',
    look,
    bonus: Math.max(-1, Math.min(SG.SIEGE.moraleMax, Math.round(p.bonus ?? 0))),
    shieldUntil: p.shieldUntil ?? 0,
    fleet: { capital: { level: p.def.capital?.level ?? 1 }, ships: p.def.ships.map((s) => ({ cls: s.cls, level: s.level })) },
    mult: 1,
    ships: p.def.ships.map((s) => s.cls),
  };
}

/** Stellvertreter, die bei n echten Rivalen noch bleiben. */
export function ghostsFor(n) {
  const drop = new Set(ONLINE.ghostDrop.slice(0, Math.max(0, n) * ONLINE.ghostsPerPlayer));
  return SG.GHOSTS.filter((g) => !drop.has(g.id));
}

// ---------- Roster: alles aus den Schnappschüssen anschließen ----------

let roster = { players: [], self: null, at: 0 };
export const getRoster = () => roster;
export const isActive = (p, now = Date.now()) => (p.seen ?? 0) > now - ONLINE.activeDays * DAY;

/**
 * Neue Liste der Spieler übernehmen (alle Schnappschüsse inkl. dir, mit uid und seen in ms).
 * Ohne Liste (null) zurück auf die lokalen Stellvertreter.
 */
export function setRoster(players, { selfUid = null, now = Date.now() } = {}) {
  if (!players) {
    roster = { players: [], self: null, at: 0 };
    SG.setRivals([...SG.GHOSTS]);
    setPlayerCountSource(undefined);
    setOccupiedSystemsSource([]);
    setHonorSource(null);
    setTakenStartsSource(null);
    return roster;
  }
  const active = players.filter((p) => p?.uid && isActive(p, now));
  const others = active.filter((p) => p.uid !== selfUid);
  roster = { players: active, self: selfUid, at: now };
  const real = others.map(rivalFromSnapshot).filter(Boolean);
  SG.setRivals([...real, ...ghostsFor(real.length)]);
  // Galaxiegröße: aktive Spieler inklusive dir (du bist evtl. noch nicht veröffentlicht)
  const count = Math.max(1, others.length + 1);
  setPlayerCountSource(count);
  setOccupiedSystemsSource(others.filter((p) => p.station?.system).map((p) => p.station.system));
  setHonorSource(onlineCompanies);
  setTakenStartsSource(() => takenStarts(selfUid, now));
  return roster;
}

/** Ehrentitel-Quelle online: du + echte Kompanien mit Werten dieser Saison; zu wenige -> Stellvertreter füllen auf. */
export function onlineCompanies(state, seasonId) {
  const out = [];
  const mine = ownStats(state, seasonId);
  if (mine) out.push({ id: 'you', name: 'deine Kompanie', you: true, stats: mine });
  for (const p of roster.players) {
    if (p.uid === roster.self) continue;
    const st = p.hist?.[seasonId];
    if (!st) continue;
    out.push({ id: p.uid, name: `die ${cleanName(p.name) || companyFor(p.uid).name}`, pl: true, stats: { points: +st.points || 0, bastionHours: +st.bastionHours || 0, donated: +st.donated || 0, scouts: +st.scouts || 0, raids: +st.raids || 0 } });
  }
  if (out.filter((c) => !c.you).length >= 2) return out;
  return [...out, ...localCompanies(state, seasonId).filter((c) => !c.you)];
}

// ---------- Startwelten ----------

/** Startwelten, die andere aktive Spieler belegen. */
export const takenStarts = (selfUid = roster.self, now = Date.now()) =>
  new Set(roster.players.filter((p) => p.uid !== selfUid && (p.seen ?? 0) > now - ONLINE.startStaleDays * DAY).map((p) => p.start).filter(Boolean));

/** Freie Startwelt ziehen (rnd injizierbar). */
export const pickFreeStart = (taken, players, rnd = Math.random()) => rollStart(rnd, players, taken);

/** Darf der Startplanet noch getauscht werden? Nur ganz am Anfang (noch kein Krieg, keine Saison im Archiv, wenige Kills). */
export const startSwappable = (state) => !state.war?.joined && !(S.getAccount(state).seasons ?? []).length && (state.stats?.kills ?? 0) < 400;

/** Startplanet tauschen (nur wenn startSwappable). applyStart übernimmt syncWorld beim nächsten Tick. */
export const swapStart = (state, id) => (startSwappable(state) ? { ...state, account: { ...S.getAccount(state), start: id } } : state);

// ---------- Galaxie-Ergebnis als Summe aller Spieler ----------

/** Summe der Beitragspunkte aller aktiven Spieler dieser Saison (deine eigenen live). */
export function galaxyTotal(state, now = Date.now()) {
  const s = S.getSeason(state);
  let total = s.points ?? 0;
  let n = 1;
  for (const p of roster.players) {
    if (p.uid === roster.self || p.sid !== s.id || !isActive(p, now)) continue;
    total += Math.max(0, Math.min(5000, +p.points || 0)); // Deckel gegen Ausreißer
    n++;
  }
  return { total: round(total), players: n };
}

/** Galaxie-Stufe aus der Summe; nie schlechter als allein (eigene Punkte gegen die einfachen Schwellen). */
export function galaxyTierOnline(state, now = Date.now()) {
  const C = S.cfg(state);
  const { total, players } = galaxyTotal(state, now);
  const f = Math.pow(players, ONLINE.galaxyExp);
  const online = C.galaxySteps.filter((x) => total >= x * f).length;
  return Math.max(S.getSeason(state).galaxyTier ?? 0, online);
}

/** Galaxie-Stufe nach einem Roster-Abruf übernehmen (nur steigend, wie lokal). */
export function applyGalaxyTotal(state, now = Date.now()) {
  if (!roster.players.length || !state.season) return state;
  const tier = galaxyTierOnline(state, now);
  if (tier === (state.season.galaxyTier ?? 0)) return state;
  return { ...state, season: { ...state.season, galaxyTier: tier } };
}

// ---------- Ausgehende Angriffe ----------

/** Postausgang leeren: gemeldete Angriffe (ids) aus state.siege.outbox entfernen. */
export function clearOutbox(state, ids) {
  const sg = SG.getSiege(state);
  if (!sg.outbox?.length) return state;
  const done = new Set(ids);
  return { ...state, siege: { ...sg, outbox: sg.outbox.filter((e) => !done.has(e.id)) } };
}

/** Gesendeten Angriff vormerken (Dokument-ID), damit das Urteil des Verteidigers später abgeholt wird. */
export function noteSent(state, entry) {
  const sg = SG.getSiege(state);
  return { ...state, siege: { ...sg, sent: [...(sg.sent ?? []), entry].slice(-6) } };
}

/**
 * Urteil des Verteidigers verbuchen: 'ok' = er hat dieselbe Schlacht nachgerechnet und verbucht,
 * 'rejected' = er hat sie verworfen (Grund im Kriegslog). Der Eintrag verschwindet aus der Liste.
 */
export function applyVerdict(state, id, verdict, code = '') {
  const sg = SG.getSiege(state);
  const e = (sg.sent ?? []).find((x) => x.id === id);
  if (!e) return state;
  const who = e.rname ?? 'Der Gegner';
  const line = verdict === 'ok'
    ? `🤝 ${who} hat deinen Angriff nachgerechnet: gleiche Schlacht, gleiches Ergebnis.`
    : `⚠️ ${who} hat deinen Angriff nicht anerkannt (${code || 'ohne Grund'}). Beute und Rückzug bleiben, der Gegner sieht keinen Angriff.`;
  const war = state.war ? { ...state.war, log: [line, ...(state.war.log ?? [])].slice(0, 12) } : state.war;
  return { ...state, war, siege: { ...sg, sent: sg.sent.filter((x) => x.id !== id) } };
}

/** Rivale zu einer Ziel-ID (für Texte). */
export const rivalByUid = (uid) => SG.RIVALS.find((r) => r.uid === uid);

/** Kraft-Vergleich für Anzeige/Tests. */
export const snapshotPower = (snap) => (snap?.def ? fleetPower(pvpFleet(snap.def)) : 0);
