// Planetenbasis: feste Stellung auf dem Planeten, über dem deine Flotte kämpft.
//
// - Stufe ergibt sich aus dem Fortschritt auf dem Planeten: Feldlager -> Außenposten (Gebiet 1 erobert)
//   -> Festung (alle Gebiete erobert, also alle KI-Gegner des Planeten besiegt). Im Galaxiekrieg
//   ist das Hauptquartier eines Planeten seine Festung (dort reicht die Gebietsmehrheit, siehe war.js).
// - Von der Basis aus gehen Missionen los (ersetzen die alten Expeditionen): Kompanien fliegen zu Fuß oder mit einem
//   Begleitschiff der Flotte. Jede Missionsart hat eine eigene Belohnung (keine zwei mit gleicher Mechanik).
// - Kompanien, die fertig ausgebildet, nicht im Träger, nicht in einer Garnison und nicht auf Mission sind, halten Wache
//   und verteidigen die Basis gegen Überfälle. Entsandte Kompanien fehlen also der Verteidigung.
// - Verschanzung: Angreifer müssen offenes Gelände überqueren. Die Verteidiger schießen während des
//   Anlaufs, ohne getroffen zu werden (je größer die Basis, desto länger der Anlauf).
//
// Gespeichert in state.expeditions (laufende Missionen, Feldname aus Kompatibilität) und state.base.
import { frontierReward, regionCleared } from './engine.js';
import { anchorBoss, winChance } from './war.js';
import { aiSide, clash } from './warCombat.js';
import { WORLD } from './data.js';
import { getFlagship, ESCORTS } from './flagship.js';
import * as BK from './barracks.js';
import * as LD from './landing.js';

const H = 3600;

// ---------- Basis ----------

export const BASE_TIERS = [
  { id: 'camp', name: 'Feldlager', icon: '⛺', missions: 2, defenders: 3, approach: 3, desc: 'Zelte und Sandsäcke. Noch unentdeckt, keine Überfälle.' },
  { id: 'outpost', name: 'Außenposten', icon: '🏗️', missions: 3, defenders: 5, approach: 6, desc: 'Bunker und Wachtürme. Gegner des Planeten überfallen ihn.' },
  { id: 'fortress', name: 'Festung', icon: '🏰', missions: 4, defenders: 8, approach: 12, desc: 'Große Basis mit Mauern und Geschützstellungen.' },
];

export const newBase = () => ({ raidClock: RAID.interval, shield: 0, breach: 0, log: [], lastRaid: null });
export const getBase = (state) => state.base ?? newBase();
// Die Basis steht auf dem am weitesten ausgebauten Planeten (bei Gleichstand dem aktuellen):
// Wer mit dem Raumschiff nach Hyperion fliegt, behält seine Festung auf Kepler-7.
const levelOn = (state, p) => (p.regions.every((r) => regionCleared(state, p.id, r.id)) ? 2 : regionCleared(state, p.id, p.regions[0].id) ? 1 : 0);
const planetOf = (state) => {
  const here = WORLD.find((p) => p.id === (state.location?.planet ?? 'p1')) ?? WORLD[0];
  return WORLD.reduce((best, p) => (levelOn(state, p) > levelOn(state, best) ? p : best), here);
};

/** Stufe der Basis auf dem aktuellen Planeten (0 Feldlager, 1 Außenposten, 2 Festung). */
export function baseLevel(state, planet = planetOf(state)) {
  if (planet.regions.every((r) => regionCleared(state, planet.id, r.id))) return 2;
  if (regionCleared(state, planet.id, planet.regions[0].id)) return 1;
  return 0;
}
export const baseTier = (state) => BASE_TIERS[baseLevel(state)];
export const baseName = (state) => `${baseTier(state).name} ${planetOf(state).name}`;

/** Was fehlt zur nächsten Stufe (Text) oder null. */
export function nextTierHint(state) {
  const lvl = baseLevel(state);
  const p = planetOf(state);
  if (lvl === 0) return `${BASE_TIERS[1].icon} ${BASE_TIERS[1].name}: ${p.regions[0].name} erobern`;
  if (lvl === 1) {
    const left = p.regions.filter((r) => !regionCleared(state, p.id, r.id)).length;
    return `${BASE_TIERS[2].icon} ${BASE_TIERS[2].name}: alle Gebiete von ${p.name} erobern (noch ${left})`;
  }
  return null;
}

