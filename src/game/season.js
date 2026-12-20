// Saisonen und der Purge (Saison-Reset als Invasion). Reine Logik, gibt neue Zustände zurück.
//
// Speicher-Schnitt:
// - ewig: alles außer den Saison-Schlüsseln (Erfolge, Kommando, Kosmetik, Statistik) und state.account
//   (Saison-Archiv, Ehrenmal, Baupläne).
// - Saison: state.season (Uhr, Beitrag, Bunker, Wiederaufbau) plus die Schlüssel in SEASON_OWNED,
//   die der Purge neu anlegt (heute nur state.war, der Galaxiekrieg).
// Beim Laden/Tick prüft checkSeason(), ob die Saison gewechselt hat, und führt dann purgeTransition() aus.
// Alle Zahlen zum Balancing stehen in SEASON.
import * as G from './engine.js';
import { newWar, isGarrisoned, anchorBoss, systemBonusList } from './war.js';
import { squadSide, fleetSide, aiSide, clash, sidePower } from './warCombat.js';
import { WORLD, ZONES_PER_REGION, TEAM_SLOTS, VEHICLES } from './data.js';
import { SECTOR, SYSTEMS, ALL_SYSTEMS, HOME_SYSTEM } from './warData.js';
import { inGrace, lateEventFactor, applyArchive } from './catchup.js';
import { PURGE_KINDS, FOCUS_MULT, allKinds, pickKind, nameFor, leaderFor } from './purgeKinds.js';
import { CUSTOM_KINDS } from './chronicleData.js';
import { rebuildMeta } from './meta.js';
import { applyStart } from './startWorld.js';
import { applyWorld, collapsePreview, normalizeSector, collapseChain, setGalaxyPlan } from './world.js';
import { getPlayerCount, nextGalaxy } from './galaxySize.js';
import { purgeFleet } from './fleet.js';
import { purgeFlagship } from './flagship.js';
import { purgeBarracks, companies as barracksCompanies, companyName } from './barracks.js';

const DAY = 24 * 3600 * 1000;

export const SEASON = {
  // Fester Saisonplan für alle Spieler (Montag, 00:00 UTC). Saison n beginnt, wenn Saison n-1 endet.
  epoch: Date.UTC(2026, 11, 7),
  // Story: Name des Ereignisses und des Gegners im Spiel (intern heißt es Purge). Platzhalter, die Story-Texte folgen.
  eventName: 'Die Verheerung',
  enemyName: 'Die Verheerer',
  // Phasen in Reihenfolge, zusammen etwa ein Monat; die letzte endet mit dem Finale (Purge).
  phases: [
    { id: 'calm', label: 'Funkstille', icon: '📡', days: 2 }, // Ruhephase: kein PvP, Heimatsystem gesperrt, Zeit für den Spielleiter
    { id: 'reconquest', label: 'Rückeroberung', icon: '🚩', days: 21 },
    { id: 'omens', label: 'Vorboten', icon: '👁️', days: 4 },
    { id: 'purge', label: 'Die Invasion', icon: '☠️', days: 3 },
  ],
  // Verluste: höchstens so viele überleben, mindestens die Hälfte fällt (zugunsten des Spielers gerundet)
  survivorBase: 4,
  contribMax: 3, // zusätzliche Überlebende für den eigenen Beitrag
  galaxyMax: 2, // zusätzliche Überlebende für das Galaxie-Ergebnis
  contribSteps: [300, 600, 950], // Beitragspunkte für Stufe 1, 2, 3
  // lokal: eigene Punkte stehen stellvertretend für die Galaxie, online die Summe aller. Über der höchsten Beitragsstufe,
  // damit "Zurückgeschlagen" eine starke Saison braucht (Mehr-Saisons-Sim: mit 500/950 endete jede Saison so)
  galaxySteps: [900, 1500],
  bunkerBase: 1, // Bunkerplätze für alle (Teil des Kontingents), dazu je Beitragsstufe einer
  levelCap: 15, // Überlebende fallen höchstens auf dieses Level (etwa Gebiet 2 der Zielkurve)
  bunkerCap: 50, // Bunkerfiguren behalten bis zu diesem Level (etwa Gebiet 4)
  commanderSurvives: true,
  legendLevel: 25, // Gefallene ab diesem Level werden Ausbilder
  creditKeep: 20000, // fester Höchstbetrag, der für alle gleich bleibt
  rebuildCost: 0.25, // Neubau eines Fahrzeugs nach Bauplan kostet so viel vom Preis
  hangarTier: 1, // ab dieser Beitragsstufe bleibt ein Fahrzeug im Hangar
  memorialMax: 200,
  // Wiederaufbau: Credit-Tempo, das über rebuild.days linear ausläuft
  // Das Credit-Tempo kommt vor allem aus Dauerfortschritt (Veteranen-Saisons, Forschung), nur wenig aus dem Beitrag der Saison.
  // Der Startplanet selbst wird nicht einfacher: Gegner und Kosten bleiben gleich.
  rebuild: { days: 4, base: 0.05, perTier: 0.05, perVeteran: 0.04, veteranCap: 0.2, creditsPerTier: 2000 },
  // Nester: Planeten, die der Gegner erst mit den Vorboten besetzt (nicht von Saisonbeginn an); Anfangsstärke sinkt über nestDecayDays auf 0
  nests: ['h2', 'w2', 'w3', 'w6', 'w8'],
  nestFort: 0.3,
  nestDecayDays: 4,
  galaxyTiers: ['Gehalten', 'Zurückgeschlagen', 'Triumph'],
  // Abwehr (Beitragspunkte). Gilt in den Phasen "Vorboten" und "Finale".
  defense: {
    waveChance: 0.7, // Siegchance jeder Welle: die Welle wird auf den eigenen Trupp zugeschnitten, jeder Kampf ist für jeden gleich viel wert
    wavePoints: 10, // Punkte für einen gewonnenen Kampf (verlorener: ein Viertel)
    waveMax: 12, // so viele Kämpfe pro Tag zählen überhaupt (danach 0 Punkte, sonst holt Dauertippen alle Stufen in ~2 Std.)
    waveFull: 3, // so viele Kämpfe pro Tag zählen voll, die nächsten gleich viele zur Hälfte, danach ein Viertel
    waveCooldown: 15, // Sekunden zwischen zwei Wellen
    bastionSlots: 3, // Figuren in der Bastion
    bastionRate: 0.6, // Punkte je Figur und Stunde, auch offline
    donateRef: 200, // Bezug: Spende in Vielfachen der Belohnung der vordersten Zone
    donateK: 10, // Punkte = donateK · Wurzel(Spende / Bezug)
    donateCap: 40, // Spendenpunkte pro Tag
    scoutPoints: 8, // täglicher Funkdienst
  },
  // Bollwerk: Jedes vollständig gehaltene System (Systembonus aktiv) stärkt die Abwehr gegen den Purge.
  // Je System: Wellen-Siegchance +waveChance, Bastion +bastion; ab einem System +survivors Überlebende (bleibt unter "mindestens die Hälfte fällt").
  // Höchstens max Systeme zählen. Ein eingebrochenes System (Sternbruch) zählt nicht.
  systemShield: { waveChance: 0.05, bastion: 0.25, survivors: 1, max: 2 },
  titles: ['Überlebender', 'Bastionswächter', 'Sturmspitze', 'Eiserne Wacht'], // nach Beitragsstufe
  tierCommandPoints: 2, // Kommandopunkte je Beitragsstufe (gedeckelt, der Baum bleibt ewig)
};

