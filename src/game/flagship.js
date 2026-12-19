// Flottenkern (Etappe 1 des Umbaus, Owner 2026-12-19): Man startet als Outlander mit einem kaputten Kreuzer
// im Orbit über der Heimatwelt und arbeitet ihn Stück für Stück hoch. Der Kreuzer und seine Begleitschiffe
// ersetzen im Zonenkampf (PvE) den Trupp. Reine Logik, gibt neue Zustände zurück.
//
// state.flagship = {
//   guns: Stufe der Geschütze (Schaden), hull: Stufe des Rumpfs (Leben),
//   sys: { shields, armor, repair, engines, hangar } = Reparaturstufe 0 (kaputt) bis 3,
//   escorts: [{ id, type, level }]  (type aus ESCORTS)
// }
// Gebiete: Wie früher das Bodenfahrzeug braucht man ab Gebiet 2 ein Begleitschiff (Hangardeck reparieren).
// Planet: Der Sprungantrieb ist das bisherige Raumschiff (fleet.ship, fleet.js buildShip). Nach dem ganzen
// Planeten repariert, fliegt der Kreuzer nach Hyperion und in den Galaxiekrieg.
//
// Andocken später: Werft (mehrere Kreuzer/Typen, shipData.js CRUISER_TYPES), Kaserne/Kompanien (ersetzen
// state.roster für Landungen und Garnisonen), Landungsträger. Der Bodentrupp (roster/team) zählt bis dahin nur
// noch für Bodeneinsätze im Galaxiekrieg und für Lager/Missionen, nicht mehr im Orbitkampf.
import { levelMult, frontierReward, regionCleared } from './engine.js';
import { WORLD } from './data.js';
import { CRUISER_TYPES, cruiserTypeDef, typeMods, FLEET_LOOKS } from './shipData.js';
export { FLEET_LOOKS };

export const FLAGSHIP_NAME = 'Outlander';

// Kampfwerte auf Stufe 1, wachsen mit levelMult wie früher die Figuren.
export const GUNS = { atk: 40, cost: 50, growth: 1.095 };
export const HULL = { hp: 420, cost: 40, growth: 1.095 };

/**
 * Bordsysteme: jede Reparaturstufe (1-3) wirkt stärker. Jede Mechanik gibt es nur hier (Owner-Regel).
 * need: so viele eroberte Gebiete braucht die Stufe, kills/min: Preis (x Kills der vordersten Zone, mindestens).
 */
export const SYSTEMS = {
  shields: {
    name: 'Schildgitter', icon: '🛡️', values: [0.12, 0.22, 0.32],
    desc: (v) => `Schildblase schluckt Schaden bis ${pct(v)} des Rumpfs, lädt nach 4 s ohne Treffer`,
    need: [0, 3, 4],
  },
  armor: {
    name: 'Panzerung', icon: '🧱', values: [0.3, 0.5, 0.65],
    desc: (v) => `Rammstöße und Enterhaken (Nahkampf) ${pct(v)} schwächer`,
    need: [0, 3, 4],
  },
  repair: {
    name: 'Reparaturdeck', icon: '🔧', values: [0.35, 0.55, 0.75], heal: [0.006, 0.012, 0.02],
    desc: (v, i) => `Löscht Brände und Säure (${pct(v)} weniger), flickt ${pct(SYSTEMS.repair.heal[i], 1)} Rumpf pro Sekunde`,
    need: [1, 3, 4],
  },
  engines: {
    name: 'Triebwerke', icon: '🔥', values: [0.3, 0.5, 0.65],
    desc: (v) => `Weicht Flächenschlägen aus (${pct(v)} weniger Schaden)`,
    need: [1, 3, 4],
  },
  hangar: {
    name: 'Hangardeck', icon: '🛫', values: [1, 2, 3],
    desc: (v) => `${v} ${v === 1 ? 'Begleitschiff' : 'Begleitschiffe'} startbereit`,
    need: [1, 3, 4],
  },
};
export const SYSTEM_IDS = Object.keys(SYSTEMS);
export const MAX_STAGE = 3;
export const REPAIR_PRICE = { kills: [15, 40, 80], min: [150, 4000, 60000] };

