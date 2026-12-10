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
import { newWar, isGarrisoned } from './war.js';
import { WORLD, ZONES_PER_REGION, TEAM_SLOTS, VEHICLES } from './data.js';
import { SECTOR } from './warData.js';

const DAY = 24 * 3600 * 1000;
const WEEK = 7 * DAY;

export const SEASON = {
  // Fester Saisonplan für alle Spieler (Montag, 00:00 UTC). Saison n läuft [epoch + (n-1)·Länge, epoch + n·Länge).
  epoch: Date.UTC(2026, 11, 7),
  // Phasen in Reihenfolge; die letzte endet mit dem Purge.
  phases: [
    { id: 'reconquest', label: 'Rückeroberung', icon: '🚩', weeks: 4 },
    { id: 'omens', label: 'Vorboten', icon: '👁️', weeks: 2 },
    { id: 'purge', label: 'Der Purge', icon: '☠️', weeks: 1 },
  ],
  // Verluste: höchstens so viele überleben, mindestens die Hälfte fällt (zugunsten des Spielers gerundet)
  survivorBase: 4,
  contribMax: 3, // zusätzliche Überlebende für den eigenen Beitrag
  galaxyMax: 2, // zusätzliche Überlebende für das Galaxie-Ergebnis
  contribSteps: [100, 250, 500], // Beitragspunkte für Stufe 1, 2, 3
  bunkerBase: 1, // Bunkerplätze für alle (Teil des Kontingents), dazu je Beitragsstufe einer
  levelCap: 40, // Überlebende fallen höchstens auf dieses Level (etwa Gebiet 2 der Zielkurve)
  bunkerCap: 100, // Bunkerfiguren behalten bis zu diesem Level (etwa Gebiet 4)
  commanderSurvives: true,
  legendLevel: 25, // Gefallene ab diesem Level werden Ausbilder
  creditKeep: 20000, // fester Höchstbetrag, der für alle gleich bleibt
  rebuildCost: 0.25, // Neubau eines Fahrzeugs nach Bauplan kostet so viel vom Preis
  hangarTier: 1, // ab dieser Beitragsstufe bleibt ein Fahrzeug im Hangar
  memorialMax: 200,
  // Wiederaufbau: Credit-Tempo, das über rebuild.days linear ausläuft
  rebuild: { days: 4, base: 0.5, perTier: 0.25, creditsPerTier: 2000 },
  // Purge-Nester in der neuen Saison (Planeten, die nach dem Purge dem Purge gehören) und ihre Anfangsstärke
  nests: ['h2', 'w2', 'w3', 'w6', 'w8'],
  nestFort: 0.3,
  galaxyTiers: ['Gehalten', 'Zurückgeschlagen', 'Triumph'],
};

/** Schlüssel im Spielstand, die der Purge neu anlegt (außer den Verlusten an Crew, Fahrzeugen, Kampagne, Credits). */
export const SEASON_OWNED = ['war'];

export const SEASON_MS = SEASON.phases.reduce((a, p) => a + p.weeks * WEEK, 0);
export const seasonStart = (id) => SEASON.epoch + (id - 1) * SEASON_MS;
export const seasonEnd = (id) => seasonStart(id) + SEASON_MS;
export const seasonIdAt = (ms) => Math.max(1, Math.floor((ms - SEASON.epoch) / SEASON_MS) + 1);

// ---------- Zustand ----------

export function newSeasonState(id, skew = 0) {
  // points: Beitragspunkte, galaxyTier: 0-2 (Galaxie-Ergebnis), bunker: gewählte Figuren-IDs, rebuild: Wiederaufbau-Tempo
  return { id, skew, points: 0, galaxyTier: 0, bunker: [], rebuild: null, report: null };
}

export function newAccount() {
  // seasons: Archiv, memorial: Ehrenmal der Gefallenen, blueprints: Fahrzeug-Baupläne, veteran: gezählte Saisons
  return { seasons: [], memorial: [], blueprints: [], veteran: 0 };
}

export const getSeason = (state) => state.season ?? newSeasonState(1);
export const getAccount = (state) => state.account ?? newAccount();

/** Saisonuhr: echte Zeit plus Test-Verschiebung (nur im Dev-Modus ungleich 0). */
export const seasonNow = (state, now = Date.now()) => now + (getSeason(state).skew ?? 0);

/** Aktuelle Phase: { id, index, label, icon, left (ms bis zur nächsten Phase / zum Purge), seasonLeft }. */
export function phaseAt(state, now = Date.now()) {
  const t = seasonNow(state, now);
  const id = getSeason(state).id;
  let start = seasonStart(id);
  for (let i = 0; i < SEASON.phases.length; i++) {
    const p = SEASON.phases[i];
    const end = start + p.weeks * WEEK;
    if (t < end || i === SEASON.phases.length - 1) return { ...p, index: i, left: Math.max(0, end - t), seasonLeft: Math.max(0, seasonEnd(id) - t) };
    start = end;
  }
  return null;
}

// ---------- Beitrag und Kontingent ----------

