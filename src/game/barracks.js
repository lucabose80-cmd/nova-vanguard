// Kaserne und Kompanien (Etappe 3 des Kern-Umbaus, Owner 2026-12-19).
// Armeen werden nicht mehr als einzelne Soldaten angeworben, sondern als Kompanien gezielt ausgebildet. Jede Kompanie
// hat genau einen eigenen Landungseffekt (unsichtbar, nur Zahlen). Später (Etappe 4) lädt man sie in Landungsträger.
// Reine Logik, gibt neue Zustände zurück. Die alten Soldaten (state.roster) werden nicht umgewandelt.
//
// state.barracks = {
//   level: 0 (nicht gebaut) bis 3,
//   companies: [{ id, type, origin|null, level, readyAt (ms, Ausbildung läuft bis dahin), loaded (Träger-Id | null) }]
// }
import { frontierReward } from './engine.js';
import { regionsCleared } from './flagship.js';
import { ORIGINS } from './data.js';
import { ORIGIN_RING } from './matchup.js';
import { skillValue } from './war.js';

export const MAX_LEVEL = 3;
export const MAX_COMPANY_LEVEL = 10;

/**
 * Die 8 Kompanien. Jeder Effekt hat einen eigenen Schlüssel (Owner-Regel: keine zwei Boni dürfen dasselbe tun).
 * base: Wirkung auf Stufe 1, jede weitere Stufe +STEP (Anteil der Grundwirkung). open: ab welcher Kaserne-Stufe.
 */
export const COMPANIES = {
  assault: { name: 'Sturmkompanie', icon: '⚔️', open: 1, key: 'assault', base: 0.12, desc: (v) => `Stürmt vorne: +${pct(v)} Angriffskraft bei Landungen` },
  shield: { name: 'Schildkompanie', icon: '🛡️', open: 1, key: 'cover', base: 0.1, desc: (v) => `Deckt die Landung: ${pct(v)} weniger Verluste` },
  medic: { name: 'Sanitätskompanie', icon: '🩺', open: 1, key: 'recover', base: 0.15, desc: (v) => `Rettet Gefallene: ${pct(v)} der Verluste kehren zurück` },
  armor: { name: 'Panzerkompanie', icon: '🚜', open: 2, key: 'breach', base: 0.15, desc: (v) => `Walzt Bunker nieder: ${pct(v)} der Garnisons-Befestigung wird ignoriert` },
  recon: { name: 'Aufklärer', icon: '🔭', open: 2, key: 'recon', base: 0.1, desc: (v) => `Kundschaften aus: Garnison vor der Landung sichtbar, erster Schlag +${pct(v)}` },
  engineers: { name: 'Pioniere', icon: '🔧', open: 2, key: 'garrison', base: 0.12, desc: (v) => `Bauen sofort Stellungen: Garnison nach der Eroberung ${pct(v)} stärker` },
  saboteurs: { name: 'Saboteure', icon: '💣', open: 3, key: 'sabotage', base: 0.1, desc: (v) => `Schalten Verteidigung aus: Orbitalwachen und Stationsschilde ${pct(v)} schwächer` },
  airborne: { name: 'Luftlandekompanie', icon: '🪂', open: 3, key: 'airdrop', base: 0.15, desc: (v) => `Springt direkt ab: Landung ${pct(v)} schneller` },
};
export const COMPANY_IDS = Object.keys(COMPANIES);
export const STEP = 0.12;
/** Fraktions-Kompanie (ab Kaserne 2): zusätzlich Konterwirkung gegen die Fraktion, die im Ring von der eigenen geschlagen wird. */
export const FACTION = { open: 2, counter: 0.15, costMult: 1.6, timeMult: 2 };

export const KASERNE = {
  name: 'Kaserne',
  slots: [0, 3, 5, 8], // Kompanien insgesamt je Stufe
  parallel: [0, 1, 2, 3], // gleichzeitige Ausbildungen
  need: [0, 1, 3, 5], // eroberte Gebiete je Stufe
  cost: { kills: [0, 40, 120, 400], min: [0, 600, 12000, 150000] },
};
export const TRAIN = { kills: 30, min: 400, growth: 1.5, ms: 10 * 60 * 1000, levelKills: 6, levelMin: 60, levelGrowth: 1.12 };

const pct = (v) => `${Math.round(v * 100)} %`;
const priceOf = (state, kills, min) => Math.round(Math.max(min, frontierReward(state) * kills));

// ---------- Zustand ----------

export const getBarracks = (state) => ({ level: 0, companies: [], ...(state.barracks ?? {}) });
const put = (state, b) => ({ ...state, barracks: b });
const now = (state) => state.lastTick ?? 0;
export const barracksLevel = (state) => getBarracks(state).level;
export const hasBarracks = (state) => barracksLevel(state) > 0;
export const slotCount = (state) => KASERNE.slots[barracksLevel(state)];
export const originName = (o) => ORIGINS[o]?.short ?? null;