/**
 * Begleitschiffe (Namen wie im Konterring der Raumschlachten, shipData.js). Jede Klasse hat genau eine eigene
 * Mechanik, dazu etwas Schaden und Leben, die mit ihrer Stufe wachsen.
 */
export const ESCORTS = {
  fighter: {
    name: 'Jäger', icon: '🛩️', atk: 16, hp: 120, interrupt: 1,
    desc: 'Fängt Ladeangriffe ab (unterbricht sie, der Gegner taumelt)',
  },
  frigate: {
    name: 'Fregatte', icon: '🛡️', atk: 12, hp: 260, intercept: 2,
    desc: 'Flak holt 2 Geschosse aus jeder Salve',
  },
  bomber: {
    name: 'Bomber', icon: '💣', atk: 18, hp: 140, pierce: 0.4,
    desc: 'Torpedos durchschlagen Panzerung (+40 % Durchschlag)',
  },
  destroyer: {
    name: 'Zerstörer', icon: '🚀', atk: 20, hp: 200, salvo: 3,
    desc: 'Breitseite alle 6 s mit dem 3-Fachen seines Schadens',
  },
};
export const ESCORT_IDS = Object.keys(ESCORTS);
export const MAX_ESCORTS = 5; // 3 Hangardeck-Stufen + 2 Träger-Plätze
export const ESCORT_PRICE = { kills: [20, 40, 80, 160, 320], min: [300, 5000, 80000, 600000, 4000000], level: 45, growth: 1.095, refit: 0.3, startShare: 0.5 };

const pct = (v, d = 0) => `${(v * 100).toFixed(d).replace('.', ',')} %`;

// ---------- Zustand ----------

export function newFlagship() {
  return { guns: 1, hull: 1, type: 'line', sys: Object.fromEntries(SYSTEM_IDS.map((k) => [k, 0])), escorts: [] };
}

/** Spielt dieser Spielstand mit Kreuzer (neuer Kern) statt mit dem Trupp? */
export const isFleetMode = (state) => !!state?.flagship;

export function getFlagship(state) {
  const f = state.flagship ?? newFlagship();
  return { ...f, type: CRUISER_TYPES[f.type] ? f.type : 'line', sys: { ...newFlagship().sys, ...(f.sys ?? {}) }, escorts: f.escorts ?? [] };
}

// Flottenlook (rein optisch, gratis): Schiffsbilder der Fraktion, die Werte ändert er nicht.
export const flagshipLook = (state) => (FLEET_LOOKS.includes(state?.flagship?.look) ? state.flagship.look : 'terran');
export function setFlagshipLook(state, look) {
  if (!state.flagship || !FLEET_LOOKS.includes(look) || flagshipLook(state) === look) return state;
  return { ...state, flagship: { ...state.flagship, look } };
}

const put = (state, f) => ({ ...state, flagship: f });

// ---------- Werte ----------

export const gunsAtk = (level) => GUNS.atk * levelMult(level);
export const hullHp = (level) => HULL.hp * levelMult(level);
export const escortAtk = (e) => ESCORTS[e.type].atk * levelMult(e.level);
export const escortHp = (e) => ESCORTS[e.type].hp * levelMult(e.level);
export const systemStage = (state, id) => Math.max(0, Math.min(MAX_STAGE, getFlagship(state).sys[id] ?? 0));
/** Wert des Systems auf der aktuellen Stufe (0 = kaputt). */
export const systemValue = (state, id) => {
  const st = systemStage(state, id);
  return st > 0 ? SYSTEMS[id].values[st - 1] : 0;
};

/**
 * Rohwerte des Kreuzers für engine.teamStats (ohne Krieg/Forschung/Tagesboni, die legt engine darüber).
 * names: Quellen für die Boss-Aufklärung.
 */
