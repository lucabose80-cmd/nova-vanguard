// Prüfungen, die in jedem Spielzustand gelten müssen. Jede Verletzung wird mit
// Bot, Seed, Spielzeit und letzter Aktion gemeldet (siehe run.js).
import * as G from '../../src/game/engine.js';
import * as K from '../../src/game/flagship.js';
import { MARKET_HIRES, MARKET_SIZE, WORLD } from '../../src/game/data.js';
import { missionSlots } from '../../src/game/base.js';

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

  // Forschung und Relikte (ab 0.9.62): Daten nie negativ, Stufen im Rahmen
  if (s.research) {
    if (!finite(s.research.spent) || s.research.spent < 0) bad('research-spent', `Forschung: ausgegeben ${s.research.spent}`);
    const free = (s.research.bonus ?? 0) >= 0 ? null : 'x';
    if (free) bad('research-bonus', 'Forschung: Bonusdaten negativ');
  }
  for (const [id, n] of Object.entries(s.relics?.owned ?? {})) if (!(n >= 1)) bad('relic-count', `Relikt ${id} mit Anzahl ${n}`);

  const u = G.slotUsage(s);
  if (u.ground > u.slots.ground || u.air > u.slots.air) bad('slots-over', `Team belegt ${u.ground}/${u.slots.ground} Boden, ${u.air}/${u.slots.air} Luft`);

  const cap = G.rosterCapacity(s);
  if (s.roster.length > cap) bad('roster-over', `Kader ${s.roster.length} > Kapazität ${cap}`);

  for (const c of s.roster) {
    const cs = G.charStats(c);
    if (!finite(cs.atk) || !finite(cs.hp) || !finite(cs.heal)) bad('char-nan', `Werte von ${c.name} (${c.classId}) nicht endlich`);
    if (!Number.isInteger(c.level) || c.level < 1) bad('char-level', `${c.name}: Level ${c.level}`);
  }

  // Flottenkern (0.9.172): Kreuzer-Stufen, Reparaturstufen, Begleiter im Rahmen
  if (s.flagship) {
    const f = s.flagship;
    for (const k of ['guns', 'hull']) if (!Number.isInteger(f[k]) || f[k] < 1) bad('flagship-level', `Kreuzer ${k} = ${f[k]}`);
    for (const id of K.SYSTEM_IDS) { const v = f.sys?.[id] ?? 0; if (!Number.isInteger(v) || v < 0 || v > K.MAX_STAGE) bad('flagship-sys', `System ${id} = ${v}`); }
    const esc = f.escorts ?? [];
    if (esc.length > Math.max(K.escortSlots(s), 1)) bad('escort-over', `Begleiter ${esc.length} > Plätze ${K.escortSlots(s)}`);
    for (const e of esc) if (!K.ESCORTS[e.type] || !Number.isInteger(e.level) || e.level < 1) bad('escort-bad', `Begleiter ${JSON.stringify(e)}`);
    if (new Set(esc.map((e) => e.id)).size !== esc.length) bad('escort-dup', 'Doppelte Begleiter-IDs');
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

  // Missionen der Basis (ab 0.9.46, vorher Expeditionen): Crew existiert, ist nicht im Team/Garnison,
  // Plätze, Fahrzeuge und Zeiten gültig
  const exps = s.expeditions ?? [];
  const slots = missionSlots(s);
  if (exps.length > slots) bad('exp-slots', `${exps.length} Missionen gleichzeitig (Plätze: ${slots})`);
  const away = new Set();
  const cars = new Set();
  for (const e of exps) {
    for (const id of e.crew ?? [e.charId]) {
      if (!ids.has(id)) bad('exp-ghost', `Mission mit entlassener/unbekannter Figur ${id}`);
      if (away.has(id)) bad('exp-dup', `Figur ${id} auf zwei Missionen`);
      away.add(id);
      if (s.team.includes(id)) bad('exp-team', `Figur ${id} gleichzeitig im Team und auf Mission`);
      for (const list of Object.values(s.war?.garrisons ?? {})) if (list.includes(id)) bad('exp-garrison', `Figur ${id} gleichzeitig in Garnison und auf Mission`);
    }
    if (e.vehicle) {
      if (cars.has(e.vehicle)) bad('mission-vehicle-dup', `Fahrzeug ${e.vehicle} auf zwei Missionen`);
      cars.add(e.vehicle);
      if (g.active === e.vehicle) bad('mission-vehicle-active', `Fahrzeug ${e.vehicle} gleichzeitig im Trupp und auf Mission`);
      if (!g.owned[e.vehicle]) bad('mission-vehicle-ghost', `Mission mit Fahrzeug ${e.vehicle}, das nicht im Besitz ist`);
    }
    if (!finite(e.reward) || e.reward < 0) bad('exp-reward', `Missions-Belohnung ${e.reward}`);
  }
  const base = s.base;
  if (base) {
    if (!finite(base.raidClock ?? 0) || (base.raidClock ?? 0) > 5 * 3600) bad('raid-clock', `Überfall-Uhr ${base.raidClock}`);
    if (!(base.breach >= 0 && base.breach <= 0.3)) bad('breach', `Bresche ${base.breach}`);
  }
  if (s.warp !== undefined && (!finite(s.warp) || s.warp < 1)) bad('warp-invalid', `Zeitdehnung ${s.warp}`);
  if (s.daily && (!finite(s.daily.done) || s.daily.done < 0)) bad('daily-done', `Tagesauftrags-Zähler ${s.daily.done}`);
  if (s.daily?.quests?.length > 3) bad('daily-count', `${s.daily.quests.length} Tagesaufträge`);
  if (s.drop && (!finite(s.drop.in) || !finite(s.drop.left) || s.drop.in < 0 || s.drop.left < 0)) bad('drop-timer', `Abwurf-Timer ${JSON.stringify(s.drop)}`);
  if (s.rally && (!finite(s.rally.left) || !finite(s.rally.cooldown) || s.rally.left < 0 || s.rally.cooldown < 0)) bad('rally-timer', `Sturmbefehl-Timer ${JSON.stringify(s.rally)}`);
  for (const [k, v] of Object.entries(s.stats ?? {})) if (typeof v === 'number' && (!finite(v) || v < 0)) bad('stat-invalid', `Zähler ${k} = ${v}`);
  if (s.offline) bad('offline-flag', 'Zustand hat noch das offline-Flag (Simulation nicht aufgeräumt)');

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