export const contribTier = (points) => SEASON.contribSteps.filter((s) => points >= s).length;
export const seasonTier = (state) => contribTier(getSeason(state).points ?? 0);

/** Überlebens-Kontingent: Grundwert + Beitrag + Galaxie-Ergebnis (4 bis 9). */
export function survivorQuota(state) {
  const s = getSeason(state);
  const contrib = Math.min(SEASON.contribMax, contribTier(s.points ?? 0));
  const galaxy = Math.min(SEASON.galaxyMax, s.galaxyTier ?? 0);
  return { base: SEASON.survivorBase, contrib, galaxy, total: SEASON.survivorBase + contrib + galaxy };
}

/** Bunkerplätze (Teil des Kontingents, nicht zusätzlich). */
export const bunkerSlots = (state) => Math.min(survivorQuota(state).total, SEASON.bunkerBase + seasonTier(state));

export function commanderOf(state) {
  return state.roster.find((c) => c.commander) ?? state.roster.find((c) => c.traits?.includes('leader')) ?? state.roster[0];
}

/** Gültige Bunkerfiguren (höchstens bunkerSlots, nur Figuren, die es noch gibt). */
export function bunkerPick(state) {
  const ids = new Set(state.roster.map((c) => c.id));
  return (getSeason(state).bunker ?? []).filter((id, i, a) => ids.has(id) && a.indexOf(id) === i).slice(0, bunkerSlots(state));
}

export function toggleBunker(state, charId) {
  if (!state.roster.some((c) => c.id === charId)) return state;
  const s = getSeason(state);
  const cur = bunkerPick(state);
  const next = cur.includes(charId) ? cur.filter((x) => x !== charId) : cur.length < bunkerSlots(state) ? [...cur, charId] : cur;
  return next === cur ? state : { ...state, season: { ...s, bunker: next } };
}

/**
 * Wer überlebt, wer fällt, wenn der Purge jetzt käme. Kommandant und Bunkerfiguren zuerst, dann Figuren,
 * die nicht im Kampf standen (Trupp, Garnison), nach Level. Mindestens die Hälfte fällt.
 */
export function planPurge(state) {
  const n = state.roster.length;
  const q = survivorQuota(state);
  const keep = n === 0 ? 0 : Math.max(1, Math.min(Math.ceil(n / 2), q.total));
  const cmd = SEASON.commanderSurvives ? commanderOf(state) : null;
  const bunker = bunkerPick(state);
  const inFight = (c) => state.team.includes(c.id) || isGarrisoned(state, c.id);
  const rest = [...state.roster].sort((a, b) => Number(inFight(a)) - Number(inFight(b)) || b.level - a.level);
  const order = [];
  const add = (id) => id && !order.includes(id) && state.roster.some((c) => c.id === id) && order.push(id);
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
    fallen: state.roster.filter((c) => !survivors.includes(c.id)).map((c) => c.id),
    lossShare: n ? 1 - survivors.length / n : 0,
    hangar: seasonTier(state) >= SEASON.hangarTier,
  };
}

// ---------- Wiederaufbau-Bonus ----------

/** Zusätzlicher Credit-Faktor (0 bis rebuild.base + 3·perTier), läuft nach dem Purge linear aus. */
export function rebuildBonus(state) {
  const r = state.season?.rebuild;
  if (!r) return 0;
  const t = state.lastTick ?? 0;
  if (t >= r.end || t < r.start) return t < r.start ? r.bonus : 0;
  return r.bonus * (1 - (t - r.start) / (r.end - r.start));
}

// ---------- Neue Saison ----------

/** Karte der neuen Saison: Purge-Nester und KI, nie neutral. Der Heimatplanet Kepler-7 ist nicht Teil der Karte. */
export function newSeasonWar() {
  const war = newWar();
  for (const p of SECTOR.planets) {
    if (!SEASON.nests.includes(p.id)) continue;
    war.sector[p.id] = { ...war.sector[p.id], owners: p.regions.map(() => 'purge'), hq: 'purge', lastAi: 'purge', fort: SEASON.nestFort };
  }
  return war;
}

/** Fahrzeug, das im Hangar bleibt: das teuerste, das man besaß (bei Gleichstand das höhere Level). */
function hangarKeeper(g) {
  const ids = Object.keys(g.owned ?? {});
  ids.sort((a, b) => VEHICLES[b].cost - VEHICLES[a].cost || g.owned[b] - g.owned[a]);
  return ids[0] ?? null;
}

const levelCapFor = (bunkered, id) => (bunkered.includes(id) ? SEASON.bunkerCap : SEASON.levelCap);

/**
 * Der Purge: verbucht die Saison im Archiv, lässt die Crew fallen, zerstört Fahrzeuge, befällt die Kampagne,
 * deckelt Credits und legt die Karte der neuen Saison an. Ewiges (Erfolge, Kommando, Statistik, Kosmetik) bleibt.
 * opts.toId: Ziel-Saison (Standard: die nächste), opts.now: echte Zeit, opts.skew: neue Test-Verschiebung.
 */
