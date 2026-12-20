// Flotte: Raumschiff (Flaggschiff), Raumstation und Kreuzer. Reine Logik, gibt neue Zustände zurück.
//
// Regeln (Owner 2026-12-10): Ohne Raumschiff kein Flug zu anderen Planeten (Hyperion, Galaxiekrieg).
// Die Raumstation ist deutlich teurer und koordiniert mehrere Schiffe (Kreuzer mit eigener Crew fliegen
// parallel eigene Operationen). Station in ein anderes System verlegen bleibt sehr teuer.
//
// state.fleet = { ship: true|false, plans: { ship, cruiser }, station: { system, moving: { to, left, total } } | null,
//                 cruisers: [{ id, crew: [charId], op: null | { planet, idx, left, total, travel, power, team } }] }
// Kreuzer-Operationen laufen in war.js (advanceWar) mit, Auflösung wie beim Flaggschiff.
// Purge: Schiffe UND Station werden zerstört (Baupläne bleiben). Neubau wie normal, aber günstiger und begrenzt:
// Station 60 %, Ausbau bis zur alten Stufe 50 % (darüber voller Preis), Schiffe/Kreuzer 50 %.
// Kreuzer können als Verteidigungsflotte auf einem besetzten Planeten stationiert werden (cruiser.post, flotilla.js).
import { zoneInfo, frontierReward, hasShip, spaceUnlocked, isAway, upgradeCost as levelUpCost, upgrade, teamMembers } from './engine.js';
import { WORLD } from './data.js';
import { SECTOR, SYSTEMS, HOME_SYSTEM, JUMPS } from './warData.js';
import * as W from './war.js';
import * as L from './landing.js';
import { spaceAssault, cruiserReady, defenseFleet, cruiserPost, cruiserType, escortsOf, escortSlots } from './flotilla.js';
import { FLEET as FLEET_SHIPS, CRUISER_TYPES, STATION_FOCI, focusDef } from './shipData.js';

export const FLEET = {
  // Preise: das Größere aus (x Endboss-Belohnung von Kepler-7) und (x Kills der vordersten Zone),
  // damit sie mit dem Fortschritt mitwachsen und nie zur Nebensache werden.
  ship: { boss: 1.2, kills: 80 },
  station: { boss: 12, kills: 800 },
  // Kreuzer: Preis des n-ten Kreuzers
  cruiser: [{ boss: 3, kills: 200 }, { boss: 5, kills: 330 }, { boss: 8, kills: 530 }, { boss: 12, kills: 800 }], // der 4. Kreuzer geht nur mit Kommandoposten
  // Station: Stufe = Dockplätze für Kreuzer. Ausbau auf Stufe 2/3 kostet x Stationspreis.
  docks: [1, 2, 3],
  upgrade: [0.8, 1.6],
  rebuild: 0.5, // Neubau eines Schiffs nach Bauplan (nach der Invasion): halber Preis
  rebuildStation: 0.6, // Neubau der Station nach der Invasion: x Stationspreis (Stufe 1)
  rebuildUpgrade: 0.5, // Ausbau bis zur früheren Stufe: halber Ausbaupreis, darüber voller Preis
  postGarrison: 1.1, // Garnison eines Planeten mit stationierter Verteidigungsflotte
  move: { mult: 3, time: 8 * 3600 }, // Station verlegen: x Stationspreis, Flugzeit
  crew: 3, // Crew je Kreuzer
  trainTo: 0.9, // Crew-Training: auf diesen Anteil des Einsatzteam-Durchschnittslevels
  stationGarrison: 1.15, // Garnisonen im Stationssystem
};

export const FLEET_CONTESTED = FLEET_SHIPS.contested;
export const SHIP_NAME = 'Vorhut';
export const STATION_NAME = 'Bastion';

export function getFleet(state) {
  const f = state.fleet ?? {};
  return { ship: hasShip(state), plans: f.plans ?? {}, station: f.station ?? null, cruisers: f.cruisers ?? [] };
}