// ---------- Kompanien der Basis ----------
// Die Einheiten der Basis sind die Kompanien der Kaserne (barracks.js). Wache, Verteidigung und Missionen laufen über sie;
// Missionsschiffe sind die Begleitschiffe des Outlander.

/** Frei in der Basis: fertig ausgebildet, nicht im Träger, nicht in einer Garnison, nicht auf Mission. */
export const atBase = (state, id) => freeCompanies(state).some((c) => c.id === id);

/** Kompanien, die gerade auf einer Mission sind. */
export const missionIds = (state) => new Set((state.expeditions ?? []).flatMap((e) => e.crew ?? [e.charId]));
/** Frei in der Basis: fertig ausgebildet, nicht im Träger, nicht in einer Garnison, nicht auf Mission. */
export const freeCompanies = (state) => BK.readyCompanies(state).filter((c) => !c.loaded && !missionIds(state).has(c.id));
/** Alle Kompanien, die die Basis im Ernstfall aufbieten könnte (auch auf Mission oder im Träger, nicht in Garnisonen). */
const raidPool = (state) => BK.readyCompanies(state).filter((c) => !String(c.loaded ?? '').startsWith('g:'));
const byLevel = (a, b) => (b.level ?? 1) - (a.level ?? 1);
/** Fest eingeteilte Wachen (nur freie Kompanien zählen). */
export const guardIds = (state) => (getBase(state).guards ?? []).filter((id) => atBase(state, id));
export const isGuard = (state, charId) => guardIds(state).includes(charId);

/**
 * Verteidiger: zuerst die eingeteilten Wachen, freie Plätze füllen die stärksten übrigen freien Kompanien
 * automatisch auf. Wachen schlägt der Missionsvorschlag nicht vor.
 */
export function defenders(state) {
  const n = baseTier(state).defenders;
  const pinned = guardIds(state).map((id) => freeCompanies(state).find((c) => c.id === id)).filter(Boolean).slice(0, n);
  const rest = freeCompanies(state).filter((c) => !pinned.includes(c)).sort(byLevel);
  return [...pinned, ...rest].slice(0, n);
}

/** Wache ein-/austeilen (höchstens so viele wie Verteidigerplätze). */
export function toggleGuard(state, charId) {
  const base = getBase(state);
  const cur = guardIds(state);
  if (cur.includes(charId)) return { ...state, base: { ...base, guards: cur.filter((x) => x !== charId) } };
  if (!atBase(state, charId) || cur.length >= baseTier(state).defenders) return state;
  return { ...state, base: { ...base, guards: [...cur, charId] } };
}

// ---------- Missionen ----------

/**
 * Missionsarten: Kompanien fliegen mit einem Begleitschiff (ship = Klasse aus flagship.js ESCORTS, null = zu Fuß).
 * Jede Klasse hat genau eine Mission. Das Schiff bleibt im Verband (kämpft weiter), ist aber für eine zweite Mission belegt.
 * Der Schiffs-Level kürzt die Dauer wie früher der Fahrzeug-Level.
 */
export const MISSIONS = {
  recon: { name: 'Spähtrupp', icon: '🧭', ship: null, crew: [1, 1], hours: [1, 4, 8], desc: 'Eine Kompanie klärt zu Fuß auf: Credits.' },
  supply: { name: 'Nachschubflug', icon: '📦', ship: 'frigate', crew: [1, 3], hours: [1, 4, 8], desc: 'Fregatte fliegt bis zu 3 Kompanien: Credits für alle, +10 % Ladung.' },
  assault: { name: 'Vorstoß', icon: '💣', ship: 'bomber', crew: [2, 3], hours: [4], desc: 'Bomber setzt Sprengtrupps ab: der nächste Gebietsboss startet mit weniger Leben.' },
  rescue: { name: 'Bergung', icon: '🆘', ship: 'fighter', crew: [1, 2], hours: [6], desc: 'Jäger birgt Versprengte: eine neue Kompanie schließt sich an (kostenlos, wenn die Kaserne Platz hat).' },
  strike: { name: 'Luftschlag', icon: '🎯', ship: 'destroyer', crew: [1, 2], hours: [3], desc: 'Zerstörer bombardiert Gegnerlager: 12 Std. keine Überfälle auf die Basis.' },
  calibrate: { name: 'Drill', icon: '🔆', ship: null, crew: [1, 3], hours: [3], desc: 'Gemeinsame Übung: jede teilnehmende Kompanie steigt eine Stufe auf (kostenlos).' },
};
export const MISSION_IDS = Object.keys(MISSIONS);
const CREDITS_TYPES = ['recon', 'supply'];