/**
 * Anpassung je Saison: jeder Invasion wird für den nächsten nachjustiert, wie ein Balancing-Patch.
 * Einträge überschreiben SEASON (flach, nur defense/rebuild werden zusammengeführt). Beispiel:
 *   2: { eventName: '...', enemyName: '...', survivorBase: 5, defense: { waveRatio: 1.0 } }
 * Auswertung über die Telemetrie (doc.season) und das Saison-Archiv (account.seasons).
 */
export const SEASON_PLAN = {
  1: { note: 'Pilotsaison', kind: 'swarm' },
};

/** Alle Arten: feste plus die des Spielleiters (chronicleData.js CUSTOM_KINDS, geprüft und gedeckelt). */
export const KINDS = allKinds(CUSTOM_KINDS);

const kindCache = new Map();
/**
 * Art der Saison id und wie oft sie bis dahin kam. Plan-Eintrag (kind) gewinnt, sonst eine zufällige Art,
 * die für alle Spieler gleich ist (fester Zufall aus der Saisonnummer) und nie die der Vorsaison wiederholt.
 */
export function kindPlan(id) {
  if (kindCache.has(id)) return kindCache.get(id);
  const prev = id > 1 ? kindPlan(id - 1) : null;
  const planned = SEASON_PLAN[id]?.kind;
  const kind = planned && KINDS[planned] ? planned : pickKind(id, [prev?.kind, id > 2 ? kindPlan(id - 2).kind : null], KINDS);
  const counts = { ...(prev?.counts ?? {}) };
  counts[kind] = (counts[kind] ?? 0) + 1;
  const r = { kind, count: counts[kind], counts };
  kindCache.set(id, r);
  return r;
}

/**
 * Regeln der Saison id: SEASON, darüber die Art des Ereignisses (Name, Gegner, Anführer, Twist, Wellen),
 * darüber der Plan-Eintrag. devKind nur im Test-Modus.
 */
export function seasonConfig(id, devKind) {
  const o = SEASON_PLAN[id] ?? {};
  const kp = kindPlan(id);
  const kind = devKind && KINDS[devKind] ? devKind : kp.kind;
  const count = kind === kp.kind ? kp.count : 1;
  const k = KINDS[kind];
  const ko = k.overrides ?? {};
  return {
    ...SEASON, ...ko, ...o,
    kind, kindCount: count,
    eventName: o.eventName ?? nameFor(k, count, id), enemyName: o.enemyName ?? k.enemyName, leader: o.leader ?? leaderFor(k, id),
    focus: o.focus ?? k.focus, lineups: k.lineups, effects: [...(k.effects ?? []), ...(o.effects ?? [])],
    defense: { ...SEASON.defense, ...(ko.defense ?? {}), ...(o.defense ?? {}) },
    rebuild: { ...SEASON.rebuild, ...(ko.rebuild ?? {}), ...(o.rebuild ?? {}) },
    phases: o.phases ?? SEASON.phases,
  };
}

/**
 * Effekte der Art auf die Welt (Schnittstelle für Planeten-Ereignisse, z. B. { type: 'planetCollapse', planet: 'w3' }).
 * Heute wertet sie noch niemand aus; Systeme, die Effekte umsetzen, lesen sie hier.
 */
export const seasonEffects = (id) => seasonConfig(id).effects;

/** Faktor für den Abwehrweg, auf den die Art des Ereignisses setzt (waves | bastion | donate | scout). */
export const focusMult = (C, path) => (C.focus === path ? FOCUS_MULT : 1);

/** Schlüssel im Spielstand, die der Invasion neu anlegt (außer den Verlusten an Crew, Fahrzeugen, Kampagne, Credits). */
export const SEASON_OWNED = ['war'];

export const seasonLength = (id) => seasonConfig(id).phases.reduce((a, p) => a + p.days * DAY, 0);
export const SEASON_MS = seasonLength(1);
export function seasonStart(id) {
  let t = SEASON.epoch;
  for (let i = 1; i < id; i++) t += seasonLength(i);
  return t;
}
export const seasonEnd = (id) => seasonStart(id) + seasonLength(id);
export function seasonIdAt(ms) {
  let id = 1;
  while (ms >= seasonEnd(id)) id++;
  return id;
}
/**
 * Regeln der laufenden Saison für diesen Spieler. Wer erst während des Ereignisses einsteigt, braucht für die
 * Beitragsstufen anteilig weniger Punkte (catchup.js, lateEventFactor).
 */
export function cfg(state) {
  const C = seasonConfig(state.season?.id ?? 1, state.season?.devKind);
  if (!state.account) return C;
  const f = lateEventFactor(state, C.phases);
  if (f >= 1) return C;
  const scale = (xs) => xs.map((x) => Math.round(x * f));
  return { ...C, contribSteps: scale(C.contribSteps), galaxySteps: scale(C.galaxySteps), lateFactor: f };
}