const bossBase = () => {
  const p = WORLD[0];
  return zoneInfo(p.id, p.regions.at(-1).id, 20).bossReward;
};
const price = (state, c) => Math.round(Math.max(bossBase() * c.boss, frontierReward(state) * c.kills));

// ---------- Raumschiff ----------

export function shipCost(state) {
  const f = getFleet(state);
  return Math.round(price(state, FLEET.ship) * (f.plans.ship ? FLEET.rebuild : 1));
}

export const canBuildShip = (state) => spaceUnlocked(state) && !hasShip(state) && state.credits >= shipCost(state);

export function buildShip(state) {
  if (!canBuildShip(state)) return state;
  const f = getFleet(state);
  return {
    ...state,
    credits: state.credits - shipCost(state),
    fleet: { ...(state.fleet ?? {}), ship: true, plans: { ...f.plans, ship: true } },
  };
}

// ---------- Raumstation ----------

/** Voraussetzung: Schiff, Krieg begonnen und ein ganzer Planet besetzt (HQ). */
export function stationReady(state) {
  const war = W.getWar(state);
  return hasShip(state) && !!war.joined && SECTOR.planets.some((p) => war.sector[p.id]?.claimed);
}

/** Voller Stationspreis (Basis für Ausbau und Verlegen). */
export const stationFullCost = (state) => price(state, FLEET.station);
/** Früheste Station gab es schon (Bauplan, höchste erreichte Stufe) → Neubau günstiger. Alte Spielstände: beschädigte Station zählt als Bauplan. */
export const stationPlan = (state) => Math.max(state.fleet?.plans?.station ?? 0, state.fleet?.station?.damaged ? state.fleet.station.level ?? 1 : 0);
export const stationCost = (state) => Math.round(stationFullCost(state) * (stationPlan(state) ? FLEET.rebuildStation : 1));
// Beschädigte Stationen (Altspielstände vor 0.9.82) zählen als zerstört: Neubau nach Bauplan.
export const hasStation = (state) => !!state.fleet?.station && !state.fleet.station.damaged;
export const stationLevel = (state) => (hasStation(state) ? state.fleet.station.level ?? 1 : 0);
/** Einsatzbereit: gebaut, nicht beschädigt, nicht unterwegs. */
export const stationActive = (state) => hasStation(state) && !state.fleet.station.moving;
export const stationSystem = (state) => (stationActive(state) ? state.fleet.station.system : null);

/** Wrack der zerstörten Station (Invasion): bleibt sichtbar an der alten Position, bis die Station neu gebaut ist. Alte Spielstände: beschädigte Station. */
export function stationWreck(state) {
  const f = state.fleet;
  if (!f || hasStation(state)) return null;
  if (f.wreck) return f.wreck;
  return f.station?.damaged ? { system: f.station.system ?? HOME_SYSTEM, level: f.station.level ?? 1 } : null;
}

/** Neubau am Wrack, wenn dort noch ein eigener Planet steht (oder es das Heimatsystem ist), sonst im Heimatsystem. */
export function rebuildSystem(state) {
  const w = stationWreck(state);
  if (!w?.system || w.system === HOME_SYSTEM) return HOME_SYSTEM;
  const war = W.getWar(state);
  return SECTOR.planets.some((p) => p.system === w.system && war.sector?.[p.id]?.claimed) ? w.system : HOME_SYSTEM;
}

export const canBuildStation = (state) => stationReady(state) && !hasStation(state) && state.credits >= stationCost(state);

/** Die Station wird über dem Heimatsystem gebaut (nach der Invasion am Wrack, falls dort noch ein Planet dir gehört). Verlegen ist die große, teure Entscheidung. */
export function buildStation(state) {
  if (!canBuildStation(state)) return state;
  const f = getFleet(state);
  const { wreck, ...rest } = state.fleet ?? {};
  return {
    ...state,
    credits: state.credits - stationCost(state),
    fleet: {
      ...rest,
      plans: { ...f.plans, station: Math.max(f.plans.station ?? 0, 1) },
      station: { system: rebuildSystem(state), level: 1, moving: null, rebuilt: f.plans.rebuilds ?? 0 },
    },
  };
}