// Credits-Missionen (Aufklärung-Formel). Playtest Runde 5: höchstens ~1/3 des Offline-Kampfeinkommens.
export const EXP_OPTIONS = [
  { hours: 1, mult: 1, label: '1 Std.' },
  { hours: 4, mult: 1.15, label: '4 Std.' },
  { hours: 8, mult: 1.3, label: '8 Std.' },
];
const BASE_PER_HOUR = 45;
export const EXP_LEVEL_CAP = 100;
export const EXP_INCOME_SHARE = 0.055; // je Kompanie und Stunde, vom Kampfeinkommen (Credits/s)
export const SUPPLY_CARGO = 1.1; // Ladefläche: +10 % auf die Credits der Fahrt
export const SUPPLY_EXTRA = 0.4; // Mitflieger 2 und 3 bringen je 40 % (Balancing: Missionen bleiben Zusatz)
export const CREDIT_SLOTS = 2; // höchstens 2 Credit-Missionen gleichzeitig, weitere Plätze für Sondermissionen
export const SHIP_MISSION = { perLevel: 0.04, maxCut: 0.36 }; // Schiffsstufe: Mission kürzer
export const BREACH = { base: 0.12, perLevel: 0.015, max: 0.3 }; // Vorstoß: Boss-Leben weniger
export const STRIKE_SHIELD = 12 * H;
/** Missionsplätze der Basis (Feldlager 2, Außenposten 3, Festung 4). */
export const missionSlots = (state) => baseTier(state).missions;
export const expList = (state) => state.expeditions ?? [];
export const crewOf = (e) => e.crew ?? [e.charId];

/** Credits einer Kompanie auf einer Credit-Mission (Aufklärung-Formel). */
export function expReward(state, companyId, hours) {
  // Kompanie-Stufe 1-10 entspricht dem früheren Figuren-Level 10-100
  const c = BK.companies(state).find((x) => x.id === companyId);
  const opt = EXP_OPTIONS.find((o) => o.hours === hours);
  if (!c || !opt) return 0;
  const lvl = (c.level ?? 1) * 10;
  const formula = BASE_PER_HOUR * hours * opt.mult * (1 + Math.min(lvl, EXP_LEVEL_CAP) / 100) * frontierReward(state);
  // Deckel: höchstens ein Anteil des tatsächlichen Kampfeinkommens (gleitender Mittelwert). Die Formel allein
  // hing nur an der vordersten Zone und überholte das Einkommen einer festsitzenden Flotte um das Mehrfache.
  const cap = state.incomeAvg === undefined ? Infinity : EXP_INCOME_SHARE * state.incomeAvg * H * hours * opt.mult;
  return Math.ceil(Math.min(formula, cap));
}

/** Begleitschiffe, die gerade auf Mission sind. */
export const shipsAway = (state) => expList(state).map((e) => e.ship).filter(Boolean);
/** Das beste freie Begleitschiff der Klasse oder null. */
export function freeShip(state, cls) {
  if (!cls) return null;
  const away = shipsAway(state);
  return [...getFlagship(state).escorts].filter((e) => e.type === cls && !away.includes(e.id)).sort((a, b) => b.level - a.level)[0] ?? null;
}
/** Schiffsstufe der Mission (0 = zu Fuß). */
const shipLevel = (state, m) => freeShip(state, m?.ship)?.level ?? 0;

/** Missionsdauer in Stunden: die Stufe des Begleitschiffs kürzt (bis −36 %). */
export function missionHours(state, type, hours) {
  const m = MISSIONS[type];
  const lvl = shipLevel(state, m);
  const cut = m?.ship ? Math.min(SHIP_MISSION.maxCut, SHIP_MISSION.perLevel * (lvl - 1)) : 0;
  return hours * (1 - cut);
}

