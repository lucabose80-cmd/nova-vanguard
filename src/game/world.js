// Gestalt der Galaxie: Planetentypen, Monde, Flugrouten und der Sternbruch (Purge-Art "collapse").
//
// Die Karte ist für alle Spieler dieselbe. Was der Sternbruch verändert (Planeten zerbrechen, implodieren,
// neue entstehen), folgt deterministisch aus den Saisons, in denen er kam. Deshalb wird hier nichts
// gespeichert: applyWorld(ids) baut SECTOR.planets aus dem Grundbestand neu auf (IDs bleiben stabil),
// season.js ruft das beim Laden und beim Purge mit der Liste der Sternbruch-Saisons auf.
import { SECTOR, LANES, PLAYER, SYSTEMS, JUMPS, ALL_SYSTEMS, ALL_JUMPS, ALL_LANES } from './warData.js';
import { EDGE_ORDER, activeEdgeAt } from './galaxySize.js';
import { WORLD_CHRONICLE } from './chronicleData.js';
import { PLANET_TYPES, BASE_TYPE, DORMANT, NEWBORN, NEWBORN_TYPES, NEWBORN_BONUS, ORBIT, QUAKE } from './planetData.js';

// Grundbestand (vor jedem Sternbruch), mit Typ
const BASE = SECTOR.planets.map((p) => ({ ...p, type: p.type ?? BASE_TYPE[p.id] ?? 'rock' }));
const BASE_BY_ID = Object.fromEntries(BASE.map((p) => [p.id, p]));

// ---------- Größe der Galaxie (Randsysteme kommen und gehen, galaxySize.js) ----------

const EDGE = new Set(EDGE_ORDER);
let galaxyPlan = null; // account.galaxy
const galaxyHooks = [];
/** Karten-Module melden sich an, damit ihre Systemlisten der Galaxiegröße folgen (wie startWorld.onStartApplied). */
export const onGalaxyApplied = (fn) => { galaxyHooks.push(fn); fn(systemActive); };
/** Setzt den Galaxieplan des Kontos (account.galaxy); applyWorld baut danach die Karte neu. */
export const setGalaxyPlan = (galaxy) => { galaxyPlan = galaxy ?? null; };
/** Ist das System in der aktuellen Karte vorhanden? */
export function systemActive(sid) {
  return !EDGE.has(sid) || activeEdgeAt(galaxyPlan).includes(sid);
}

/** Planetenliste an die Randsysteme anpassen, die ab Saison sid gelten: fehlende Systeme erscheinen frisch, überzählige verschwinden. */
function reconcile(planets, sid) {
  const active = new Set(activeEdgeAt(galaxyPlan, sid));
  const out = planets.filter((p) => !EDGE.has(p.system) || active.has(p.system));
  for (const e of active) if (!out.some((p) => p.system === e)) out.push(...BASE.filter((p) => p.system === e).map((p) => ({ ...p })));
  return out;
}

/** Herrschaftsbonus für Planeten aus Staubwolken (der Reihe nach). */
const DORMANT_BONUS = [{ atk: 0.12 }, { credits: 0.2 }, { hpPct: 0.12 }];

// ---------- Typen ----------

export const typeOf = (pid) => SECTOR.planets.find((p) => p.id === pid)?.type ?? BASE_TYPE[pid] ?? 'rock';
export const typeInfo = (pid) => PLANET_TYPES[typeOf(pid)] ?? PLANET_TYPES.rock;

/** Eigenheit des Planeten im Krieg: Faktoren def, time, loot, bonus (fehlend = 1). Junge Welten bringen mehr Bonus. */
export function typeFx(pid) {
  const fx = typeInfo(pid).fx ?? {};
  const born = SECTOR.planets.find((p) => p.id === pid)?.born;
  return { def: fx.def ?? 1, time: fx.time ?? 1, loot: fx.loot ?? 1, bonus: (fx.bonus ?? 1) * (born ? NEWBORN_BONUS : 1) };
}