/** Fraktion, gegen die eine Fraktions-Kompanie den Konterbonus hat (Ring, siehe matchup.js). */
export const counterOrigin = (origin) => {
  const i = ORIGIN_RING.indexOf(origin);
  return i < 0 ? null : ORIGIN_RING[(i + 1) % ORIGIN_RING.length];
};

/** Fertig ausgebildet? */
export const isReady = (state, c) => (c.readyAt ?? 0) <= now(state);
export const companies = (state) => getBarracks(state).companies.filter((c) => COMPANIES[c.type]);
export const readyCompanies = (state) => companies(state).filter((c) => isReady(state, c));
export const training = (state) => companies(state).filter((c) => !isReady(state, c));

/** Wirkung einer Kompanie ({ key, value, counter? }) auf ihrer Stufe. */
export function companyEffect(c) {
  const d = COMPANIES[c.type];
  const v = d.base * (1 + STEP * ((c.level ?? 1) - 1));
  return { key: d.key, value: v, ...(c.origin ? { counterVs: counterOrigin(c.origin), counter: FACTION.counter * (1 + STEP * ((c.level ?? 1) - 1)) } : {}) };
}
export const companyName = (c) => `${COMPANIES[c.type].name}${c.origin ? ` (${originName(c.origin)})` : ''}`;

/**
 * Summe der Landungseffekte der übergebenen Kompanien (Etappe 4: die im Träger geladenen), nur fertig ausgebildete.
 * Gleiche Kompanien addieren sich mit abnehmendem Ertrag nicht, sondern einfach (der Träger begrenzt die Zahl).
 */
export function landingEffects(state, list) {
  const out = {};
  for (const c of list) {
    if (!COMPANIES[c.type] || !isReady(state, c)) continue;
    const e = companyEffect(c);
    out[e.key] = (out[e.key] ?? 0) + e.value;
    if (e.counterVs) out.counter = { ...(out.counter ?? {}), [e.counterVs]: (out.counter?.[e.counterVs] ?? 0) + e.counter };
  }
  return out;
}

// ---------- Kaserne bauen und ausbauen ----------

export function kaserneCost(state) {
  const l = barracksLevel(state);
  if (l >= MAX_LEVEL) return null;
  return priceOf(state, KASERNE.cost.kills[l + 1], KASERNE.cost.min[l + 1]);
}
export function kaserneLock(state) {
  const l = barracksLevel(state);
  if (l >= MAX_LEVEL) return 'Voll ausgebaut';
  const need = KASERNE.need[l + 1];
  if (regionsCleared(state) < need) return need === 1 ? 'Erst den ersten Gebietsboss besiegen' : `Erst ${need} Gebiete erobern`;
  return null;
}
export const canUpgradeKaserne = (state) => !kaserneLock(state) && state.credits >= kaserneCost(state);
export function upgradeKaserne(state) {
  if (!canUpgradeKaserne(state)) return state;
  const b = getBarracks(state);
  return { ...put(state, { ...b, level: b.level + 1 }), credits: state.credits - kaserneCost(state) };
}

// ---------- Ausbilden ----------

export function trainCost(state, origin = null) {
  const n = companies(state).length;
  const base = priceOf(state, TRAIN.kills, TRAIN.min) * Math.pow(TRAIN.growth, n);
  // Kommando-Skill Ausbildung: günstigere Kompanien
  return Math.round(base * (origin ? FACTION.costMult : 1) * (1 - skillValue(state, 'recruiting')));
}
export const trainTime = (origin = null) => TRAIN.ms * (origin ? FACTION.timeMult : 1);

/** Warum die Ausbildung gerade nicht geht (null = möglich, abgesehen vom Geld). */
export function trainLock(state, type, origin = null) {
  const d = COMPANIES[type];
  const l = barracksLevel(state);
  if (!d) return 'Unbekannte Kompanie';
  if (l < 1) return 'Erst die Kaserne bauen';
  if (d.open > l) return `Kaserne Stufe ${d.open} nötig`;
  if (origin) {
    if (!ORIGINS[origin]) return 'Unbekannte Fraktion';
    if (l < FACTION.open) return `Fraktions-Kompanien ab Kaserne Stufe ${FACTION.open}`;
  }
  if (companies(state).length >= slotCount(state)) return 'Kaserne voll, ausbauen';
  if (training(state).length >= KASERNE.parallel[l]) return 'Alle Ausbildungsplätze belegt';
  return null;
}
export const canTrain = (state, type, origin = null) => !trainLock(state, type, origin) && state.credits >= trainCost(state, origin);

let seq = 0;
const companyId = () => `k${Date.now().toString(36)}${(seq++).toString(36)}`;

export function trainCompany(state, type, origin = null) {
  if (!canTrain(state, type, origin)) return state;
  const b = getBarracks(state);
  const c = { id: companyId(), type, origin: origin ?? null, level: 1, readyAt: now(state) + trainTime(origin), loaded: null };
  return { ...put(state, { ...b, companies: [...b.companies, c] }), credits: state.credits - trainCost(state, origin) };
}