/** Belohnung einer Mission: { credits, breach, recruit, shield, levels }. */
export function missionReward(state, type, crew, hours) {
  const m = MISSIONS[type];
  const lvl = shipLevel(state, m);
  if (type === 'recon') return { credits: expReward(state, crew[0], hours) };
  if (type === 'supply') {
    const each = crew.map((id) => expReward(state, id, hours)).sort((a, b) => b - a);
    return { credits: Math.ceil(each.reduce((n, x, i) => n + x * (i === 0 ? 1 : SUPPLY_EXTRA), 0) * SUPPLY_CARGO) };
  }
  if (type === 'assault') return { breach: Math.min(BREACH.max, BREACH.base + BREACH.perLevel * (lvl - 1) + 0.02 * (crew.length - 2)) };
  if (type === 'rescue') return { recruit: 1 };
  if (type === 'strike') return { shield: STRIKE_SHIELD };
  if (type === 'calibrate') return { levels: 1 };
  return {};
}

/** Warum eine Mission gerade nicht startet (null = geht). */
export function missionBlock(state, type, crew) {
  const m = MISSIONS[type];
  if (!m) return 'Unbekannt';
  return fleetMissionBlock(state, type, m, crew);
}

function fleetMissionBlock(state, type, m, crew) {
  if (expList(state).length >= missionSlots(state)) return 'Alle Missionsplätze belegt';
  if (CREDITS_TYPES.includes(type) && expList(state).filter((e) => CREDITS_TYPES.includes(e.type ?? 'recon')).length >= CREDIT_SLOTS) return `Höchstens ${CREDIT_SLOTS} Credit-Missionen`;
  if (m.ship) {
    const cls = ESCORTS[m.ship];
    if (!getFlagship(state).escorts.some((e) => e.type === m.ship)) return `${cls.icon} ${cls.name} fehlt`;
    if (!freeShip(state, m.ship)) return `${cls.icon} schon unterwegs`;
  }
  if (type === 'assault' && getBase(state).breach > 0) return 'Bresche liegt schon bereit';
  if (type === 'rescue') {
    if (!BK.hasBarracks(state)) return 'Erst die Kaserne bauen';
    if (BK.companies(state).length + expList(state).filter((e) => e.type === 'rescue').length >= BK.slotCount(state)) return 'Kaserne voll';
  }
  if (!crew || crew.length < m.crew[0]) return `Mindestens ${m.crew[0]} Kompanie${m.crew[0] > 1 ? 'n' : ''}`;
  if (crew.length > m.crew[1] || new Set(crew).size !== crew.length) return 'Zu viele Kompanien';
  if (!crew.every((id) => atBase(state, id))) return 'Kompanie nicht frei';
  return null;
}

/** Freie Kompanien für eine Mission, beste zuerst (Vorschlag im Sheet). */
export function suggestCrew(state, type) {
  const m = MISSIONS[type];
  return freeCompanies(state).filter((c) => !isGuard(state, c.id)).sort(byLevel).slice(0, m.crew[1]).map((c) => c.id);
}

export function sendMission(state, type, crew, hours, now = state.lastTick ?? Date.now()) {
  const m = MISSIONS[type];
  if (!m || !m.hours.includes(hours) || missionBlock(state, type, crew)) return state;
  const reward = missionReward(state, type, crew, hours);
  const ship = freeShip(state, m.ship);
  const e = { type, charId: crew[0], crew, ship: ship?.id ?? null, shipType: m.ship, start: now, hours: missionHours(state, type, hours), reward: reward.credits ?? 0, effect: reward };
  return { ...state, expeditions: [...expList(state), e] };
}

export function expStatus(state, now = state.lastTick ?? Date.now()) {
  return expList(state).map((e, index) => {
    const c = BK.companies(state).find((x) => x.id === e.charId);
    const total = e.hours * H * 1e3;
    // Geräteuhr zurückgestellt: nie länger als die Dauer, nie negativer Fortschritt
    const left = Math.min(total, Math.max(0, e.start + total - now));
    return { ...e, type: e.type ?? 'recon', index, char: c, left: left / 1000, progress: Math.max(0, Math.min(1, 1 - left / total)), ready: left <= 0 };
  });
}