/** Farbton um deg Grad drehen (Hex in, Hex aus). Gleiche Typen sehen so je Planet etwas anders aus (erzeugte Welten). */
export function shiftHue(hex, deg) {
  if (!deg || !/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + deg + 360) % 360;
  const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r1, g1, b1].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}

/** Aussehen eines Planeten: Typ-Look mit dem Farbton des Planeten (p.hue, nur erzeugte Welten). */
export function lookOf(pid) {
  const base = typeInfo(pid).look;
  const look = base && { ...base, kind: typeOf(pid) };
  const hue = SECTOR.planets.find((p) => p.id === pid)?.hue;
  if (!hue || !look) return look;
  return { ...look, colors: look.colors.map((c) => shiftHue(c, hue)), bands: look.bands?.map((c) => shiftHue(c, hue)), glow: look.glow && shiftHue(look.glow, hue) };
}

/** Eine Zeile für Handy und Karte: Typ und Eigenheit. */
export function typeLine(pid) {
  const t = typeInfo(pid);
  const p = SECTOR.planets.find((x) => x.id === pid);
  const born = p?.born ? ` Junge Welt: Bonus x${NEWBORN_BONUS}.` : '';
  return `${t.icon} ${t.name}: ${t.trait}${born}`;
}

// ---------- Monde ----------

export const isMoon = (pid) => !!SECTOR.planets.find((p) => p.id === pid)?.moonOf;
export const moonsOf = (pid) => SECTOR.planets.filter((p) => p.moonOf === pid).map((p) => p.id);
export const parentOf = (pid) => SECTOR.planets.find((p) => p.id === pid)?.moonOf ?? null;

/**
 * Orbitalhoheit über einen Planeten: wer die Mehrheit der Gebiete eines seiner Monde hält (erster Mond zählt).
 * Gibt die Eigentümer-ID zurück oder null.
 */
export function orbitOwner(war, pid) {
  for (const m of moonsOf(pid)) {
    const owners = war?.sector?.[m]?.owners;
    if (!owners?.length) continue;
    const counts = {};
    for (const o of owners) counts[o] = (counts[o] ?? 0) + 1;
    const top = Object.entries(counts).find(([, n]) => n * 2 > owners.length);
    if (top) return top[0];
  }
  return null;
}

/** Faktor auf die Abwehr des Planeten gegen einen Angreifer (Typ + Orbitalhoheit des Angreifers). */
export function attackDefMult(war, pid, attacker = PLAYER) {
  return typeFx(pid).def * (orbitOwner(war, pid) === attacker && !isMoon(pid) ? ORBIT.attack : 1);
}
/** Faktor auf die Abwehr einer Garnison des Halters (Typ + eigene Orbitalhoheit). */
export function holdDefMult(war, pid, holder = PLAYER) {
  return typeFx(pid).def * (orbitOwner(war, pid) === holder && !isMoon(pid) ? ORBIT.defend : 1) * quakeMult(war, pid);
}

/** Erschütterung nach einem eingebrochenen Planeten: Garnisonen im ganzen System kämpfen schwächer. */
export function quakeMult(war, pid) {
  const sys = SECTOR.planets.find((p) => p.id === pid)?.system;
  return war?.quake && sys && war.quake.sys === sys ? QUAKE.def : 1;
}

/**
 * Kettenreaktion: Planet pid bricht ein (Invasion eines Sternbruchs). Gibt { war, lost } zurück:
 * pid geht ganz an den Gegner, jeder andere Körper im System verliert QUAKE.regionsLost Gebiete des Spielers
 * (Hauptquartiere fallen, wenn die Mehrheit weg ist), war.quake merkt sich das System bis zum Saisonende.
 */