export function flagshipParts(state) {
  const f = getFlagship(state);
  const escorts = f.escorts.filter((e) => ESCORTS[e.type]);
  const tm = typeMods(f.type);
  let atk = gunsAtk(f.guns) * tm.dps, hp = hullHp(f.hull) * tm.hp, burst = 0, interrupt = 0, intercept = 0, pierce = 0;
  const src = { charge: [], plating: [], volley: [], melee: [], toxic: [], blast: [] };
  for (const e of escorts) {
    const d = ESCORTS[e.type];
    const a = escortAtk(e);
    atk += a;
    hp += escortHp(e);
    if (d.salvo) burst += a * d.salvo;
    if (d.interrupt) { interrupt += d.interrupt; src.charge.push(d.name); }
    if (d.intercept) { intercept += d.intercept; src.volley.push(d.name); }
    if (d.pierce) { pierce += d.pierce; src.plating.push(d.name); }
  }
  const sys = (id) => systemValue(state, id);
  for (const [id, kind] of [['armor', 'melee'], ['repair', 'toxic'], ['engines', 'blast']]) if (sys(id) > 0) src[kind].push(SYSTEMS[id].name);
  if (sys('shields') > 0) src.volley.push(SYSTEMS.shields.name);
  const rs = systemStage(state, 'repair');
  return {
    atk, hp, burst, interrupt, intercept, pierce: Math.min(1, pierce),
    barrier: sys('shields'),
    melee: sys('armor'), toxic: sys('repair'), blast: sys('engines'),
    healShare: rs > 0 ? SYSTEMS.repair.heal[rs - 1] : 0,
    sources: src,
  };
}

// ---------- Fortschritt ----------

/** Zahl der eroberten Gebiete (Gebietsboss besiegt), über alle Planeten. */
export function regionsCleared(state) {
  let n = 0;
  for (const p of WORLD) for (const r of p.regions) if (regionCleared(state, p.id, r.id)) n++;
  return n;
}

const priceOf = (state, kills, min) => Math.round(Math.max(min, frontierReward(state) * kills));

// ---------- Geschütze und Rumpf ----------

const trackCost = (base, growth, level) => Math.ceil(base * Math.pow(growth, level - 1));
const sumCost = (base, growth, level, n) => { let s = 0; for (let i = 0; i < n; i++) s += trackCost(base, growth, level + i); return s; };

export const gunsCost = (state, n = 1) => sumCost(GUNS.cost, GUNS.growth, getFlagship(state).guns, n);
export const hullCost = (state, n = 1) => sumCost(HULL.cost, HULL.growth, getFlagship(state).hull, n);
export const escortLevelCost = (e, n = 1) => sumCost(ESCORT_PRICE.level, ESCORT_PRICE.growth, e.level, n);

/** Wie viele Stufen sind mit den Credits bezahlbar (höchstens cap)? kind: 'guns' | 'hull' | Begleiter-Id. */
export function maxLevels(state, kind, cap = 1000) {
  const f = getFlagship(state);
  const e = f.escorts.find((x) => x.id === kind);
  const [base, growth, level] = kind === 'guns' ? [GUNS.cost, GUNS.growth, f.guns] : kind === 'hull' ? [HULL.cost, HULL.growth, f.hull] : e ? [ESCORT_PRICE.level, ESCORT_PRICE.growth, e.level] : [0, 1, 0];
  if (!level) return 0;
  let n = 0, sum = 0;
  while (n < cap) {
    const c = trackCost(base, growth, level + n);
    if (sum + c > state.credits) break;
    sum += c;
    n++;
  }
  return n;
}

function levelUp(state, kind, n) {
  const f = getFlagship(state);
  if (n < 1) return state;
  if (kind === 'guns' || kind === 'hull') {
    const cost = kind === 'guns' ? gunsCost(state, n) : hullCost(state, n);
    if (state.credits < cost) return state;
    return { ...put(state, { ...f, [kind]: f[kind] + n }), credits: state.credits - cost };
  }
  const e = f.escorts.find((x) => x.id === kind);
  if (!e) return state;
  const cost = escortLevelCost(e, n);
  if (state.credits < cost) return state;
  return { ...put(state, { ...f, escorts: f.escorts.map((x) => (x.id === kind ? { ...x, level: x.level + n } : x)) }), credits: state.credits - cost };
}