// ---------- Zustand ----------

export function newSeasonState(id, skew = 0, now = Date.now()) {
  // points: Beitragspunkte, galaxyTier: 0-2 (Galaxie-Ergebnis), bunker: gewählte Figuren-IDs, rebuild: Wiederaufbau-Tempo,
  // garrison: Figuren in der Bastion, daily: Tageszähler der Abwehr, lastSettle: letzte Gutschrift der Bastion (echte Zeit),
  // stats: Zähler für die Auswertung
  return { id, skew, points: 0, galaxyTier: 0, bunker: [], rebuild: null, report: null, garrison: [], daily: { day: -1, waves: 0, donated: 0, scouted: false }, lastSettle: now, nestDay: -1, peakPlayers: getPlayerCount(), stats: { waves: 0, wins: 0, bastionHours: 0, donated: 0, scouts: 0 } };
}

export function newAccount() {
  // seasons: Archiv, memorial: Ehrenmal der Gefallenen, blueprints: Fahrzeug-Baupläne, veteran: gezählte Saisons,
  // titles/cosmetics: Belohnungen (nur Schmuck)
  // start: eigener Startplanet (startWorld.js), fehlt bei alten Ständen = Kepler-7
  return { seasons: [], memorial: [], blueprints: [], veteran: 0, titles: [], cosmetics: [] };
}

export const getSeason = (state) => state.season ?? newSeasonState(1);
export const getAccount = (state) => state.account ?? newAccount();

/** Saisonuhr: echte Zeit plus Test-Verschiebung (nur im Dev-Modus ungleich 0). */
export const seasonNow = (state, now = Date.now()) => now + (getSeason(state).skew ?? 0);

/** Aktuelle Phase: { id, index, label, icon, left (ms bis zur nächsten Phase / zum Invasion), seasonLeft }. */
export function phaseAt(state, now = Date.now()) {
  const t = seasonNow(state, now);
  const id = getSeason(state).id;
  const phases = seasonConfig(id).phases;
  let start = seasonStart(id);
  for (let i = 0; i < phases.length; i++) {
    const p = phases[i];
    const end = start + p.days * DAY;
    if (t < end || i === phases.length - 1) return { ...p, index: i, left: Math.max(0, end - t), seasonLeft: Math.max(0, seasonEnd(id) - t) };
    start = end;
  }
  return null;
}

// ---------- Beitrag und Kontingent ----------

export const contribTier = (points, c = SEASON) => c.contribSteps.filter((s) => points >= s).length;
export const seasonTier = (state) => contribTier(getSeason(state).points ?? 0, cfg(state));

/** Überlebens-Kontingent: Grundwert + Beitrag + Galaxie-Ergebnis (4 bis 9). */
export function survivorQuota(state) {
  const s = getSeason(state);
  const C = cfg(state);
  const contrib = Math.min(C.contribMax, contribTier(s.points ?? 0, C));
  const galaxy = Math.min(C.galaxyMax, s.galaxyTier ?? 0);
  // Schonfrist (catchup.js): Wer erst kurz vor der Verheerung kam, bekommt das volle Kontingent
  const grace = !!state.account && inGrace(state);
  const shield = systemShield(state).survivors;
  const total = (grace ? C.survivorBase + C.contribMax + C.galaxyMax : C.survivorBase + contrib + galaxy) + shield;
  return { base: C.survivorBase, contrib, galaxy, grace, shield, total };
}

/** Bollwerk: Vorteile gegen die Invasion aus vollständig gehaltenen Systemen (siehe SEASON.systemShield). */
export function systemShield(state) {
  const C = cfg(state).systemShield ?? SEASON.systemShield;
  const n = Math.min(C.max, state.war ? systemBonusList(state).length : 0);
  return { n, waveChance: n * C.waveChance, bastion: 1 + n * C.bastion, survivors: n > 0 ? C.survivors : 0 };
}

/** Bunkerplätze (Teil des Kontingents, nicht zusätzlich). */
export const bunkerSlots = (state) => Math.min(survivorQuota(state).total, cfg(state).bunkerBase + seasonTier(state));

/**
 * Einheiten, die die Invasion trifft: im Flottenmodus die Kompanien der Kaserne (der Outlander entkommt immer, flagship.js),
 * im Trupp-Spiel der Kader. Form: { id, name, level, inFight (im Einsatz: geladen, Garnison) }.
 */
export function unitsOf(state) {
  if (state.flagship) return barracksCompanies(state).map((c) => ({ id: c.id, name: companyName(c), level: c.level, inFight: !!c.loaded, company: true }));
  return state.roster.map((c) => ({ id: c.id, name: c.name, level: c.level, classId: c.classId, inFight: state.team.includes(c.id) || isGarrisoned(state, c.id) }));
}
const unitIds = (state) => new Set(unitsOf(state).map((u) => u.id));

export function commanderOf(state) {
  return state.roster.find((c) => c.commander) ?? state.roster.find((c) => c.traits?.includes('leader')) ?? state.roster[0];
}

/** Gültige Bunkerfiguren (höchstens bunkerSlots, nur Figuren, die es noch gibt). */
export function bunkerPick(state) {
  const ids = unitIds(state);
  return (getSeason(state).bunker ?? []).filter((id, i, a) => ids.has(id) && a.indexOf(id) === i).slice(0, bunkerSlots(state));
}

export function toggleBunker(state, charId) {
  if (!unitIds(state).has(charId)) return state;
  const s = getSeason(state);
  const cur = bunkerPick(state);
  const next = cur.includes(charId) ? cur.filter((x) => x !== charId) : cur.length < bunkerSlots(state) ? [...cur, charId] : cur;
  return next === cur ? state : { ...state, season: { ...s, bunker: next } };
}

/**
 * Wer überlebt, wer fällt, wenn der Invasion jetzt käme. Kommandant und Bunkerfiguren zuerst, dann Figuren,
 * die nicht im Kampf standen (Trupp, Garnison), nach Level. Mindestens die Hälfte fällt.
 */