export function claimExpedition(state, index, now = state.lastTick ?? Date.now(), rng = Math.random) {
  const e = expStatus(state, now)[index];
  if (!e || !e.ready) return state;
  const fx = e.effect ?? {};
  let s = {
    ...state,
    credits: state.credits + (e.reward ?? 0),
    expeditions: expList(state).filter((_, i) => i !== index),
    stats: { ...state.stats, expeditions: (state.stats?.expeditions ?? 0) + 1 },
  };
  const base = { ...getBase(s) };
  if (fx.breach) base.breach = Math.max(base.breach ?? 0, fx.breach);
  if (fx.shield) base.shield = Math.max(base.shield ?? 0, fx.shield);
  s = { ...s, base };
  if (fx.levels) {
    const b = BK.getBarracks(s);
    s = { ...s, barracks: { ...b, companies: b.companies.map((c) => (crewOf(e).includes(c.id) && c.level < BK.MAX_COMPANY_LEVEL ? { ...c, level: c.level + fx.levels } : c)) } };
  }
  if (fx.recruit !== undefined) {
    const g = BK.grantCompany(s, rng);
    if (g) s = { ...g, stats: { ...g.stats, rescued: (g.stats?.rescued ?? 0) + 1 } };
  }
  return s;
}

// ---------- Überfälle ----------

/**
 * interval: Sekunden zwischen Überfällen (echte Zeit, auch offline). relative: Stärke der Angreifer
 * als Anteil der voll besetzten Basis (empty: Anteil einer Stufe-1-Kompanie, wenn niemand da ist). loot: Beute bei Abwehr in Kills der vordersten Zone.
 * plunder: Anteil der Credits aus zurückgekehrten, nicht abgeholten Missionen, den Plünderer mitnehmen. tierMult: Festung ruft stärkere Angreifer (die volle Besetzung wächst sonst davon). steal: Anteil der Credits auf der Hand, den sie bei einer Niederlage zusätzlich erbeuten.
 */
export const RAID = { interval: 4 * H, relative: 1.0, empty: 0.15, roll: [0.85, 1.15], steep: 1.2, approachBonus: 0.02, loot: 25, plunder: 0.7, steal: 0.04, tierMult: [1, 1, 1.8], logSize: 5 };
const RAID_FACTIONS = ['rust', 'swarm', 'iron'];
export const raidsActive = (state) => baseLevel(state) >= 1;

/** Fraktion der Angreifer: wechselt mit dem Gebiet, in dem die Flotte steht. */
export function raidFaction(state) {
  const p = planetOf(state);
  const i = Math.max(0, p.regions.findIndex((r) => r.id === state.location?.region));
  return RAID_FACTIONS[i % RAID_FACTIONS.length];
}

/**
 * Kampfkraft der Angreifer (ohne Würfel): Anteil dessen, was deine Basis voll besetzt aufbieten könnte
 * (die stärksten Kompanien, auch wenn sie gerade auf Mission sind). Wer Kompanien losschickt,
 * verteidigt also schwächer gegen gleich starke Angreifer.
 */
export function raidPower(state) {
  const n = baseTier(state).defenders;
  const pool = raidPool(state).sort(byLevel).slice(0, n);
  if (!pool.length) return LD.rawPower(state, [{ level: 1 }]) * RAID.empty;
  return LD.rawPower(state, pool) * RAID.relative * (RAID.tierMult[baseLevel(state)] ?? 1);
}

/**
 * Abwehrchance der Basis gegen einen Überfall der Stärke `power`: Kompanien (Kraft, Pioniere), Anlauf-Beschuss
 * (die Verteidiger schießen, bevor die Angreifer heran sind; je größer die Basis, desto länger) und ein Begleitschiff,
 * das die Basis aus der Luft deckt. Bewusst weich (winChance), damit eine halb besetzte Basis noch eine Chance hat.
 */
export function raidClash(state, power = raidPower(state)) {
  const list = defenders(state);
  if (!list.length) return { chance: 0, approachDmg: 0, defenders: 0 };
  const fx = BK.landingEffects(state, list);
  const approach = 1 + RAID.approachBonus * baseTier(state).approach;
  const def = LD.rawPower(state, list) * (1 + (fx.garrison ?? 0)) * approach * (1 + shipDefense(state));
  return { chance: winChance(def, power), approachDmg: 0, defenders: list.length };
}

/**
 * Ein Begleitschiff (das beste freie) deckt die Basis aus der Luft: Verteidiger +6 % plus 1,5 % je Stufe (höchstens +25 %).
 * Ein Schiff auf Mission fehlt der Basis.
 */