/** Fertigstellung sofort, gegen Credits (Rest der Zeit): 1 Credit-Anteil je Minute, damit aktive Spieler nicht warten müssen. */
export function rushCost(state, id) {
  const c = companies(state).find((x) => x.id === id);
  if (!c || isReady(state, c)) return null;
  const min = Math.ceil((c.readyAt - now(state)) / 60000);
  return Math.round(trainCost(state, c.origin) * 0.05 * min);
}
export function rushCompany(state, id) {
  const cost = rushCost(state, id);
  if (cost == null || state.credits < cost) return state;
  const b = getBarracks(state);
  return { ...put(state, { ...b, companies: b.companies.map((c) => (c.id === id ? { ...c, readyAt: now(state) } : c)) }), credits: state.credits - cost };
}

// ---------- Stufen ----------

export function levelCost(state, c) {
  return Math.round(priceOf(state, TRAIN.levelKills, TRAIN.levelMin) * Math.pow(TRAIN.levelGrowth, c.level - 1));
}
export function levelLock(state, c) {
  if (!isReady(state, c)) return 'Noch in Ausbildung';
  if (c.level >= MAX_COMPANY_LEVEL) return 'Höchste Stufe';
  return null;
}
export const canLevel = (state, id) => { const c = companies(state).find((x) => x.id === id); return !!c && !levelLock(state, c) && state.credits >= levelCost(state, c); };
export function levelCompany(state, id) {
  if (!canLevel(state, id)) return state;
  const b = getBarracks(state);
  const c = b.companies.find((x) => x.id === id);
  return { ...put(state, { ...b, companies: b.companies.map((x) => (x.id === id ? { ...x, level: x.level + 1 } : x)) }), credits: state.credits - levelCost(state, c) };
}

// ---------- Entlassen ----------

export function dismissCompany(state, id) {
  const b = getBarracks(state);
  if (!b.companies.some((c) => c.id === id)) return state;
  return put(state, { ...b, companies: b.companies.filter((c) => c.id !== id) });
}

// ---------- Laden in Landungsträger (Etappe 4) ----------

/** Kompanien im Träger. carrier = Träger-Id (Kreuzer-Id). */
export const loadedIn = (state, carrier) => companies(state).filter((c) => c.loaded === carrier);
export const unloaded = (state) => readyCompanies(state).filter((c) => !c.loaded);
/** Ist die Kompanie auf einer Basis-Mission (base.js)? */
export const onMission = (state, id) => (state.expeditions ?? []).some((e) => (e.crew ?? [e.charId]).includes(id));
/** Kostenlose Kompanie (Bergung): zufälliger freigeschalteter Typ, Stufe 1, sofort bereit. null, wenn die Kaserne voll ist. */
export function grantCompany(state, rng = Math.random) {
  const b = getBarracks(state);
  if (!hasBarracks(state) || b.companies.length >= slotCount(state)) return null;
  const open = COMPANY_IDS.filter((t) => COMPANIES[t].open <= b.level);
  const c = { id: companyId(), type: open[Math.floor(rng() * open.length)], origin: null, level: 1, readyAt: now(state), loaded: null };
  return put(state, { ...b, companies: [...b.companies, c] });
}
export function loadLock(state, id, carrier, capacity) {
  const c = companies(state).find((x) => x.id === id);
  if (!c) return 'Unbekannte Kompanie';
  if (!isReady(state, c)) return 'Noch in Ausbildung';
  if (c.loaded) return 'Schon geladen';
  if (onMission(state, id)) return 'Auf Mission';
  if (loadedIn(state, carrier).length >= capacity) return 'Träger voll';
  return null;
}
export function loadCompany(state, id, carrier, capacity) {
  if (loadLock(state, id, carrier, capacity)) return state;
  const b = getBarracks(state);
  return put(state, { ...b, companies: b.companies.map((c) => (c.id === id ? { ...c, loaded: carrier } : c)) });
}
export function unloadCompany(state, id) {
  const b = getBarracks(state);
  return put(state, { ...b, companies: b.companies.map((c) => (c.id === id ? { ...c, loaded: null } : c)) });
}

// ---------- Saison-Ende (Invasion) ----------

/** Die Kaserne überlebt beschädigt: Stufe höchstens 1, Kompanien verlieren die Hälfte ihrer Stufen, geladene werden ausgeladen. */
export function purgeBarracks(state, plan = null) {
  if (!state.barracks) return state.barracks;
  const b = getBarracks(state);
  const level = Math.min(1, b.level);
  // Plan der Invasion (season.planPurge): Überlebende nach Kontingent; Bunker-Kompanien behalten ihre Stufe, die übrigen halbe
  const keep = plan ? b.companies.filter((c) => plan.survivors.includes(c.id)) : b.companies;
  const bunkered = new Set(plan?.grace ? keep.map((c) => c.id) : plan?.bunkered ?? []); // Schonfrist: alle behalten die Stufe
  const companiesKept = keep.slice(0, KASERNE.slots[level]).map((c) => ({ ...c, level: bunkered.has(c.id) ? c.level : Math.max(1, Math.ceil(c.level / 2)), loaded: null }));
  return { ...b, level, companies: companiesKept };
}