export const upgradeGuns = (state, n = 1) => levelUp(state, 'guns', n);
export const upgradeHull = (state, n = 1) => levelUp(state, 'hull', n);
export const upgradeEscort = (state, id, n = 1) => levelUp(state, id, n);
/** Gemeinsamer Einstieg für die Oberfläche: kind 'guns' | 'hull' | Begleiter-Id. */
export const upgradePart = (state, kind, n = 1) => levelUp(state, kind, n);

// ---------- Reparatur der Bordsysteme ----------

export function repairCost(state, id) {
  const st = systemStage(state, id);
  if (st >= MAX_STAGE) return null;
  return priceOf(state, REPAIR_PRICE.kills[st], REPAIR_PRICE.min[st]);
}

/** Warum die nächste Reparaturstufe noch nicht geht (null = möglich, abgesehen vom Geld). */
export function repairLock(state, id) {
  const sys = SYSTEMS[id];
  if (!sys) return 'Unbekanntes System';
  const st = systemStage(state, id);
  if (st >= MAX_STAGE) return 'Voll instand gesetzt';
  const need = sys.need[st];
  if (regionsCleared(state) < need) return need === 1 ? 'Erst den ersten Gebietsboss besiegen' : `Erst ${need} Gebiete erobern`;
  return null;
}

export const canRepair = (state, id) => !repairLock(state, id) && state.credits >= repairCost(state, id);

export function repairSystem(state, id) {
  if (!canRepair(state, id)) return state;
  const f = getFlagship(state);
  return { ...put(state, { ...f, sys: { ...f.sys, [id]: systemStage(state, id) + 1 } }), credits: state.credits - repairCost(state, id) };
}

/** Wie weit ist der Kreuzer wieder instand? 0-1 über alle Systeme (für Anzeige und Story). */
export function repairProgress(state) {
  return SYSTEM_IDS.reduce((a, id) => a + systemStage(state, id), 0) / (SYSTEM_IDS.length * MAX_STAGE);
}

// ---------- Begleitschiffe ----------

export const flagshipType = (state) => getFlagship(state).type;
/** Begleitplätze: Hangardeck plus Kreuzertyp (Träger +2, Schlachtkreuzer -1). Ohne Hangardeck keine. */
export const escortSlots = (state) => {
  const h = systemValue(state, 'hangar');
  return h > 0 ? Math.max(1, h + cruiserTypeDef(flagshipType(state)).slots) : 0;
};
export const hasEscort = (state) => getFlagship(state).escorts.length > 0;

export function escortCost(state) {
  const n = getFlagship(state).escorts.length;
  if (n >= MAX_ESCORTS) return null;
  return priceOf(state, ESCORT_PRICE.kills[n], ESCORT_PRICE.min[n]);
}

export function escortLock(state) {
  const f = getFlagship(state);
  if (escortSlots(state) <= 0) return 'Hangardeck reparieren';
  if (f.escorts.length >= escortSlots(state)) return systemStage(state, 'hangar') >= MAX_STAGE ? 'Alle Plätze belegt (Träger bringt mehr)' : 'Hangardeck ausbauen';
  return null;
}

export const canBuyEscort = (state, type) => !!ESCORTS[type] && !escortLock(state) && state.credits >= escortCost(state);