export function collapseChain(war, pid, foe = 'purge') {
  const p = SECTOR.planets.find((x) => x.id === pid);
  if (!p || !war?.sector || war.quake) return { war, lost: 0 };
  const sector = { ...war.sector };
  const garrisons = { ...(war.garrisons ?? {}) };
  let lost = 0;
  for (const q of SECTOR.planets.filter((x) => x.system === p.system)) {
    const sp = sector[q.id];
    if (!sp) continue;
    let owners = [...sp.owners];
    if (q.id === pid) {
      lost += owners.filter((o) => o === PLAYER).length + (sp.hq === PLAYER ? 1 : 0);
      owners = owners.map(() => foe);
      sector[q.id] = { ...sp, owners, hq: foe, claimed: false, lastAi: foe, shield: 0 };
      delete garrisons[q.id];
      continue;
    }
    let left = QUAKE.regionsLost;
    for (let i = owners.length - 1; i >= 0 && left > 0; i--) if (owners[i] === PLAYER) { owners[i] = foe; left--; lost++; }
    const mine = owners.filter((o) => o === PLAYER).length;
    const hqFalls = sp.hq === PLAYER && mine * 2 <= owners.length;
    if (hqFalls) lost++;
    sector[q.id] = { ...sp, owners, ...(hqFalls ? { hq: foe, claimed: false } : {}), lastAi: owners.includes(foe) ? foe : sp.lastAi };
    if (!owners.includes(PLAYER) && sector[q.id].hq !== PLAYER) delete garrisons[q.id];
  }
  return { war: { ...war, sector, garrisons, quake: { sys: p.system, pid } }, lost };
}

// ---------- Flugrouten ----------

let laneCache = null;
/**
 * Alle Flugrouten der aktuellen Karte: feste Routen, Routen neu entstandener Planeten,
 * und Monde (erreichbar vom Mutterplaneten und von dessen Nachbarn).
 */
export function lanes() {
  if (laneCache) return laneCache;
  const ids = new Set(SECTOR.planets.map((p) => p.id));
  const out = [...LANES];
  for (const d of DORMANT) if (ids.has(d.id)) for (const n of d.lanes) out.push([n, d.id]);
  const base = [...out];
  for (const m of SECTOR.planets.filter((p) => p.moonOf)) {
    out.push([m.moonOf, m.id]);
    for (const [a, b] of base) {
      if (a === m.moonOf) out.push([b, m.id]);
      else if (b === m.moonOf) out.push([a, m.id]);
    }
  }
  laneCache = out;
  return out;
}

// ---------- Sternbruch ----------

