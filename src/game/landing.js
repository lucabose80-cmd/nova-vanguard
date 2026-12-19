// Landungsträger und Invasion (Etappe 4 des Kern-Umbaus, Owner 2026-12-19).
// Nur der Landungsträger (Kreuzertyp `lander`, shipData.js) nimmt Planeten ein. Er lädt Kompanien (barracks.js),
// die Landung läuft unsichtbar: Das Ergebnis kommt allein aus den Kompanie-Effekten. Nach der Eroberung bleibt eine
// Kompanie als Garnison zurück (state.barracks.companies[].loaded = 'g:<planet>'). Reine Logik, gibt neue Zustände zurück.
//
// Die Landungsstärke wächst mit dem Kern (Geschütze/Rumpf des Outlander im Verhältnis zum letzten Boss von Kepler-7),
// damit Invasionen mit dem Spielfortschritt mithalten, so wie früher der Trupp mit seinen Stufen.
import { cruiserTypeDef } from './shipData.js';
import * as B from './barracks.js';
import * as W from './war.js';
import * as F from './fleet.js';
import { flagshipParts } from './flagship.js';
import { WAR, SECTOR } from './warData.js';
import { WORLD } from './data.js';
import { orbitFree } from './flotilla.js';
import { attackDefMult } from './world.js';
import { campaignCleared } from './occupation.js';

export const LAND = {
  base: 2, // Plätze im Träger, dazu die Kasernenstufe (3 bis 5)
  power: 0.45, // Kompanie Stufe 1 = so viel der Tier-1-Garnison (bei Stütze 1)
  supportMin: 0.6, supportMax: 1000, // Stütze durch den Flottenkern
  lossChance: { won: 0.25, lost: 0.6 }, // Chance je Kompanie auf einen Stufenverlust
  maxAirdrop: 0.5, // Luftlande verkürzt die Landung höchstens um die Hälfte
  scoutBlur: 0.1, // ohne Aufklärer zeigt die Anzeige die Siegchance nur grob (10-%-Schritte)
};

export const isLanderType = (type) => !!cruiserTypeDef(type).landing;
export const isLander = (c) => !!c && isLanderType(c.type);
export const garrisonKey = (pid) => `g:${pid}`;

/** Kompanien zu Ids (nur vorhandene). */
export const companiesOf = (state, ids) => B.companies(state).filter((c) => ids.includes(c.id));

/** Plätze im Träger. */
export const capacity = (state) => LAND.base + B.barracksLevel(state);
export const aboard = (state, cid) => B.loadedIn(state, cid);

/** Landungsträger (Stationskreuzer) des Spielers. */
export const landers = (state) => F.getFleet(state).cruisers.filter(isLander);

// ---------- Laden ----------

export function loadBlock(state, cid, id) {
  const k = F.getFleet(state).cruisers.find((c) => c.id === cid);
  if (!isLander(k)) return 'Nur Landungsträger laden Kompanien';
  if (k.op) return 'Träger ist unterwegs';
  return B.loadLock(state, id, cid, capacity(state));
}
export const canLoad = (state, cid, id) => !loadBlock(state, cid, id);
export const load = (state, cid, id) => (canLoad(state, cid, id) ? B.loadCompany(state, id, cid, capacity(state)) : state);

/** Aus dem Träger oder von einer Garnison holen (Träger/Planet dürfen nicht unterwegs sein). */
export function unloadBlock(state, id) {
  const c = B.companies(state).find((x) => x.id === id);
  if (!c?.loaded) return 'Nicht stationiert';
  const k = F.getFleet(state).cruisers.find((x) => x.id === c.loaded);
  if (k?.op) return 'Träger ist unterwegs';
  return null;
}
export const unload = (state, id) => (unloadBlock(state, id) ? state : B.unloadCompany(state, id));

// ---------- Garnison ----------

export const garrison = (state, pid) => B.companies(state).filter((c) => c.loaded === garrisonKey(pid) && B.isReady(state, c));

/** Eigene Planeten, auf denen Kompanien stehen dürfen (erobert oder Kampagnenplanet). */
export function holdsPlanet(state, pid) {
  const war = W.getWar(state);
  const sp = war.sector?.[pid];
  if (sp && (sp.claimed || W.hqOwner(sp) === W.PLAYER_ID || W.playerRegions(war, pid) > 0)) return true;
  return false;
}

