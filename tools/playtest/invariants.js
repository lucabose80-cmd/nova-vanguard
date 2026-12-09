// Prüfungen, die in jedem Spielzustand gelten müssen. Jede Verletzung wird mit
// Bot, Seed, Spielzeit und letzter Aktion gemeldet (siehe run.js).
import * as G from '../../src/game/engine.js';
import { MARKET_HIRES, MARKET_SIZE, WORLD } from '../../src/game/data.js';

const finite = (x) => typeof x === 'number' && Number.isFinite(x);

/** Harte Invarianten: Rückgabe = Liste von { code, msg }. */
export function checkState(s) {
  const out = [];
  const bad = (code, msg) => out.push({ code, msg });

  if (!finite(s.credits)) bad('credits-nan', `Credits nicht endlich: ${s.credits}`);
  else if (s.credits < -1e-6) bad('credits-negative', `Credits negativ: ${s.credits}`);

  if (!Array.isArray(s.roster) || s.roster.length === 0) bad('roster-empty', 'Kader leer');
  if (!Array.isArray(s.team) || s.team.length === 0) bad('team-empty', 'Einsatzteam leer');
  const ids = new Set(s.roster.map((c) => c.id));
  if (ids.size !== s.roster.length) bad('roster-dup', 'Doppelte Charakter-IDs im Kader');
  if (new Set(s.team).size !== s.team.length) bad('team-dup', 'Doppelte IDs im Team');
  for (const id of s.team) if (!ids.has(id)) bad('team-ghost', `Team verweist auf entlassene/unbekannte ID ${id}`);

  const u = G.slotUsage(s);
  if (u.ground > u.slots.ground || u.air > u.slots.air) bad('slots-over', `Team belegt ${u.ground}/${u.slots.ground} Boden, ${u.air}/${u.slots.air} Luft`);

  const cap = G.rosterCapacity(s);
  if (s.roster.length > cap) bad('roster-over', `Kader ${s.roster.length} > Kapazität ${cap}`);

  for (const c of s.roster) {
    const cs = G.charStats(c);
    if (!finite(cs.atk) || !finite(cs.hp) || !finite(cs.heal)) bad('char-nan', `Werte von ${c.name} (${c.classId}) nicht endlich`);
    if (!Number.isInteger(c.level) || c.level < 1) bad('char-level', `${c.name}: Level ${c.level}`);
  }

  const ts = G.teamStats(s);
  for (const k of ['atk', 'bossAtk', 'hp', 'heal', 'armor', 'creditMult']) if (!finite(ts[k])) bad('team-nan', `teamStats.${k} = ${ts[k]}`);

  const b = s.battle;
  if (!b?.enemy) bad('battle-missing', 'Kein Kampf/Gegner');
  else {
    if (!finite(b.teamHp)) bad('hp-nan', `teamHp = ${b.teamHp}`);
    else if (b.teamHp > ts.hp * (1 + 1e-6) + 1e-6) bad('hp-over', `teamHp ${b.teamHp.toFixed(1)} > max ${ts.hp.toFixed(1)}`);
    if (!finite(b.enemy.hp) || !finite(b.enemy.atk)) bad('enemy-nan', `Gegnerwerte nicht endlich (hp ${b.enemy.hp}, atk ${b.enemy.atk})`);
    if (b.dot && b.dot.left > 0 && !finite(b.dot.dps)) bad('dot-nan', 'Nachschaden nicht endlich');
  }

  const loc = s.location;
  try {
    G.currentZone(s);
  } catch (e) {
    bad('location-invalid', `Ort ungültig: ${JSON.stringify(loc)} (${e.message})`);
  }
  if (loc && !G.zoneUnlocked(s, loc.planet, loc.region, loc.zoneIndex)) bad('location-locked', `Steht in gesperrter Zone ${loc.planet}-${loc.region}-z${loc.zoneIndex}`);

  const m = s.market;
  if (!m) bad('market-missing', 'Kein Markt');
  else {
    if (!Array.isArray(m.offers) || m.offers.length !== MARKET_SIZE) bad('market-size', `Markt hat ${m.offers?.length} Plätze`);
    if ((m.hires ?? 0) > MARKET_HIRES) bad('market-hires', `hires ${m.hires} > ${MARKET_HIRES}`);
    if (!finite(m.refreshIn) || m.refreshIn < 0) bad('market-timer', `refreshIn = ${m.refreshIn}`);
  }

  const g = G.garage(s);
  if (g.active && !g.owned[g.active]) bad('vehicle-ghost', `Aktives Fahrzeug ${g.active} nicht im Besitz`);

  if (s.war) {
    const w = s.war;
    if (w.garrisons) {
      const seen = new Set();
      for (const [pid, list] of Object.entries(w.garrisons)) {
        for (const id of list) {
          if (s.team.includes(id)) bad('war-garrison-team', `${id} ist gleichzeitig im Team und Garnison ${pid}`);
          if (seen.has(id)) bad('war-garrison-dup', `${id} in mehreren Garnisonen`);
          seen.add(id);
        }
      }
    }
    if (s.command && (!finite(s.command.points) || s.command.points < 0)) bad('war-points', `Skillpunkte ${s.command.points}`);
  }
  return out;
}

/** Speichern/Laden muss den Zustand verlustfrei erhalten. */
export function checkRoundtrip(s) {
  const json = G.serialize(s);
  const back = G.deserialize(json);
  if (!back) return [{ code: 'save-roundtrip', msg: 'deserialize(serialize(state)) liefert null' }];
  if (G.serialize(back) !== json) return [{ code: 'save-roundtrip', msg: 'Spielstand ändert sich beim Speichern/Laden' }];
  return [];
}

/** Anzahl eroberter Zonen = Fortschrittsmaß. */
export function clearedZones(s) {
  return Object.values(s.zones).filter((z) => z.cleared).length;
}

/** Laufende Nummer der höchsten eroberten Zone (über alle Gebiete). */
export function frontier(s) {
  let best = 0, n = 0;
  for (const p of WORLD) for (const r of p.regions) for (let i = 1; i <= 20; i++) {
    n++;
    if (s.zones[G.zoneKey(p.id, r.id, i)]?.cleared) best = n;
  }
  return best;
}
