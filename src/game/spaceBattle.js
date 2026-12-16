// Raumschlacht: feste, wiederholbare Simulation zweier Flotten (gleicher Seed = gleicher Ablauf).
// Die Pixel-Szene spielt genau diesen Ablauf ab, die Kriegslogik nutzt nur das Ergebnis.
//
// Flotte = { name, faction?, capital: { level }, ships: [{ cls, level }] }
import { SHIP_CLASSES, CAPITAL, FLEET } from './shipData.js';

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Potenz nur mit +, *, sqrt (laut IEEE exakt gerundet): auf jedem Gerät/jeder Engine bitgleich. Math.pow darf je nach
 * Browser-Engine in der letzten Stelle abweichen, das könnte eine knappe Schlacht zwischen zwei Spielern kippen.
 * Nachkommastellen (halbe Stufen) werden binär in 8 Schritten über Wurzeln angenähert (Fehler < 0,4 %).
 */
export function detPow(base, exp) {
  let p = 1;
  const n = Math.floor(exp);
  for (let i = 0; i < n; i++) p *= base;
  let f = exp - n;
  let r = base;
  for (let i = 0; i < 8 && f > 0; i++) {
    r = Math.sqrt(r);
    f *= 2;
    if (f >= 1) { p *= r; f -= 1; }
  }
  return p;
}

const lvlMult = (level) => detPow(FLEET.levelStep, Math.max(1, level) - 1);

/** Kampfwerte eines Schiffs (Klasse 'capital' = Kreuzer/Kommandoschiff). */
export function shipStats(cls, level, mods = null) {
  const base = cls === 'capital' ? CAPITAL : SHIP_CLASSES[cls];
  const m = lvlMult(level);
  return { hp: base.hp * m * (mods?.hpMult ?? 1), dps: base.dps * m * (mods?.dpsMult ?? 1) };
}

/** Kontert `a` die Klasse `b`? */
export const counters = (a, b) => (a === 'capital' ? false : (SHIP_CLASSES[a]?.beats ?? []).includes(b));

/** Flottenstufe für die Karte: mittlere Stufe aller Schiffe (inkl. Kreuzer), gerundet. */
export function fleetLevel(fleet) {
  if (!fleet) return 0;
  const lv = [fleet.capital?.level ?? 1, ...(fleet.ships ?? []).map((s) => s.level)];
  return Math.max(1, Math.round(lv.reduce((a, b) => a + b, 0) / lv.length));
}

/** Grobe Kampfkraft (zum Vergleichen und Sortieren, nicht für den Ausgang). */
export function fleetPower(fleet) {
  if (!fleet) return 0;
  const all = [{ cls: 'capital', level: fleet.capital?.level ?? 1, ...fleet.capital }, ...(fleet.ships ?? [])];
  let hp = 0;
  let dps = 0;
  for (const s of all) {
    const st = shipStats(s.cls, s.level, s);
    hp += st.hp;
    dps += st.dps;
  }
  return Math.round(Math.sqrt(hp * dps));
}

/** Zählt Schiffe je Klasse, z. B. { fighter: 2, bomber: 1 }. */
export function composition(fleet) {
  const out = {};
  for (const s of fleet?.ships ?? []) out[s.cls] = (out[s.cls] ?? 0) + 1;
  return out;
}

/** Spielerkampf: Stufen über dem Deckel zählen nur halb. */
export function pvpFleet(fleet) {
  const cap = (l) => (l <= FLEET.pvpLevelCap ? l : FLEET.pvpLevelCap + (l - FLEET.pvpLevelCap) / 2);
  return { ...fleet, capital: { ...fleet.capital, level: cap(fleet.capital?.level ?? 1) }, ships: fleet.ships.map((s) => ({ ...s, level: cap(s.level) })) };
}

function units(fleet, side, hpMult = 1) {
  const list = [{ ...fleet.capital, cls: 'capital', level: fleet.capital?.level ?? 1, ref: 'capital' }, ...(fleet.ships ?? []).map((s, i) => ({ ...s, ref: i }))];
  return list.map((s, i) => {
    const st = shipStats(s.cls, s.level, s);
    return { id: `${side}${i}`, side, slot: i, ref: s.ref, cls: s.cls, type: s.type, level: s.level, hp: st.hp * hpMult, maxHp: st.hp * hpMult, dps: st.dps, cd: 0, target: null };
  });
}

/** Ziel wählen: zuerst, was man kontert; der Kreuzer ist gedeckt, solange Begleitschiffe leben (außer für Bomber). */
function pickTarget(u, foes, rng) {
  const alive = foes.filter((f) => f.hp > 0);
  if (!alive.length) return null;
  const escorts = alive.filter((f) => f.cls !== 'capital');
  const open = u.cls === 'bomber' || !escorts.length ? alive : escorts;
  const pref = open.filter((f) => counters(u.cls, f.cls));
  const pool = pref.length ? pref : open;
  return pool[Math.floor(rng() * pool.length)];
}