/** Ausbau: mehr Dockplätze (Stufe 2, 3). */
export function upgradeCost(state) {
  const lvl = stationLevel(state);
  const m = FLEET.upgrade[lvl - 1];
  if (m == null) return Infinity;
  const planned = lvl + 1 <= stationPlan(state); // Ausbau bis zur früheren Stufe: halber Preis
  return Math.round(stationFullCost(state) * m * (planned ? FLEET.rebuildUpgrade : 1));
}
export const canUpgradeStation = (state) => stationActive(state) && Number.isFinite(upgradeCost(state)) && state.credits >= upgradeCost(state);
export function upgradeStation(state) {
  if (!canUpgradeStation(state)) return state;
  const st = state.fleet.station;
  const level = (st.level ?? 1) + 1;
  const plans = { ...state.fleet.plans, station: Math.max(state.fleet.plans?.station ?? 0, level) };
  return { ...state, credits: state.credits - upgradeCost(state), fleet: { ...state.fleet, plans, station: { ...st, level } } };
}

/** Systeme, in die die Station verlegt werden kann: dort muss dir ein ganzer Planet gehören. */
export function moveTargets(state) {
  const war = W.getWar(state);
  const cur = state.fleet?.station?.system;
  const out = new Set();
  for (const p of SECTOR.planets) if (war.sector[p.id]?.claimed && p.system && p.system !== cur) out.add(p.system);
  if (cur !== HOME_SYSTEM) out.add(HOME_SYSTEM);
  return [...out];
}

export const moveCost = (state) => Math.round(stationFullCost(state) * FLEET.move.mult);

export function canMoveStation(state, sys) {
  const st = state.fleet?.station;
  return !!st && stationActive(state) && moveTargets(state).includes(sys) && !getFleet(state).cruisers.some((c) => c.op) && state.credits >= moveCost(state);
}

export function moveStation(state, sys) {
  if (!canMoveStation(state, sys)) return state;
  const total = FLEET.move.time;
  return {
    ...state,
    credits: state.credits - moveCost(state),
    fleet: { ...state.fleet, station: { ...state.fleet.station, moving: { to: sys, left: total, total } } },
  };
}

export const stationFocusDef = (state) => focusDef(hasStation(state) ? state.fleet.station.focus : null);
const focusRange = (state) => stationFocusDef(state).range;

/** Stationsreichweite: Stationssystem und die Systeme direkt hinter einem offenen Sprungpunkt. */
export function stationRange(state) {
  const sys = stationSystem(state);
  if (!sys) return [];
  const out = new Set([sys]);
  let edge = [sys];
  for (let hop = 0; hop <= focusRange(state); hop++) {
    const next = [];
    for (const [jid, j] of Object.entries(JUMPS)) {
      if (!W.jumpOpen(state, jid)) continue;
      const a = W.systemOf(j.from);
      const b = W.systemOf(j.to);
      if (edge.includes(a) && !out.has(b)) { out.add(b); next.push(b); }
      if (edge.includes(b) && !out.has(a)) { out.add(a); next.push(a); }
    }
    edge = next;
  }
  return [...out];
}

/** Garnisonen im Stationssystem halten besser (Versorgung aus dem Orbit). */
export const stationDefMult = (state, pid) =>
  (stationSystem(state) && stationSystem(state) === W.systemOf(pid) ? stationFocusDef(state).garrison : 1) * (defenseFleet(state, pid) ? FLEET.postGarrison : 1);

// ---------- Kreuzer ----------

export const cruiserSlots = (state) => (hasStation(state) ? (FLEET.docks[stationLevel(state) - 1] ?? FLEET.docks.at(-1)) + stationFocusDef(state).docks : 0);