export const SHIP_DEFENSE = { base: 0.06, perLevel: 0.015, max: 0.25 };
export function shipDefense(state) {
  const best = [...getFlagship(state).escorts].filter((e) => !shipsAway(state).includes(e.id)).sort((a, b) => b.level - a.level)[0];
  return best ? Math.min(SHIP_DEFENSE.max, SHIP_DEFENSE.base + SHIP_DEFENSE.perLevel * best.level) : 0;
}

/** Credits, die Plünderer bei einer Niederlage mitnehmen würden. */
export function plunderable(state, now = state.lastTick ?? Date.now()) {
  return expStatus(state, now).filter((e) => e.ready).reduce((n, e) => n + Math.floor((e.reward ?? 0) * RAID.plunder), 0);
}

/** Uhr der Basis vorstellen (dt Sekunden echte Zeit). Gibt { state, raid } zurück. */
export function advanceBase(state, dt, rng = Math.random) {
  let base = getBase(state);
  if (dt <= 0) return { state, raid: null };
  const shield = Math.max(0, (base.shield ?? 0) - dt);
  if (!raidsActive(state)) return { state: shield !== base.shield ? { ...state, base: { ...base, shield } } : state, raid: null };
  base = { ...base, shield, raidClock: (base.raidClock ?? RAID.interval) - dt };
  let s = { ...state, base };
  let raid = null;
  while (s.base.raidClock <= 0) {
    s.base = { ...s.base, raidClock: s.base.raidClock + RAID.interval };
    if ((s.base.shield ?? 0) > 0) continue; // Luftschlag: Gegnerlager zerstört
    raid = resolveRaid(s, rng);
    s = raid.state;
  }
  return { state: s, raid: raid?.result ?? null };
}

/** Einen Überfall jetzt auflösen (auch für den Testmodus). */
export function resolveRaid(state, rng = Math.random) {
  const [lo, hi] = RAID.roll;
  const power = raidPower(state) * (lo + (hi - lo) * rng());
  const { chance, defenders: n } = raidClash(state, power);
  const won = rng() < chance;
  const faction = raidFaction(state);
  let s = { ...state };
  let loot = 0;
  let lost = 0;
  if (won) {
    loot = Math.ceil(RAID.loot * frontierReward(state));
    s.credits = s.credits + loot;
  } else {
    const now = state.lastTick ?? Date.now();
    const ready = new Set(expStatus(state, now).filter((e) => e.ready).map((e) => e.index));
    s.expeditions = expList(state).map((e, i) => {
      if (!ready.has(i) || !e.reward) return e;
      const take = Math.floor(e.reward * RAID.plunder);
      lost += take;
      return { ...e, reward: e.reward - take };
    });
    const stolen = Math.floor(s.credits * RAID.steal);
    s.credits -= stolen;
    lost += stolen;
  }
  const result = { won, loot, lost, faction, defenders: n, chance, n: (state.stats?.raidsWon ?? 0) + (state.stats?.raidsLost ?? 0) + 1 };
  const text = won
    ? `🛡️ Überfall abgewehrt (${n} Verteidiger): +${loot} Credits Beute`
    : n === 0
      ? `🔥 Basis überrannt, niemand zur Verteidigung${lost ? `: ${lost} Credits geplündert` : ''}`
      : `🔥 Überfall nicht abgewehrt${lost ? `: ${lost} Credits geplündert` : ''}`;
  const base = getBase(s);
  s.base = { ...base, log: [text, ...(base.log ?? [])].slice(0, RAID.logSize), lastRaid: result };
  s.stats = { ...s.stats, raidsWon: (s.stats?.raidsWon ?? 0) + (won ? 1 : 0), raidsLost: (s.stats?.raidsLost ?? 0) + (won ? 0 : 1) };
  return { state: s, result };
}

/** Bresche des Vorstoßes für einen Boss verbrauchen: liefert Anteil weniger Leben. */
export const breachOf = (state) => getBase(state).breach ?? 0;

/** Kurzfassung für Chip und Hinweise. */
export function baseSummary(state, now = state.lastTick ?? Date.now()) {
  const st = expStatus(state, now);
  const base = getBase(state);
  return {
    tier: baseTier(state),
    level: baseLevel(state),
    running: st.length,
    ready: st.filter((e) => e.ready).length,
    slots: missionSlots(state),
    defenders: defenders(state).length,
    raids: raidsActive(state),
    shipDefense: shipDefense(state),
    nextRaid: base.raidClock ?? RAID.interval,
    shield: base.shield ?? 0,
    breach: base.breach ?? 0,
  };
}