export function planPurge(state) {
  const units = unitsOf(state);
  const n = units.length;
  const q = survivorQuota(state);
  const keep = n === 0 ? 0 : Math.max(1, Math.min(Math.ceil(n / 2), q.total));
  const cmd = cfg(state).commanderSurvives && !state.flagship ? commanderOf(state) : null;
  const bunker = bunkerPick(state);
  const rest = [...units].sort((a, b) => Number(a.inFight) - Number(b.inFight) || b.level - a.level);
  const order = [];
  const add = (id) => id && !order.includes(id) && units.some((c) => c.id === id) && order.push(id);
  add(cmd?.id);
  bunker.forEach(add);
  rest.forEach((c) => add(c.id));
  const survivors = order.slice(0, keep);
  const bunkered = bunker.filter((id) => survivors.includes(id));
  return {
    crew: n,
    quota: q,
    survivors,
    bunkered,
    fallen: units.filter((c) => !survivors.includes(c.id)).map((c) => c.id),
    company: !!state.flagship,
    lossShare: n ? 1 - survivors.length / n : 0,
    grace: q.grace,
    hangar: seasonTier(state) >= cfg(state).hangarTier,
  };
}

// ---------- Abwehr: Beitragspunkte ----------
// Vier Wege (Konzept): Wellen bekämpfen (aktiv), Bastion besetzen (idle), Nachschub spenden, Funkdienst (täglich).
// Alle Punkte sind normiert: Wellen passen sich der eigenen Stärke an, Spenden zählen mit der Wurzel, jeder Weg hat ein Tagesgewicht.

/** Das Ereignis läuft (Vorboten oder Invasion): Abwehr offen, Gegner sichtbar. */
export const EVENT_PHASES = ['omens', 'purge'];
export const eventOn = (state, now = Date.now()) => EVENT_PHASES.includes(phaseAt(state, now).id);
export const defenseOpen = eventOn;
/** Ruhephase am Saisonstart: Systeme werden wiederhergestellt, kein PvP, niemand verlässt sein Heimatsystem. */
export const calmOn = (state, now = Date.now()) => phaseAt(state, now).id === 'calm';
/** Beginn der Vorboten (Saisonuhr) der Saison id. */
export function eventStart(id) {
  const C = seasonConfig(id);
  let t = seasonStart(id);
  for (const p of C.phases) { if (EVENT_PHASES.includes(p.id)) return t; t += p.days * DAY; }
  return t;
}
const dayKey = (state, now) => Math.floor(seasonNow(state, now) / DAY);

/** Tageszähler der Abwehr; beginnt mit dem Tageswechsel (Saisonuhr) von vorn. */
export function dailyOf(state, now = Date.now()) {
  const d = getSeason(state).daily ?? {};
  const day = dayKey(state, now);
  return d.day === day ? d : { day, waves: 0, donated: 0, scouted: false };
}

const addPoints = (state, n, statKey, statN = 1) => {
  const s = getSeason(state);
  const C = cfg(state);
  const points = Math.round(((s.points ?? 0) + n) * 100) / 100;
  const galaxyTier = Math.max(s.galaxyTier ?? 0, C.galaxySteps.filter((x) => points >= x).length);
  const stats = { ...(s.stats ?? {}), ...(statKey ? { [statKey]: (s.stats?.[statKey] ?? 0) + statN } : {}) };
  return { ...state, season: { ...s, points, galaxyTier, stats } };
};

/** Gewicht des n-ten Kampfes am Tag: voll, dann halb, dann ein Viertel. */
export function waveWeight(n, C = SEASON) {
  const full = C.defense.waveFull;
  return n >= (C.defense.waveMax ?? Infinity) ? 0 : n < full ? 1 : n < full * 2 ? 0.5 : 0.25;
}

/** Wartezeit bis zur nächsten Welle (Sekunden) und ob eine Welle möglich ist. */
export function waveStatus(state, now = Date.now()) {
  const C = cfg(state);
  const d = dailyOf(state, now);
  const wait = Math.max(0, ((getSeason(state).lastWave ?? 0) + C.defense.waveCooldown * 1000 - now) / 1000);
  const w = waveWeight(d.waves, C);
  return { n: d.waves, weight: w, full: C.defense.waveFull, max: C.defense.waveMax, wait, limit: w <= 0, ok: defenseOpen(state, now) && wait <= 0 && w > 0 && (state.flagship ? true : state.team.length > 0) };
}

/** Gegner, dessen Stärke so gewählt ist, dass der Trupp mit der Zielchance gewinnt (Halbierung, Chance sinkt mit der Stärke). */
export function waveFoe(me, target) {
  const boss = anchorBoss();
  const base = sidePower(me);
  let lo = 0.05, hi = 4;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (clash(me, aiSide(base * mid, 'purge', boss)).chance > target) lo = mid; else hi = mid;
  }
  const foe = aiSide(base * lo, 'purge', boss);
  return { foe, chance: clash(me, foe).chance };
}

/** Aufstellung der Welle (Grafik-Schlüssel wie enemy.sprite): wechselt reihum, jede sechste Welle bringt den Nestkönig. */
export const waveLineup = (n, C = seasonConfig(1)) => {
  const L = C.lineups ?? KINDS.swarm.lineups;
  return L[((n % L.length) + L.length) % L.length];
};

/** Eine Welle bekämpfen: Gegner auf den eigenen Trupp zugeschnitten (Siegchance waveChance). Gibt { state, win, points } zurück. */
export function fightWave(state, rng = Math.random, now = Date.now()) {
  const st = waveStatus(state, now);
  if (!st.ok) return { state, win: null, points: 0 };
  const C = cfg(state);
  const me = state.flagship ? fleetSide(state) : squadSide(state, state.team);
  if (me.empty) return { state, win: null, points: 0 };
  const { foe, chance } = waveFoe(me, Math.min(0.95, C.defense.waveChance + systemShield(state).waveChance));
  const win = rng() < chance;
  const pts = C.defense.wavePoints * st.weight * (win ? 1 : 0.25) * focusMult(C, 'waves');
  let s = addPoints(state, pts, 'waves');
  if (win) s = { ...s, season: { ...s.season, stats: { ...s.season.stats, wins: (s.season.stats.wins ?? 0) + 1 } } };
  s = { ...s, season: { ...s.season, lastWave: now, lastResult: { win, points: pts, at: now, foes: waveLineup(st.n, C) }, daily: { ...dailyOf(state, now), waves: st.n + 1 } } };
  return { state: s, win, points: pts, chance };
}