export function cruiserCost(state) {
  const f = getFleet(state);
  const n = f.cruisers.length;
  if (n >= FLEET.cruiser.length) return Infinity;
  return Math.round(price(state, FLEET.cruiser[n]) * ((f.plans.cruiser ?? 0) > n ? FLEET.rebuild : 1));
}

export const canBuildCruiser = (state) => stationActive(state) && getFleet(state).cruisers.length < cruiserSlots(state) && state.credits >= cruiserCost(state);

export function buildCruiser(state, type = 'line') {
  if (!canBuildCruiser(state)) return state;
  const f = getFleet(state);
  const seq = (state.fleet.seq ?? 0) + 1;
  const cruisers = [...f.cruisers, { id: `k${seq}`, crew: [], op: null, ...(CRUISER_TYPES[type] && type !== 'line' ? { type } : {}) }];
  return {
    ...state,
    credits: state.credits - cruiserCost(state),
    fleet: { ...state.fleet, seq, cruisers, plans: { ...f.plans, cruiser: Math.max(f.plans.cruiser ?? 0, cruisers.length) } },
  };
}

// ---------- Umrüsten: Kreuzertyp und Stations-Ausrichtung ----------

/** Warum der Kreuzer nicht auf diesen Typ umgerüstet werden kann (null = geht). */
export function retypeBlock(state, cid, type) {
  const c = getFleet(state).cruisers.find((x) => x.id === cid);
  if (!c || !CRUISER_TYPES[type]) return 'Unbekannt';
  if (cruiserType(c) === type) return 'Schon dieser Typ';
  if (c.op) return 'Kreuzer ist unterwegs';
  if (cruiserPost(state, c)) return 'Erst ins Dock zurückholen';
  if (!stationActive(state)) return 'Station nicht einsatzbereit';
  const slots = escortSlots({ ...c, type });
  if (escortsOf(c).length > slots) return `Zu viele Begleitschiffe (${slots} Plätze): erst abwracken`;
  return null;
}
/** Umrüsten kostet einen Teil des Kreuzerpreises (Platz im Dock), nicht billig. */
export function retypeCost(state, cid) {
  const i = Math.max(0, getFleet(state).cruisers.findIndex((x) => x.id === cid));
  return Math.round(price(state, FLEET.cruiser[Math.min(i, FLEET.cruiser.length - 1)]) * FLEET_SHIPS.retype);
}
export const canRetype = (state, cid, type) => !retypeBlock(state, cid, type) && state.credits >= retypeCost(state, cid);
export function retypeCruiser(state, cid, type) {
  if (!canRetype(state, cid, type)) return state;
  const cost = retypeCost(state, cid);
  const cruisers = getFleet(state).cruisers.map((c) => {
    if (c.id !== cid) return c;
    const { type: _t, ...rest } = c;
    return type === 'line' ? rest : { ...rest, type };
  });
  return { ...state, credits: state.credits - cost, fleet: { ...state.fleet, cruisers } };
}

export const stationFocusId = (state) => (hasStation(state) ? state.fleet.station.focus ?? 'standard' : 'standard');
/** Warum die Station nicht umgerüstet werden kann (null = geht). */
export function refocusBlock(state, focus) {
  if (!STATION_FOCI[focus]) return 'Unbekannt';
  if (!stationActive(state)) return 'Station nicht einsatzbereit';
  if (stationFocusId(state) === focus) return 'Schon diese Ausrichtung';
  if (getFleet(state).cruisers.some((c) => c.op)) return 'Kreuzer müssen im Dock sein';
  if (getFleet(state).cruisers.length > FLEET.docks[stationLevel(state) - 1] + focusDef(focus).docks) return 'Mehr Kreuzer als Docks in dieser Ausrichtung';
  return null;
}
/** Umrüsten der Station: halber Stationspreis, in beide Richtungen (auch zurück zum Standard). */
export const refocusCost = (state) => Math.round(stationFullCost(state) * FLEET_SHIPS.refocus);
export const canRefocus = (state, focus) => !refocusBlock(state, focus) && state.credits >= refocusCost(state);
export function refocusStation(state, focus) {
  if (!canRefocus(state, focus)) return state;
  const { focus: _f, ...st } = state.fleet.station;
  return { ...state, credits: state.credits - refocusCost(state), fleet: { ...state.fleet, station: focus === 'standard' ? st : { ...st, focus } } };
}