export function purgeTransition(state, { toId, now = Date.now(), skew } = {}) {
  const old = getSeason(state);
  const acc = getAccount(state);
  const newId = toId ?? old.id + 1;
  const plan = planPurge(state);
  const tier = seasonTier(state);
  const fallenChars = state.roster.filter((c) => plan.fallen.includes(c.id));

  // Ehrenmal und Ausbilder
  const memorial = [
    ...fallenChars.map((c) => ({ name: c.name, classId: c.classId, rarity: c.rarity, origin: c.origin, level: c.level, season: old.id })),
    ...(acc.memorial ?? []),
  ].slice(0, SEASON.memorialMax);
  const cmd = state.command ?? undefined;
  const legends = fallenChars.filter((c) => c.level >= SEASON.legendLevel);
  const mentors = { ...(cmd?.mentors ?? {}) };
  for (const c of legends) mentors[c.classId] = (mentors[c.classId] ?? 0) + 1;
  const command = cmd ? { ...cmd, mentors } : cmd;

  // Crew: Überlebende, Level-Deckel
  const roster = state.roster
    .filter((c) => plan.survivors.includes(c.id))
    .map((c) => ({ ...c, level: Math.min(c.level, levelCapFor(plan.bunkered, c.id)) }));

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
  const r = SEASON.rebuild;
  const rebuild = { start: now, end: now + r.days * DAY, bonus: r.base + r.perTier * tier };
  const credits = Math.min(state.credits ?? 0, SEASON.creditKeep) + r.creditsPerTier * tier;

  const report = {
    seasonId: old.id, crew: plan.crew, kept: plan.survivors.length, fallen: plan.fallen.length, bunkered: plan.bunkered.length,
    points: old.points ?? 0, tier, galaxyTier: old.galaxyTier ?? 0, hangar: keeper, legends: legends.length, creditsKept: credits,
  };
  const veteranSeason = (old.points ?? 0) > 0;
  const account = {
    ...acc,
    seasons: [{ id: old.id, points: old.points ?? 0, tier, galaxyTier: old.galaxyTier ?? 0, veteran: veteranSeason, fallen: plan.fallen.length, kept: plan.survivors.length }, ...(acc.seasons ?? [])].slice(0, 50),
    memorial,
    blueprints,
    veteran: (acc.veteran ?? 0) + (veteranSeason ? 1 : 0),
  };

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
    expeditions: [],
    location: { planet: home, region: homeRegion, zone: `z${index}`, zoneIndex: index },
    season: { ...newSeasonState(newId, skew ?? old.skew ?? 0), rebuild, report },
  };
  // Trupp aus den Überlebenden, in alter Reihenfolge zuerst, danach nach Level; passend zu den Plätzen
  const byOld = state.team.filter((id) => plan.survivors.includes(id));
  const rest = roster.filter((c) => !byOld.includes(c.id)).sort((a, b) => b.level - a.level).map((c) => c.id);
  s = { ...s, team: [...byOld, ...rest].slice(0, TEAM_SLOTS.ground + TEAM_SLOTS.air) };
  s = { ...s, team: G.fitTeam(s) };
  if (s.team.length === 0 && roster[0]) s = { ...s, team: [roster[0].id] };
  s = { ...s, market: G.rollMarket(s) };
  return G.resetBattle(s);
}

/**
 * Prüft die Saisonuhr: Ist die Saison seit dem letzten Speichern zu Ende gegangen, kommt der Purge.
 * Gibt bei Wechsel { state, purged: true } zurück, sonst den unveränderten Stand.
 */
export function checkSeason(state, now = Date.now()) {
  const id = seasonIdAt(seasonNow(state, now));
  if (id > getSeason(state).id) return { state: purgeTransition(state, { toId: id, now }), purged: true };
  return { state, purged: false };
}

/** Saisonrückblick nach dem Purge gelesen. */
export const dismissReport = (state) => (state.season?.report ? { ...state, season: { ...state.season, report: null } } : state);

// ---------- Test-/Cheat-Funktionen (Dev-Panel) ----------

/** Springt zum Beginn der nächsten Phase der laufenden Saison. In der letzten Phase kommt der Purge. */
export function devNextPhase(state, now = Date.now()) {
  const ph = phaseAt(state, now);
  if (ph.index >= SEASON.phases.length - 1) return devPurgeNow(state, now);
  const s = getSeason(state);
  return { ...state, season: { ...s, skew: (s.skew ?? 0) + ph.left + 1000 } };
}

/** Löst den Purge sofort aus. Die Saisonuhr springt an den Anfang der nächsten Saison, damit der Plan stimmig bleibt. */
export function devPurgeNow(state, now = Date.now()) {
  const toId = getSeason(state).id + 1;
  return purgeTransition(state, { toId, now, skew: seasonStart(toId) + 60 * 1000 - now });
}

export const devAddPoints = (state, n) => ({ ...state, season: { ...getSeason(state), points: Math.max(0, (getSeason(state).points ?? 0) + n) } });
export const devSetGalaxyTier = (state, tier) => ({ ...state, season: { ...getSeason(state), galaxyTier: Math.max(0, Math.min(2, tier)) } });