let seq = 0;
const escortId = () => `e${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Startstufe neuer Begleiter: die halbe Geschützstufe (sie kommen nicht als Schrott). */
export const escortStartLevel = (state) => Math.max(1, Math.floor(getFlagship(state).guns * ESCORT_PRICE.startShare));

export function buyEscort(state, type) {
  if (!canBuyEscort(state, type)) return state;
  const f = getFlagship(state);
  const e = { id: escortId(), type, level: escortStartLevel(state) };
  return { ...put(state, { ...f, escorts: [...f.escorts, e] }), credits: state.credits - escortCost(state) };
}

/** Umrüsten auf eine andere Klasse (z. B. Jäger gegen einen Boss mit Ladeangriffen). Stufe bleibt. */
export function refitCost(state) {
  const n = Math.max(0, getFlagship(state).escorts.length - 1);
  return Math.round(priceOf(state, ESCORT_PRICE.kills[n], ESCORT_PRICE.min[n]) * ESCORT_PRICE.refit);
}

export function refitEscort(state, id, type) {
  const f = getFlagship(state);
  const e = f.escorts.find((x) => x.id === id);
  if (!e || !ESCORTS[type] || e.type === type) return state;
  const cost = refitCost(state);
  if (state.credits < cost) return state;
  return { ...put(state, { ...f, escorts: f.escorts.map((x) => (x.id === id ? { ...x, type } : x)) }), credits: state.credits - cost };
}

// ---------- Werft: Kreuzertyp des Outlander ----------

export const TYPE_PRICE = { kills: 50, min: 8000, regions: 2 };
export const typeCost = (state) => priceOf(state, TYPE_PRICE.kills, TYPE_PRICE.min);

/** Warum der Outlander nicht auf diesen Typ umgebaut werden kann (null = geht). */
export function typeBlock(state, type) {
  if (!CRUISER_TYPES[type]) return 'Unbekannt';
  if (flagshipType(state) === type) return 'Schon dieser Typ';
  if (CRUISER_TYPES[type].landing) return 'Landungsträger baust du an der Station';
  if (regionsCleared(state) < TYPE_PRICE.regions) return `Erst ${TYPE_PRICE.regions} Gebiete erobern`;
  const f = getFlagship(state);
  const h = systemValue(state, 'hangar');
  const slots = h > 0 ? Math.max(1, h + CRUISER_TYPES[type].slots) : 0;
  if (f.escorts.length > slots) return `Zu viele Begleitschiffe (${slots} Plätze)`;
  return null;
}
export const canRetypeFlagship = (state, type) => !typeBlock(state, type) && state.credits >= typeCost(state);
export function retypeFlagship(state, type) {
  if (!canRetypeFlagship(state, type)) return state;
  return { ...put(state, { ...getFlagship(state), type }), credits: state.credits - typeCost(state) };
}

// ---------- Auto-Upgrade ----------

/** Günstigste nächste Stufe (Geschütze, Rumpf oder Begleiter) als { kind, cost }. */
export function cheapestUpgrade(state, skip = () => false) {
  const f = getFlagship(state);
  const opts = [{ kind: 'guns', cost: gunsCost(state) }, { kind: 'hull', cost: hullCost(state) }, ...f.escorts.map((e) => ({ kind: e.id, cost: escortLevelCost(e) }))];
  return opts.filter((o) => !skip(o.kind)).sort((a, b) => a.cost - b.cost)[0] ?? null;
}

// ---------- Saison-Ende (Invasion) ----------

/**
 * Der Kreuzer überlebt die Invasion beschädigt: Stufen über dem Deckel gehen verloren, die Bordsysteme fallen
 * auf Stufe 1 zurück (Hangardeck behält seine Plätze nicht: ein Begleiter bleibt). Wie beim Trupp gilt cap.
 */
export function purgeFlagship(state, cap) {
  if (!state.flagship) return state.flagship;
  const f = getFlagship(state);
  const sys = Object.fromEntries(SYSTEM_IDS.map((k) => [k, Math.min(1, f.sys[k] ?? 0)]));
  const escorts = f.escorts.slice(0, sys.hangar ? 1 : 0).map((e) => ({ ...e, level: Math.min(e.level, cap) }));
  return { ...f, guns: Math.min(f.guns, cap), hull: Math.min(f.hull, cap), sys, escorts };
}

// ---------- Für die Szene ----------

/** Was die Raumkampf-Szene zeigen soll: Begleiter in Reihenfolge, Schild an/aus. */
export function flagshipView(state) {
  const f = getFlagship(state);
  return {
    name: FLAGSHIP_NAME,
    type: getFlagship(state).type,
    escorts: f.escorts.map((e) => ({ id: e.id, type: e.type, level: e.level })),
    shields: systemStage(state, 'shields') > 0,
    repair: repairProgress(state),
  };
}