/** Besetzt? Im Flottenmodus fliegt jeder Kreuzer mit eigener Besatzung (Soldaten sind keine Crew mehr), im Trupp-Spiel braucht er Crew. */
export const cruiserManned = (state, k) => !!k && (W.fleetWar(state) || !!k.crew?.length);

export const cruiserName = (i) => ['Kreuzer Speerspitze', 'Kreuzer Wachhund'][i] ?? `Kreuzer ${i + 1}`;
export const cruiserOf = (state, charId) => getFleet(state).cruisers.find((c) => c.crew.includes(charId)) ?? null;
export const onCruiser = (state, charId) => !!cruiserOf(state, charId);

/** Figur auf einen Kreuzer setzen oder abziehen (nicht im Einsatzteam, nicht in Garnison, nicht unterwegs). */
export function toggleCrew(state, cid, charId) {
  const f = getFleet(state);
  const k = f.cruisers.find((c) => c.id === cid);
  if (!k || k.op) return state;
  let crew;
  if (k.crew.includes(charId)) crew = k.crew.filter((x) => x !== charId);
  else {
    const c = state.roster.find((x) => x.id === charId);
    if (!c || state.team.includes(charId) || W.isGarrisoned(state, charId) || isAway(state, charId) || (state.base?.guards ?? []).includes(charId)) return state;
    if (k.crew.length >= FLEET.crew) return state;
    crew = [...k.crew, charId];
  }
  return { ...state, fleet: { ...state.fleet, cruisers: f.cruisers.map((c) => (c.id === cid ? { ...c, crew } : c)) } };
}

/** Ziel-Level fürs Crew-Training (Anteil am Durchschnitt des Einsatzteams). */
export function trainLevel(state) {
  const team = teamMembers(state);
  if (!team.length) return 1;
  return Math.max(1, Math.floor((team.reduce((n, c) => n + c.level, 0) / team.length) * FLEET.trainTo));
}

/** Kosten, um die Crew eines Kreuzers auf das Ziel-Level zu bringen (normale Upgrade-Preise). */
export function trainCost(state, cid) {
  const k = getFleet(state).cruisers.find((c) => c.id === cid);
  if (!k) return 0;
  const to = trainLevel(state);
  return k.crew.reduce((sum, id) => {
    const c = state.roster.find((x) => x.id === id);
    return c && c.level < to ? sum + levelUpCost(c, to - c.level) : sum;
  }, 0);
}

/** Crew trainieren: ein Knopf statt vieler Upgrades. Nur ganz, wenn bezahlbar. */
export function trainCrew(state, cid) {
  const cost = trainCost(state, cid);
  if (cost <= 0 || state.credits < cost) return state;
  const k = getFleet(state).cruisers.find((c) => c.id === cid);
  const to = trainLevel(state);
  let s = state;
  for (const id of k.crew) {
    const c = s.roster.find((x) => x.id === id);
    if (c && c.level < to) s = upgrade(s, id, to - c.level);
  }
  return s;
}

/** Freie Figuren für die Crew (bester zuerst). */
export function crewCandidates(state) {
  return state.roster
    .filter((c) => !state.team.includes(c.id) && !W.isGarrisoned(state, c.id) && !isAway(state, c.id) && !(state.base?.guards ?? []).includes(c.id))
    .sort((a, b) => b.level - a.level);
}

const targetBusy = (state, pid, idx) => {
  const war = W.getWar(state);
  if (war.op?.planet === pid && war.op.idx === idx) return true;
  return getFleet(state).cruisers.some((c) => c.op?.planet === pid && c.op.idx === idx);
};