// Bastion: Figuren als Garnison; Punkte pro Stunde, auch offline (settle)
export const bastionPick = (state) => {
  const ids = unitIds(state);
  return (getSeason(state).garrison ?? []).filter((id) => ids.has(id)).slice(0, cfg(state).defense.bastionSlots);
};

export function toggleBastion(state, charId) {
  if (!unitIds(state).has(charId)) return state;
  const cur = bastionPick(state);
  const next = cur.includes(charId) ? cur.filter((x) => x !== charId) : cur.length < cfg(state).defense.bastionSlots ? [...cur, charId] : cur;
  return next === cur ? state : { ...state, season: { ...getSeason(state), garrison: next } };
}

/** Spendenpunkte für einen Betrag (Wurzel, am Wert der vordersten Zone gemessen). */
export function donationPoints(state, amount) {
  const C = cfg(state);
  const ref = Math.max(1, G.currentZone(state).reward) * C.defense.donateRef;
  return C.defense.donateK * Math.sqrt(Math.max(0, amount) / ref);
}

export function donate(state, amount, now = Date.now()) {
  const C = cfg(state);
  if (!defenseOpen(state, now) || amount <= 0 || amount > state.credits) return state;
  const d = dailyOf(state, now);
  const room = C.defense.donateCap - d.donated;
  if (room <= 0) return state;
  const pts = Math.min(room, donationPoints(state, amount));
  let s = addPoints({ ...state, credits: state.credits - amount }, pts * focusMult(C, 'donate'), 'donated', amount);
  return { ...s, season: { ...s.season, daily: { ...d, donated: d.donated + pts } } };
}

/** Funkdienst: einmal pro Tag, braucht nur einen Tipp. */
export function scout(state, now = Date.now()) {
  const d = dailyOf(state, now);
  if (!defenseOpen(state, now) || d.scouted) return state;
  const C = cfg(state);
  let s = addPoints(state, C.defense.scoutPoints * focusMult(C, 'scout'), 'scouts');
  return { ...s, season: { ...s.season, daily: { ...d, scouted: true } } };
}

/**
 * Zeit verbuchen: Bastion-Punkte seit der letzten Gutschrift (nur innerhalb der Abwehrphasen, höchstens 24 Std. am Stück)
 * und die täglich sinkende Stärke der Nester. Läuft regelmäßig und beim Laden (offline).
 */
export function settle(state, now = Date.now()) {
  state = eventOn(state, now) ? seedNests(state) : state;
  state = quakeCheck(state, now);
  const s0 = getSeason(state);
  if (s0.lastSettle == null) return { ...state, season: { ...s0, lastSettle: now } };
  if (now - s0.lastSettle < 30_000) return state;
  const C = cfg(state);
  let s = state;
  const t1 = seasonNow(state, now);
  const t0 = t1 - (now - (s0.lastSettle ?? now));
  const open = eventStart(s0.id); // Beginn der Vorboten (Saisonuhr)
  const from = Math.max(t0, open);
  const to = Math.min(t1, seasonEnd(s0.id));
  const hours = Math.min(24, Math.max(0, (to - from) / 3600e3));
  const crew = bastionPick(state).length;
  if (hours > 0 && crew > 0) s = addPoints(s, crew * C.defense.bastionRate * hours * focusMult(C, 'bastion') * systemShield(state).bastion, 'bastionHours', crew * hours);
  // Nester: Stärke sinkt jeden Tag
  const day = Math.max(0, Math.floor((t1 - open) / DAY));
  if (day !== s0.nestDay && s.war?.sector && s.season.nestsSeeded) {
    const fort = C.nestFort * Math.max(0, 1 - day / C.nestDecayDays);
    const sector = Object.fromEntries(Object.entries(s.war.sector).map(([k, v]) => [k, v.hq === 'purge' && v.lastAi === 'purge' ? { ...v, fort } : v]));
    s = { ...s, war: { ...s.war, sector } };
  }
  return { ...s, season: { ...s.season, lastSettle: now, nestDay: day } };
}

/** Spielerkämpfe (PvP um Gebiete) sind in der Invasion nicht möglich: alle stehen gegen den gemeinsamen Gegner. */
export const pvpOpen = (state, now = Date.now()) => !['calm', 'purge'].includes(phaseAt(state, now).id);

/** Fortschritt der Front (0 bis 1) über Vorboten und Invasion, für den Balken. */
export function frontProgress(state, now = Date.now()) {
  const id = getSeason(state).id;
  const open = eventStart(id);
  const t = seasonNow(state, now);
  return Math.max(0, Math.min(1, (t - open) / (seasonEnd(id) - open)));
}

// ---------- Wiederaufbau-Bonus ----------

/** Zusätzlicher Credit-Faktor (0 bis rebuild.base + 3·perTier), läuft nach der Invasion linear aus. */
export function rebuildBonus(state) {
  const r = state.season?.rebuild;
  if (!r) return 0;
  const t = state.lastTick ?? 0;
  if (t >= r.end || t < r.start) return t < r.start ? r.bonus : 0;
  return r.bonus * (1 - (t - r.start) / (r.end - r.start));
}

// ---------- Neue Saison ----------

// ---------- Sternbruch: Gestalt der Karte ----------

/**
 * Saisons vor uptoId, in denen ein Sternbruch kam: aus dem gemeinsamen Plan, plus eigenes Archiv
 * (deckt den Test-Modus ab, in dem die Art umgeschaltet wurde).
 */