export function garrisonBlock(state, id, pid) {
  const c = B.companies(state).find((x) => x.id === id);
  if (!c) return 'Unbekannte Kompanie';
  if (!B.isReady(state, c)) return 'Noch in Ausbildung';
  if (c.loaded === garrisonKey(pid)) return 'Schon dort';
  if (B.onMission(state, id)) return 'Auf Mission';
  if (c.loaded) {
    const k = F.getFleet(state).cruisers.find((x) => x.id === c.loaded);
    if (k?.op) return 'Träger ist unterwegs';
  }
  if (!holdsPlanet(state, pid) && !campaignCleared(state, pid)) return 'Nur auf eigenen Planeten';
  if (garrison(state, pid).length >= WAR.garrisonSize) return 'Garnison voll';
  return null;
}
export const canGarrison = (state, id, pid) => !garrisonBlock(state, id, pid);
export function garrisonCompany(state, id, pid) {
  if (garrisonBlock(state, id, pid)) return state;
  const b = B.getBarracks(state);
  return { ...state, barracks: { ...b, companies: b.companies.map((c) => (c.id === id ? { ...c, loaded: garrisonKey(pid) } : c)) } };
}

/** Kampfkraft der Garnison aus Kompanien (ohne Befestigungs- und Überdehnungsfaktoren, die legt war.js darüber). */
export function garrisonPower(state, pid) {
  const list = garrison(state, pid);
  if (!list.length) return 0;
  const fx = B.landingEffects(state, list);
  return rawPower(state, list) * (1 + (fx.garrison ?? 0));
}

// ---------- Stärke ----------

/** Stütze: Kern (Outlander) im Verhältnis zum Endboss von Kepler-7, nie unter supportMin. */
export function support(state) {
  const p = flagshipParts(state);
  const own = Math.sqrt(Math.max(0, p.atk) * Math.max(0, p.hp));
  const ref = W.anchorPower();
  return Math.min(LAND.supportMax, Math.max(LAND.supportMin, ref > 0 ? own / ref : 1));
}

const baseUnit = () => W.anchorPower() * WAR.garrison.base * LAND.power;
const levelFactor = (c) => 1 + B.STEP * ((c.level ?? 1) - 1);
/** Summe der Kompanien ohne Effekte (Bodenkraft). */
export function rawPower(state, list) {
  return list.reduce((s, c) => s + baseUnit() * levelFactor(c) * support(state), 0);
}

/** Bezugsgröße für die KI im Flottenmodus (ohne Bodentrupp): Bodenkraft aller fertigen Kompanien. */
export const referencePower = (state) => rawPower(state, B.readyCompanies(state));

/** Wirkungen der Kompanien im Träger (Schlüssel aus barracks.js). */
export const effects = (state, cid) => B.landingEffects(state, aboard(state, cid));

/**
 * Landungskraft: Bodenkraft, Sturm und erster Schlag der Aufklärer, Gefechtsvorteil gegen die Fraktion.
 * Rückgabe { power, fx }.
 */
export function landingForce(state, list, faction = null) {
  const fx = B.landingEffects(state, list);
  const counter = faction ? fx.counter?.[faction] ?? 0 : 0;
  const power = rawPower(state, list) * (1 + (fx.assault ?? 0)) * (1 + (fx.recon ?? 0)) * (1 + counter);
  return { power, fx };
}

/** Abwehr des Ziels: Garnison der Fraktion, Befestigung (Panzer ignorieren sie teilweise), Gelände, Orbit. */
export function landingDefense(state, pid, idx, fx = {}) {
  const war = W.getWar(state);
  const sp = war.sector[pid];
  const owner = W.ownerAt(sp, idx);
  const faction = W.isFaction(owner) ? owner : sp.lastAi ?? W.planetDef(pid).owner;
  const fort = (sp.fort ?? 0) * (1 - Math.min(1, fx.breach ?? 0));
  const orbit = orbitFree(state, pid) ? 0.8 : 1; // freier Orbit schwächt die Abwehr (wie orbitDefMult)
  return W.aiGarrisonPower(W.planetDef(pid).tier, faction, fort) * (idx === W.HQ ? WAR.hqMult : 1) * attackDefMult(war, pid) * orbit;
}

/** Siegchance einer Landung mit den Kompanien `list` gegen ein Gebiet (support: Orbit-Vorteil aus der Raumschlacht). */
export function landingChance(state, list, pid, idx, orbitSupport = 1) {
  const sp = W.getWar(state).sector[pid];
  const owner = W.ownerAt(sp, idx);
  const faction = W.isFaction(owner) ? owner : sp.lastAi ?? W.planetDef(pid).owner;
  const { power, fx } = landingForce(state, list, faction);
  return W.winChance(power * orbitSupport, landingDefense(state, pid, idx, fx));
}