/**
 * Simuliert die Schlacht. Ergebnis: { winner: 'a'|'b', time, shots, a, b, lost: { a: [...refs], b: [...] }, survive: { a, b } }.
 * shots: [{ t, from, to, dmg, kill }] für die Pixel-Szene.
 * opts.hpA / opts.hpB: Lebensfaktor (z. B. Underdog-Schutz im Spielerkampf).
 */
export function simulateBattle(fleetA, fleetB, seed = 1, opts = {}) {
  const rng = mulberry(seed);
  const a = units(fleetA, 'a', opts.hpA ?? 1);
  const b = units(fleetB, 'b', opts.hpB ?? 1);
  const all = [...a, ...b];
  // Startversatz, damit nicht alle gleichzeitig feuern
  for (const u of all) u.cd = rng() * 1.2;
  const shots = [];
  const { dt, maxTime } = FLEET.battle;
  let t = 0;
  const capAlive = (list) => list[0].hp > 0;
  const anyAlive = (list) => list.some((u) => u.hp > 0);
  while (t < maxTime && capAlive(a) && capAlive(b)) {
    t += dt;
    for (const u of all) {
      if (u.hp <= 0) continue;
      u.cd -= dt;
      if (u.cd > 0) continue;
      u.cd += 1; // ein Schuss pro Sekunde, Schaden = dps
      const foes = u.side === 'a' ? b : a;
      if (!u.target || u.target.hp <= 0 || (u.target.cls === 'capital' && u.cls !== 'bomber' && foes.some((f) => f.hp > 0 && f.cls !== 'capital'))) {
        u.target = pickTarget(u, foes, rng);
      }
      const tg = u.target;
      if (!tg) continue;
      const crit = rng() < FLEET.battle.crit;
      const dmg = u.dps * (counters(u.cls, tg.cls) ? FLEET.counterMult : 1) * (0.7 + rng() * 0.6) * (crit ? 2 : 1);
      tg.hp = Math.max(0, tg.hp - dmg);
      shots.push({ t: Math.round(t * 10) / 10, from: u.id, to: tg.id, dmg: Math.round(dmg), crit, kill: tg.hp <= 0 });
    }
    if (!anyAlive(a) || !anyAlive(b)) break;
  }
  let winner;
  if (!capAlive(a) && capAlive(b)) winner = 'b';
  else if (!capAlive(b) && capAlive(a)) winner = 'a';
  else {
    // Zeit abgelaufen: Wer anteilig mehr Leben übrig hat, hält das Feld
    const frac = (list) => list.reduce((s, u) => s + u.hp, 0) / list.reduce((s, u) => s + u.maxHp, 0);
    winner = frac(a) >= frac(b) ? 'a' : 'b';
  }
  const lost = (list) => list.filter((u) => u.hp <= 0).map((u) => u.ref);
  const survive = (list) => list.reduce((s, u) => s + u.hp, 0) / list.reduce((s, u) => s + u.maxHp, 0);
  return {
    winner,
    time: t,
    shots,
    a: a.map(({ id, cls, type, level, maxHp, ref }) => ({ id, cls, type, level, maxHp, ref })),
    b: b.map(({ id, cls, type, level, maxHp, ref }) => ({ id, cls, type, level, maxHp, ref })),
    lost: { a: lost(a), b: lost(b) },
    survive: { a: survive(a), b: survive(b) },
  };
}

/**
 * Fingerabdruck einer Schlacht (Sieger, Verluste, Dauer, Schusszahl). Der Angreifer legt ihn dem Angriff bei, der Verteidiger
 * rechnet nach und vergleicht: so fällt auf, wenn zwei Geräte/Versionen dieselbe Schlacht verschieden ausrechnen.
 */
export function battleDigest(res) {
  const txt = `${res.winner}|${res.lost.a.join(',')}|${res.lost.b.join(',')}|${Math.round(res.time * 10)}|${res.shots.length}`;
  let h = 5381;
  for (let i = 0; i < txt.length; i++) h = (Math.imul(h, 33) + txt.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Siegchance von A gegen B (Mittel über mehrere Seeds, für die Anzeige vor dem Start). */
export function battleChance(fleetA, fleetB, opts = {}, sims = FLEET.chanceSims) {
  let wins = 0;
  for (let i = 0; i < sims; i++) if (simulateBattle(fleetA, fleetB, 7919 * (i + 1), opts).winner === 'a') wins++;
  return wins / sims;
}