export function collapseSeasons(state, uptoId = getSeason(state).id) {
  const ids = new Set();
  for (let i = 1; i < uptoId; i++) if (seasonConfig(i).kind === 'collapse') ids.add(i);
  for (const a of state?.account?.seasons ?? []) if (a.kind === 'collapse' && a.id < uptoId) ids.add(a.id);
  return [...ids].sort((a, b) => a - b);
}

/** Karte an die Saison anpassen (Sternbrüche) und den Kriegszustand angleichen. */
export function syncWorld(state) {
  applyStart(state.account?.start);
  setGalaxyPlan(state.account?.galaxy);
  applyWorld(collapseSeasons(state));
  const war = state.war ? normalizeSector(state.war) : state.war;
  let out = war === state.war ? state : { ...state, war };
  // Spitze der Spielerzahl in dieser Saison merken (Grundlage für Wachsen und Schrumpfen am Saisonwechsel)
  const n = getPlayerCount();
  if (out.season && (out.season.peakPlayers ?? 0) < n) out = { ...out, season: { ...out.season, peakPlayers: n } };
  return strandedHome(out);
}

/** Standort und Station zurück in die Heimat, wenn ihr System aus der Karte verschwunden ist (Sternbruch, Wechsel zwischen Geräten). */
function strandedHome(state) {
  let out = state;
  const gone = (sid) => sid && !SYSTEMS[sid];
  const st = out.fleet?.station;
  if (st && (gone(st.system) || gone(st.moving?.to))) out = { ...out, fleet: { ...out.fleet, station: { ...st, system: HOME_SYSTEM, moving: null } } };
  const loc = out.location?.planet;
  if (loc && loc !== 'p1' && !SECTOR.planets.some((p) => p.id === loc) && !WORLD.some((w) => w.id === loc)) {
    out = { ...out, location: { planet: 'p1', region: WORLD[0].regions[0].id, zone: 'z1', zoneIndex: 1 } };
  }
  return out;
}

/**
 * Was der Sternbruch der laufenden Saison treffen wird (null, wenn diese Saison keiner kommt oder er noch
 * nicht absehbar ist: erst ab den Vorboten).
 */
export function collapseOutlook(state, now = Date.now()) {
  if (cfg(state).kind !== 'collapse') return null;
  const ph = phaseAt(state, now);
  if (!ph || !['omens', 'purge'].includes(ph.id)) return null;
  const id = getSeason(state).id;
  return collapsePreview(id, collapseSeasons(state, id));
}

/**
 * Kettenreaktion: In der Invasion eines Sternbruchs bricht der bedrohte Planet ein und reißt sein System mit
 * (world.collapseChain). Einmal pro Saison; der Planet zerbricht dann beim Invasion endgültig.
 */
export function quakeCheck(state, now = Date.now()) {
  const s0 = getSeason(state);
  if (s0.quakeDone || !state.war?.sector) return state;
  const ph = phaseAt(state, now);
  if (ph.index !== seasonConfig(s0.id).phases.length - 1) return state;
  const doom = collapseOutlook(state, now)?.shattered;
  if (!doom) return state;
  const { war, lost } = collapseChain(normalizeSector(state.war), doom.id);
  const name = SECTOR.planets.find((p) => p.id === doom.id)?.name ?? doom.name;
  const log = [`💥 ${name} bricht ein! Kettenreaktion im System: ${lost} deiner Stellungen verloren, Garnisonen erschüttert, Systembonus weg.`, ...(war.log ?? [])].slice(0, 12);
  return { ...state, war: { ...war, log }, season: { ...s0, quakeDone: true, quake: { pid: doom.id, sys: war.quake?.sys, lost } } };
}

/** Karte der neuen Saison: nur KI-Fraktionen, nie neutral. Der Gegner taucht erst mit den Vorboten auf (seedNests). Kepler-7 ist nicht Teil der Karte. */
export function newSeasonWar() {
  return newWar();
}

/** Der Gegner besetzt seine Nester, sobald die Vorboten beginnen. Gehaltene Planeten des Spielers bleiben seine. */
export function seedNests(state) {
  const s0 = getSeason(state);
  if (s0.nestsSeeded || !state.war?.sector) return state;
  const C = cfg(state);
  const sector = { ...state.war.sector };
  for (const p of SECTOR.planets) {
    const sp = sector[p.id];
    if (!C.nests.includes(p.id) || !sp || sp.claimed) continue;
    sector[p.id] = { ...sp, owners: p.regions.map(() => 'purge'), hq: 'purge', lastAi: 'purge', fort: C.nestFort };
  }
  return { ...state, war: { ...state.war, sector }, season: { ...s0, nestsSeeded: true } };
}

/** Fahrzeug, das im Hangar bleibt: das teuerste, das man besaß (bei Gleichstand das höhere Level). */
function hangarKeeper(g) {
  const ids = Object.keys(g.owned ?? {});
  ids.sort((a, b) => VEHICLES[b].cost - VEHICLES[a].cost || g.owned[b] - g.owned[a]);
  return ids[0] ?? null;
}

const levelCapFor = (C, bunkered, id, grace = false) => (grace || bunkered.includes(id) ? C.bunkerCap : C.levelCap);

/**
 * Die Invasion: verbucht die Saison im Archiv, lässt die Crew fallen, zerstört Fahrzeuge, befällt die Kampagne,
 * deckelt Credits und legt die Karte der neuen Saison an. Ewiges (Erfolge, Kommando, Statistik, Kosmetik) bleibt.
 * opts.toId: Ziel-Saison (Standard: die nächste), opts.now: echte Zeit, opts.skew: neue Test-Verschiebung.
 */