/** Anzeige: mit Aufklärern genau, sonst grob gerundet. */
export function previewChance(state, list, pid, idx, orbitSupport = 1) {
  const ch = landingChance(state, list, pid, idx, orbitSupport);
  const exact = (B.landingEffects(state, list).recon ?? 0) > 0;
  return { chance: exact ? ch : Math.round(ch / LAND.scoutBlur) * LAND.scoutBlur, exact };
}

/** Zeitfaktor der Luftlande-Kompanien (1 = normal). */
export const timeFactor = (state, list) => 1 - Math.min(LAND.maxAirdrop, B.landingEffects(state, list).airdrop ?? 0);

// ---------- Einsatz ----------

export function landingBlock(state, cid) {
  const k = F.getFleet(state).cruisers.find((c) => c.id === cid);
  if (!isLander(k)) return 'Nur Landungsträger nehmen Planeten ein';
  if (!aboard(state, cid).length) return 'Keine Kompanie an Bord';
  return null;
}

/** Verluste nach der Landung: gewürfelt je Kompanie, Schild senkt sie, Sanität bringt sie zurück. */
export function casualties(state, ids, won, rng = Math.random) {
  const list = B.companies(state).filter((c) => ids.includes(c.id));
  const fx = B.landingEffects(state, list);
  const p = (won ? LAND.lossChance.won : LAND.lossChance.lost) * (1 - Math.min(0.9, fx.cover ?? 0));
  const out = [];
  for (const c of list) if (c.level > 1 && rng() < p && rng() >= Math.min(0.9, fx.recover ?? 0)) out.push({ id: c.id, to: c.level - 1 });
  return out;
}

export function applyCasualties(state, losses) {
  if (!losses?.length) return state;
  const b = B.getBarracks(state);
  const to = new Map(losses.map((l) => [l.id, l.to]));
  return { ...state, barracks: { ...b, companies: b.companies.map((c) => (to.has(c.id) ? { ...c, level: to.get(c.id) } : c)) } };
}

/** Nach einer Eroberung bleibt eine Kompanie als Garnison (Pioniere zuerst), wenn der Träger noch eine andere behält. */
export function leaveGarrison(state, cid, pid) {
  if (garrison(state, pid).length > 0) return state;
  const on = aboard(state, cid).filter((c) => B.isReady(state, c));
  if (on.length < 2) return state;
  const pick = [...on].sort((a, b) => (a.type === 'engineers' ? -1 : 0) - (b.type === 'engineers' ? -1 : 0) || a.level - b.level)[0];
  return garrisonCompany(state, pick.id, pid);
}

/** Alle Garnisonen auf Planeten, die nicht mehr dir gehören, lösen sich auf (Kompanien kehren heim). */
export function releaseLost(state) {
  const b = B.getBarracks(state);
  if (!b.companies.some((c) => String(c.loaded ?? '').startsWith('g:'))) return state;
  const companies = b.companies.map((c) => {
    if (!String(c.loaded ?? '').startsWith('g:')) return c;
    const pid = c.loaded.slice(2);
    return holdsPlanet(state, pid) || campaignCleared(state, pid) ? c : { ...c, loaded: null };
  });
  return { ...state, barracks: { ...b, companies } };
}

/** Planeten, auf denen Kompanien Garnison halten können: [{ pid, name }]. */
export function garrisonTargets(state) {
  const out = [];
  for (const p of WORLD) if (campaignCleared(state, p.id)) out.push({ pid: p.id, name: p.name });
  for (const p of SECTOR.planets) if (holdsPlanet(state, p.id)) out.push({ pid: p.id, name: p.name });
  return out;
}

/** Wo steht die Kompanie? { kind: 'home' | 'carrier' | 'garrison', cid?, pid?, label } */
export function whereIs(state, c) {
  if (!c.loaded) return { kind: 'home', label: 'In der Kaserne' };
  if (String(c.loaded).startsWith('g:')) {
    const pid = c.loaded.slice(2);
    const name = WORLD.find((p) => p.id === pid)?.name ?? SECTOR.planets.find((p) => p.id === pid)?.name ?? pid;
    return { kind: 'garrison', pid, label: `Garnison auf ${name}` };
  }
  const i = F.getFleet(state).cruisers.findIndex((k) => k.id === c.loaded);
  return { kind: 'carrier', cid: c.loaded, label: `An Bord: ${F.cruiserName(Math.max(0, i))}` };
}