/** Darf der Kreuzer dieses Gebiet angreifen? */
export function canCruiserAttack(state, cid, pid, idx) {
  const k = getFleet(state).cruisers.find((c) => c.id === cid);
  // Nur der Landungsträger nimmt im Flottenmodus Planeten ein (Kompanien an Bord), alte Kreuzer brauchen Crew
  const lander = L.isLander(k);
  if (!k || k.op || cruiserPost(state, k) || (lander ? L.landingBlock(state, cid) : W.fleetWar(state) || !cruiserManned(state, k)) || !stationSystem(state) || !cruiserReady(state, k)) return false;
  if (!stationRange(state).includes(W.systemOf(pid))) return false;
  if (targetBusy(state, pid, idx)) return false;
  return W.canAttack({ ...state, war: { ...W.getWar(state), op: null } }, pid, idx);
}

/** Kreuzer-Operation starten (eigene Crew, parallel zum Flaggschiff). */
export function startCruiserOp(state, cid, pid, idx) {
  if (!canCruiserAttack(state, cid, pid, idx)) return state;
  const f = getFleet(state);
  const k = f.cruisers.find((c) => c.id === cid);
  const { toll } = W.routeTo(state, pid);
  const fee = toll ? W.tollCost(pid, state) : 0;
  const lander = L.isLander(k);
  const crew = lander ? L.aboard(state, cid).filter((c) => !String(c.loaded).startsWith('g:')) : [];
  const total = Math.max(1, Math.round(W.opDuration(state, pid) * (lander ? L.timeFactor(state, crew) : 1)));
  const p = W.planetDef(pid);
  const name = cruiserName(f.cruisers.indexOf(k));
  // Zuerst die Raumschlacht gegen die Orbitalwache (flotilla.js). Verloren: Landung trotzdem, aber ohne Orbit-Vorteil
  // (Bodenkraft x0,85, Schiffe in Reparatur). Scheitert dann auch die Bodenschlacht, zieht sich der Kreuzer mit Verlusten zurück (war.js).
  const sa = spaceAssault(state, cid, pid);
  const contested = !sa.won;
  if (contested) sa.support = lander ? 1 - (1 - FLEET_SHIPS.contested) * (1 - Math.min(0.9, L.effects(state, cid).sabotage ?? 0)) : FLEET_SHIPS.contested; // Saboteure mildern den verlorenen Orbit
  const after = getFleet(sa.state);
  const op = { planet: pid, idx, left: total, total, travel: W.opTravel(state, pid), power: lander ? L.landingForce(state, crew).power : W.groupPower(state, k.crew), team: [...k.crew], toll, support: sa.support, contested, from: stationSystem(state), ...(lander ? { landing: crew.map((c) => c.id), carrier: cid } : {}) };
  const war = { ...sa.state.war };
  const orbit = contested ? ` ⚠️ Raumschlacht verloren: Landung ohne Orbit-Vorteil (${Math.round((sa.support - 1) * 100)} %), bei Niederlage Rückzug mit Verlusten.` : sa.support > 1 ? ` Orbit gesichert, Landung +${Math.round((sa.support - 1) * 100)} %.` : '';
  war.log = [`🚀 ${name}: Operation gegen ${idx === W.HQ ? 'das Hauptquartier' : p.regions[idx]} (${p.name}).${orbit}`, ...(war.log ?? [])].slice(0, 12);
  return {
    ...sa.state,
    credits: state.credits - fee,
    war,
    fleet: { ...sa.state.fleet, cruisers: after.cruisers.map((c) => (c.id === cid ? { ...c, op } : c)) },
  };
}

export function cancelCruiserOp(state, cid) {
  const f = getFleet(state);
  return { ...state, fleet: { ...state.fleet, cruisers: f.cruisers.map((c) => (c.id === cid ? { ...c, op: null } : c)) } };
}