export function purgeTransition(state, { toId, now = Date.now(), skew } = {}) {
  const old = getSeason(state);
  const acc = getAccount(state);
  const newId = toId ?? old.id + 1;
  const C = cfg(state); // Regeln der endenden Saison (Verluste), Cn: der neuen (Wiederaufbau, Karte)
  const Cn = seasonConfig(newId);
  const plan = planPurge(state);
  // Flottenmodus: Kompanien nach plan, die übrigen Soldaten (Startsoldat, Altlast bis Etappe 8) nach der Kader-Regel
  const soldiers = state.flagship ? planPurge({ ...state, flagship: null }) : plan;
  const tier = seasonTier(state);
  // Flottenmodus: Gefallene Kompanien kommen nicht ins Ehrenmal (Ehrenmal und Ausbilder gehören den Soldaten, Etappe 8)
  const fallenChars = state.flagship ? [] : state.roster.filter((c) => plan.fallen.includes(c.id));

  // Ehrenmal und Ausbilder
  const memorial = [
    ...fallenChars.map((c) => ({ name: c.name, classId: c.classId, rarity: c.rarity, origin: c.origin, level: c.level, season: old.id })),
    ...(acc.memorial ?? []),
  ].slice(0, C.memorialMax);
  const cmd = state.command ?? undefined;
  const legends = fallenChars.filter((c) => c.level >= C.legendLevel);
  const mentors = { ...(cmd?.mentors ?? {}) };
  for (const c of legends) mentors[c.classId] = (mentors[c.classId] ?? 0) + 1;
  // Belohnung: gedeckelte Kommandopunkte nach Beitragsstufe (der Baum bleibt ewig)
  const cp = (C.tierCommandPoints ?? 0) * tier;
  const command = cmd ? { ...cmd, mentors, points: cmd.points + cp, earned: cmd.earned + cp } : cmd;

  // Crew: Überlebende, Level-Deckel
  const roster = state.roster
    .filter((c) => soldiers.survivors.includes(c.id))
    .map((c) => ({ ...c, level: Math.min(c.level, levelCapFor(C, soldiers.bunkered, c.id, plan.grace)) }));

  // Fahrzeuge: Baupläne bleiben, ein Fahrzeug im Hangar (ab Beitragsstufe)
  const g = G.garage(state);
  const blueprints = [...new Set([...(acc.blueprints ?? []), ...Object.keys(g.owned ?? {})])];
  const keeper = plan.hangar ? hangarKeeper(g) : null;
  const vehicles = keeper ? { owned: { [keeper]: g.owned[keeper] }, active: keeper } : { owned: {}, active: null };

  // Kampagne: nur Kepler-7 Gebiet 1 bleibt erobert
  const home = WORLD[0].id;
  const homeRegion = WORLD[0].regions[0].id;
  const zones = {};
  for (const [k, v] of Object.entries(state.zones ?? {})) if (k.startsWith(`${home}-${homeRegion}-`)) zones[k] = v;
  const firstOpen = Array.from({ length: ZONES_PER_REGION }, (_, i) => i + 1).find((i) => !zones[G.zoneKey(home, homeRegion, i)]?.cleared);
  const index = firstOpen ?? ZONES_PER_REGION;

  // Wiederaufbau
  const r = Cn.rebuild;
  const permanent = Math.min(r.veteranCap, r.perVeteran * (acc.veteran ?? 0)) + rebuildMeta(state);
  const rebuild = { start: now, end: now + r.days * DAY, bonus: r.base + r.perTier * tier + permanent };
  const credits = Math.min(state.credits ?? 0, C.creditKeep) + r.creditsPerTier * tier;

  const report = {
    seasonId: old.id, company: !!plan.company, crew: plan.crew, kept: plan.survivors.length, fallen: plan.fallen.length, bunkered: plan.bunkered.length,
    points: old.points ?? 0, tier, galaxyTier: old.galaxyTier ?? 0, hangar: keeper, legends: legends.length, creditsKept: credits, grace: !!plan.grace,
  };
  const veteranSeason = (old.points ?? 0) > 0;
  // Kosmetik und Titel (nur Schmuck, keine Kampfkraft): Titel nach Beitragsstufe, Banner ab Stufe 1, Trophäe bei Triumph
  const title = veteranSeason ? C.titles[Math.min(tier, C.titles.length - 1)] : null;
  const cosmetics = [
    ...(tier >= 1 ? [{ id: `banner-s${old.id}-t${tier}`, label: `Banner Saison ${old.id}`, season: old.id }] : []),
    ...((old.galaxyTier ?? 0) >= 2 ? [{ id: `trophy-s${old.id}`, label: `Trophäe Saison ${old.id}`, season: old.id }] : []),
  ];
  report.title = title;
  report.cosmetics = cosmetics.map((c) => c.label);
  report.commandPoints = cp;
  report.eventName = C.eventName;
  report.nextEvent = Cn.eventName;
  const account = {
    ...acc,
    seasons: [{
      id: old.id, event: C.eventName, kind: C.kind, points: old.points ?? 0, tier, galaxyTier: old.galaxyTier ?? 0, veteran: veteranSeason, title,
      fallen: plan.fallen.length, kept: plan.survivors.length, crew: plan.crew, stats: { ...(old.stats ?? {}), raids: state.siege?.raids ?? 0 }, at: now,
    }, ...(acc.seasons ?? [])].slice(0, 50),
    cosmetics: [...(acc.cosmetics ?? []), ...cosmetics],
    titles: title ? [...new Set([...(acc.titles ?? []), title])] : acc.titles ?? [],
    memorial,
    blueprints,
    veteran: (acc.veteran ?? 0) + (veteranSeason ? 1 : 0),
  };

  // Sternbruch: Die Karte der neuen Saison entsteht nach den Sternbrüchen bis einschließlich dieser Saison
  // (das Archiv enthält schon die endende Saison mit ihrer Art, auch wenn sie im Test-Modus umgeschaltet wurde)
  // Galaxiegröße (galaxySize.js): Wachsen mit der Spielerzahl immer, Schrumpfen nur im Sternbruch (verwaiste Randsysteme)
  const peak = Math.max(old.peakPlayers ?? 0, getPlayerCount());
  const gx = nextGalaxy(account.galaxy, { peak, collapse: C.kind === 'collapse', newId });
  if (gx.grown.length || gx.vanished.length) account.galaxy = gx.galaxy;
  else if (!account.galaxy) account.galaxy = gx.galaxy;
  setGalaxyPlan(account.galaxy);
  const nameOf = (id) => ALL_SYSTEMS[id]?.name ?? id;
  if (gx.grown.length) report.galaxyGrown = gx.grown.map(nameOf);
  if (gx.vanished.length) report.galaxyVanished = gx.vanished.map(nameOf);
  const ids = collapseSeasons({ account }, newId);
  applyWorld(ids);
  if (C.kind === 'collapse') report.collapse = collapsePreview(old.id, ids.filter((x) => x < old.id));

  let s = {
    ...state,
    roster,
    team: [],
    vehicles,
    zones,
    credits,
    account,
    command,
    war: newSeasonWar(),
    // Flottenkern: Der Outlander-Kreuzer entkommt beschädigt (Stufen-Deckel, Systeme auf Stufe 1, ein Begleiter, flagship.js)
    ...(state.flagship ? { flagship: purgeFlagship(state, C.levelCap) } : {}),
    ...(state.barracks ? { barracks: purgeBarracks(state, plan) } : {}),
    // Flotte: Schiffe zerstört (Baupläne bleiben), Station beschädigt im Heimatsystem (fleet.js)
    ...(state.fleet || state.war?.joined ? { fleet: purgeFleet(state) } : {}),
    // Rivalen-Stationen (siege.js): Belagerungsstand gehört zur Saison
    ...(state.siege ? { siege: null } : {}),
    // Wachen der Basis: Gefallene austragen (sonst bleiben tote IDs im Spielstand)
    ...(state.base ? { base: { ...state.base, guards: (state.base.guards ?? []).filter((id) => plan.survivors.includes(id)) } } : {}),
    expeditions: [],
    location: { planet: home, region: homeRegion, zone: `z${index}`, zoneIndex: index },
    season: { ...newSeasonState(newId, skew ?? old.skew ?? 0, now), rebuild, report },
  };
  // Trupp aus den Überlebenden, in alter Reihenfolge zuerst, danach nach Level; passend zu den Plätzen
  const byOld = state.team.filter((id) => soldiers.survivors.includes(id));
  const rest = roster.filter((c) => !byOld.includes(c.id)).sort((a, b) => b.level - a.level).map((c) => c.id);
  s = { ...s, team: [...byOld, ...rest].slice(0, TEAM_SLOTS.ground + TEAM_SLOTS.air) };
  s = { ...s, team: G.fitTeam(s) };
  if (s.team.length === 0 && roster[0]) s = { ...s, team: [roster[0].id] };
  s = { ...s, market: G.rollMarket(s) };
  // Kriegsarchiv der neuen Saison (Kommandopunkte-Sockel, catchup.js)
  s = applyArchive(s);
  const archived = (s.command?.archive ?? 0) - (state.command?.archive ?? 0);
  if (archived > 0) s = { ...s, season: { ...s.season, report: { ...s.season.report, archive: archived } } };
  return G.resetBattle(s);
}