function rng32(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Kann dieser Körper zerbrechen? Keine Monde, keine Trümmer, nicht im Heimatsystem (Schutz für Einsteiger). */
const canShatter = (p) => !p.moonOf && p.system !== 's1' && p.type !== 'debris' && p.type !== 'core';

/**
 * Wie viele Planeten der Sternbruch in Saison sid trifft: Die Galaxie-Bilanz der Vorsaison (gemeinsames Ergebnis
 * aus WORLD_CHRONICLE, vom Spielleiter eingetragen) entscheidet. Überrannt (0): 3 Brüche, Gehalten (1): 2,
 * Zurückgeschlagen (2): 1. Ohne Eintrag: 1 (wie bisher). So bleibt die Karte für alle gleich und deterministisch.
 */
export const BREAKS_BY_OUTCOME = [3, 2, 1];
export function breaksFor(sid) {
  const o = WORLD_CHRONICLE[sid - 1]?.outcome;
  return BREAKS_BY_OUTCOME[o] ?? 1;
}

/**
 * Ein Sternbruch in Saison sid auf der Liste planets (wird kopiert):
 * 1. Das älteste Trümmerfeld/der älteste Kollapskern verdichtet sich zu einer jungen Welt.
 * 2. Aus der nächsten Staubwolke entsteht ein neuer Planet.
 * 3. Ein Planet zerbricht (Trümmergürtel) oder implodiert (Kollapskern).
 * Gibt { planets, event } zurück; event beschreibt, was passiert ist (für Rückblick und Story).
 */
export function cataclysm(planets, sid, births = 0) {
  const r = rng32(sid * 7919 + 13);
  let list = planets.map((p) => ({ ...p }));
  const event = { season: sid, condensed: null, born: null, shattered: null, more: [] };
  let n = births;
  const fresh = (base, extra) => {
    const nb = NEWBORN[n % NEWBORN.length];
    const type = NEWBORN_TYPES[n % NEWBORN_TYPES.length];
    n++;
    return { ...base, ...extra, name: nb.name, regions: [...nb.regions], type, icon: PLANET_TYPES[type].icon, born: sid, shattered: undefined, was: base.name };
  };

  // 1. Verdichten
  const old = list.filter((p) => (p.type === 'debris' || p.type === 'core') && (p.shattered ?? 0) < sid).sort((a, b) => a.shattered - b.shattered)[0];
  if (old) {
    const orig = BASE_BY_ID[old.id] ?? old;
    const nw = fresh(old, { tier: Math.min(5, (orig.tier ?? 1) + 1), bonus: { ...orig.bonus }, owner: orig.owner });
    list = list.map((p) => (p.id === old.id ? nw : p));
    event.condensed = { id: old.id, from: old.name, to: nw.name, type: nw.type };
  }

  // 2. Geburt aus einer Staubwolke
  const ids = new Set(list.map((p) => p.id));
  const d = DORMANT.find((x) => !ids.has(x.id));
  if (d) {
    const k = DORMANT.indexOf(d);
    const nw = fresh({ id: d.id, tier: d.tier, owner: d.owner, system: d.system, bonus: DORMANT_BONUS[k % DORMANT_BONUS.length] }, {});
    nw.was = d.cloud;
    list.push(nw);
    event.born = { id: d.id, name: nw.name, type: nw.type, cloud: d.cloud };
  }

  // 3. Zerbrechen oder implodieren
  const cand = list.filter((p) => canShatter(p) && p.born !== sid);
  if (cand.length) {
    const t = cand[Math.floor(r() * cand.length) % cand.length];
    const implode = r() < 0.4;
    const nb = implode
      ? { ...t, type: 'core', name: `${t.name}-Kern`, icon: PLANET_TYPES.core.icon, regions: ['Ereignishorizont', 'Kernschacht'] }
      : { ...t, type: 'debris', name: `Trümmer von ${t.name}`, icon: PLANET_TYPES.debris.icon, regions: ['Bruchkante', 'Splitterfeld'] };
    nb.shattered = sid;
    nb.born = undefined;
    nb.was = t.name;
    list = list.map((p) => (p.id === t.id ? nb : p));
    event.shattered = { id: t.id, name: t.name, to: nb.name, kind: implode ? 'core' : 'debris' };
    // Weitere Brüche (Bilanz der Vorsaison): ohne Kettenreaktion, nur die Karte ändert sich
    for (let k = 1; k < breaksFor(sid); k++) {
      const more = list.filter((p) => canShatter(p) && p.born !== sid && p.shattered !== sid);
      if (!more.length) break;
      const m = more[Math.floor(r() * more.length) % more.length];
      const imp = r() < 0.4;
      const mb = imp
        ? { ...m, type: 'core', name: `${m.name}-Kern`, icon: PLANET_TYPES.core.icon, regions: ['Ereignishorizont', 'Kernschacht'] }
        : { ...m, type: 'debris', name: `Trümmer von ${m.name}`, icon: PLANET_TYPES.debris.icon, regions: ['Bruchkante', 'Splitterfeld'] };
      mb.shattered = sid; mb.born = undefined; mb.was = m.name;
      list = list.map((p) => (p.id === m.id ? mb : p));
      event.more.push({ id: m.id, name: m.name, to: mb.name, kind: imp ? 'core' : 'debris' });
    }
  }
  return { planets: list, event, births: n };
}

/** Karte nach den Sternbrüchen in den Saisons ids (aufsteigend). */
export function worldShape(ids = [], upto = Infinity) {
  let planets = reconcile(BASE.map((p) => ({ ...p })), 0);
  let births = 0;
  const events = [];
  for (const sid of [...ids].sort((a, b) => a - b)) {
    planets = reconcile(planets, sid);
    const res = cataclysm(planets, sid, births);
    planets = res.planets;
    births = res.births;
    events.push(res.event);
  }
  return { planets: reconcile(planets, upto), events };
}

/** SYSTEMS, JUMPS und LANES (warData) auf die vorhandenen Systeme kürzen, Karten-Module benachrichtigen. */
function applyRegistries() {
  const sysOfPlanet = Object.fromEntries(BASE.map((p) => [p.id, p.system]));
  const ok = (pid) => !sysOfPlanet[pid] || systemActive(sysOfPlanet[pid]);
  for (const k of Object.keys(SYSTEMS)) delete SYSTEMS[k];
  for (const [k, v] of Object.entries(ALL_SYSTEMS)) if (systemActive(k)) SYSTEMS[k] = v;
  for (const k of Object.keys(JUMPS)) delete JUMPS[k];
  for (const [k, j] of Object.entries(ALL_JUMPS)) if (ok(j.from) && ok(j.to)) JUMPS[k] = j;
  LANES.length = 0;
  LANES.push(...ALL_LANES.filter(([a, b]) => ok(a) && ok(b)));
  galaxyHooks.forEach((fn) => fn(systemActive));
}

let appliedKey = '';
let appliedEvents = [];
/** Setzt SECTOR.planets auf die Gestalt nach den Sternbrüchen ids. Gibt true zurück, wenn sich etwas geändert hat. */
export function applyWorld(ids = []) {
  const key = [...ids].sort((a, b) => a - b).join(',') + '|' + JSON.stringify(galaxyPlan?.hist ?? null);
  if (key === appliedKey && SECTOR.planets.every((p) => p.type)) return false;
  const { planets, events } = worldShape(ids);
  SECTOR.planets.length = 0;
  SECTOR.planets.push(...planets);
  appliedKey = key;
  appliedEvents = events;
  laneCache = null;
  applyRegistries();
  return true;
}
/** Was die bisherigen Sternbrüche verändert haben (neuester zuerst). */
export const worldEvents = () => [...appliedEvents].reverse();

/**
 * Vorschau: Was ein Sternbruch in Saison sid treffen würde (für Vorboten und Story, ohne die Karte zu ändern).
 * prior: frühere Sternbruch-Saisons.
 */
export function collapsePreview(sid, prior = []) {
  const before = worldShape(prior.filter((x) => x < sid), sid);
  const births = before.planets.filter((p) => p.born).length;
  return cataclysm(before.planets, sid, births).event;
}

/**
 * Sektor-Einträge an die aktuelle Karte anpassen: fehlende Planeten anlegen (neue Welten, Monde in alten Spielständen),
 * Gebietszahl angleichen. Gibt den (ggf. neuen) Kriegszustand zurück.
 */
export function normalizeSector(war) {
  if (!war?.sector) return war;
  let sector = null;
  for (const p of SECTOR.planets) {
    const sp = war.sector[p.id];
    if (sp && sp.owners?.length === p.regions.length) continue;
    sector = sector ?? { ...war.sector };
    if (!sp) {
      sector[p.id] = { owners: p.regions.map(() => p.owner), hq: p.owner, fort: 0, claimed: false, claimSeq: 0, held: 0, shield: 0, cooldown: 0, lastAi: p.owner };
    } else {
      const owners = p.regions.map((_, i) => sp.owners?.[i] ?? p.owner);
      sector[p.id] = { ...sp, owners };
    }
  }
  return sector ? { ...war, sector } : war;
}

applyWorld([]);