/** Bester freier Kreuzer für ein Ziel (für den Knopf auf der Karte) oder null. */
export function cruiserFor(state, pid, idx) {
  const f = getFleet(state);
  const ok = f.cruisers.filter((c) => canCruiserAttack(state, c.id, pid, idx));
  ok.sort((a, b) => W.groupPower(state, b.crew) - W.groupPower(state, a.crew));
  return ok[0] ?? null;
}

// ---------- Zeit ----------

/** Station unterwegs: Zeit läuft (auch offline). Kreuzer-Operationen löst war.js auf. */
export function advanceFleet(state, dt) {
  const st = state.fleet?.station;
  if (!st?.moving) return state;
  const left = st.moving.left - dt;
  if (left > 0) return { ...state, fleet: { ...state.fleet, station: { ...st, moving: { ...st.moving, left } } } };
  const war = state.war ? { ...state.war, log: [`🛰️ Station ${STATION_NAME} im ${SYSTEMS[st.moving.to]?.name ?? 'Zielsystem'} angekommen.`, ...(state.war.log ?? [])].slice(0, 12) } : state.war;
  return { ...state, war, fleet: { ...state.fleet, station: { ...st, system: st.moving.to, moving: null } } };
}

// ---------- Purge ----------

/** Schiffe, Kreuzer und Station zerstört (Baupläne bleiben, Neubau günstiger und nur bis zur alten Stufe). */
export function purgeFleet(state) {
  if (!state.fleet && !state.war?.joined) return state.fleet;
  const f = getFleet(state);
  const st = f.station && !f.station.damaged ? f.station : null;
  return {
    plans: {
      ...f.plans,
      ship: f.plans.ship || f.ship,
      cruiser: Math.max(f.plans.cruiser ?? 0, f.cruisers.length),
      station: Math.max(stationPlan(state), st?.level ?? 0),
      rebuilds: (f.plans.rebuilds ?? 0) + (stationPlan(state) > 0 ? 1 : 0),
    },
    ship: false,
    station: null,
    wreck: st ? { system: st.system, level: st.level ?? 1 } : f.wreck ?? null,
    cruisers: [],
    seq: state.fleet?.seq ?? 0,
  };
}

/** Kurzfassung für Anzeigen. */
export function fleetSummary(state) {
  const f = getFleet(state);
  return {
    ship: f.ship,
    station: hasStation(state) ? f.station : null,
    cruisers: f.cruisers.length,
    busy: f.cruisers.filter((c) => c.op).length,
    stationSystemName: f.station ? SYSTEMS[f.station.system]?.name : null,
  };
}

// ---------- Zwischensequenzen (cutscenes.js) ----------

/** Nächste ungesehene Flotten-Sequenz: Station ausgebaut, repariert (Schiff/Station gebaut zeigt cutscenes.js über die Lagerstufen camp-ship/camp-station). */
export function fleetCutscene(state, seen) {
  const f = state.fleet;
  if (!f) return null;
  const st = f.station;
  const list = [
    st && (st.level ?? 1) >= 2 && { id: 'station-up-2', title: 'Neue Docks', text: `Schweißer arbeiten im Dreischichtbetrieb. ${STATION_NAME} bekommt einen zweiten Dockring, Platz für einen weiteren Kreuzer.`, themes: ['repair', 'station'] },
    st && (st.level ?? 1) >= 3 && { id: 'station-up-3', title: 'Flottenbasis', text: `Der dritte Ring schließt sich. ${STATION_NAME} ist jetzt eine echte Flottenbasis, und drei Kreuzer können gleichzeitig ausrücken.`, themes: ['repair', 'station'] },
    st && (st.rebuilt ?? 0) > 0 && { id: `station-rebuilt-${st.rebuilt}`, title: `${STATION_NAME} steht wieder`, text: `Die Verheerer haben die Station zerrissen. Aus den Trümmern und den alten Bauplänen wächst ${STATION_NAME} neu: Rumpf an Rumpf, Ring an Ring. Die Flotte hat wieder ein Zuhause.`, themes: ['repair', 'station'] },
  ].filter(Boolean);
  return list.find((c) => !seen(c.id)) ?? null;
}