/**
 * Prüft die Saisonuhr: Ist die Saison seit dem letzten Speichern zu Ende gegangen, kommt der Invasion.
 * Gibt bei Wechsel { state, purged: true } zurück, sonst den unveränderten Stand.
 */
export function checkSeason(state, now = Date.now()) {
  const id = seasonIdAt(seasonNow(state, now));
  if (id > getSeason(state).id) {
    // Bastion bis zum Saisonende noch gutschreiben: Wer über das Ende hinweg offline war (Nacht, App zu),
    // verlor sonst die Stunden seit dem letzten Öffnen, und damit womöglich eine Beitragsstufe (Mehr-Saisons-Sim)
    const settled = settle(state, now);
    return { state: purgeTransition(syncWorld(settled), { toId: id, now }), purged: true };
  }
  // Kriegsarchiv: Sockel nachziehen (idempotent, z. B. für Spielstände von vor dieser Regel)
  return { state: applyArchive(syncWorld(state)), purged: false };
}

/** Saisonrückblick nach der Invasion gelesen. */
export const dismissReport = (state) => (state.season?.report ? { ...state, season: { ...state.season, report: null } } : state);

// ---------- Test-/Cheat-Funktionen (Dev-Panel) ----------

/** Springt zum Beginn der nächsten Phase der laufenden Saison. In der letzten Phase kommt der Invasion. */
export function devNextPhase(state, now = Date.now()) {
  const ph = phaseAt(state, now);
  if (ph.index >= seasonConfig(getSeason(state).id).phases.length - 1) return devPurgeNow(state, now);
  const s = getSeason(state);
  const next = { ...state, season: { ...s, skew: (s.skew ?? 0) + ph.left + 1000 } };
  const out = eventOn(next, now) ? seedNests(next) : next;
  // Phasenwechsel kann Boni wegnehmen (z. B. Bollwerk): Team-HP nicht über dem neuen Maximum lassen
  return out.battle ? { ...out, battle: { ...out.battle, teamHp: Math.min(out.battle.teamHp, G.teamStats(out).hp) } } : out;
}

/** Löst die Invasion sofort aus. Die Saisonuhr springt an den Anfang der nächsten Saison, damit der Plan stimmig bleibt. */
export function devPurgeNow(state, now = Date.now()) {
  const toId = getSeason(state).id + 1;
  return purgeTransition(state, { toId, now, skew: seasonStart(toId) + 60 * 1000 - now });
}

export const devAddPoints = (state, n) => ({ ...state, season: { ...getSeason(state), points: Math.max(0, (getSeason(state).points ?? 0) + n) } });
/** Einen Tag vorspulen (Tageszähler, Bastion-Gutschrift und Nester-Schwund laufen mit). */
export const devSkipDay = (state, now = Date.now()) => {
  const s = getSeason(state);
  return settle({ ...state, season: { ...s, skew: (s.skew ?? 0) + DAY, lastSettle: (s.lastSettle ?? now) - DAY } }, now);
};
/** Test: Art des Ereignisses der laufenden Saison durchschalten. */
export function devCycleKind(state) {
  const ids = Object.keys(KINDS);
  const s = getSeason(state);
  const cur = cfg(state).kind;
  return { ...state, season: { ...s, devKind: ids[(ids.indexOf(cur) + 1) % ids.length] } };
}
export const devSetGalaxyTier = (state, tier) => ({ ...state, season: { ...getSeason(state), galaxyTier: Math.max(0, Math.min(2, tier)) } });
