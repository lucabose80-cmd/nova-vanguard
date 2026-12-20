// Prüfungen, die in jedem Spielzustand gelten müssen. Jede Verletzung wird mit
// Bot, Seed, Spielzeit und letzter Aktion gemeldet (siehe run.js).
import * as G from '../../src/game/engine.js';
import * as K from '../../src/game/flagship.js';
import { WORLD } from '../../src/game/data.js';
import * as BK from '../../src/game/barracks.js';
import { missionSlots } from '../../src/game/base.js';

const finite = (x) => typeof x === 'number' && Number.isFinite(x);

/** Harte Invarianten: Rückgabe = Liste von { code, msg }. */
export function checkState(s) {
  const out = [];
  const bad = (code, msg) => out.push({ code, msg });

  if (!finite(s.credits)) bad('credits-nan', `Credits nicht endlich: ${s.credits}`);
  else if (s.credits < -1e-6) bad('credits-negative', `Credits negativ: ${s.credits}`);

  // Kompanien (Kaserne): eindeutige IDs, Stufen ganzzahlig, Plätze im Rahmen
  const cs = BK.companies(s);
  const ids = new Set(cs.map((c) => c.id));
  if (ids.size !== cs.length) bad('company-dup', 'Doppelte Kompanie-IDs');
  if (cs.length > BK.slotCount(s)) bad('company-over', `Kompanien ${cs.length} > Plätze ${BK.slotCount(s)}`);
  for (const c of cs) if (!Number.isInteger(c.level) || c.level < 1) bad('company-level', `Kompanie ${c.type}: Stufe ${c.level}`);
  if (!s.flagship) bad('flagship-missing', 'Kein Kreuzer im Spielstand');

  // Forschung und Relikte (ab 0.9.62): Daten nie negativ, Stufen im Rahmen
  if (s.research) {
    if (!finite(s.research.spent) || s.research.spent < 0) bad('research-spent', `Forschung: ausgegeben ${s.research.spent}`);
    const free = (s.research.bonus ?? 0) >= 0 ? null : 'x';
    if (free) bad('research-bonus', 'Forschung: Bonusdaten negativ');
  }
  for (const [id, n] of Object.entries(s.relics?.owned ?? {})) if (!(n >= 1)) bad('relic-count', `Relikt ${id} mit Anzahl ${n}`);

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

  // Missionen der Basis: Kompanien existieren, sind nicht in einer Garnison, Plätze und Zeiten gültig
  const exps = s.expeditions ?? [];
  const slots = missionSlots(s);
  if (exps.length > slots) bad('exp-slots', `${exps.length} Missionen gleichzeitig (Plätze: ${slots})`);
  const away = new Set();
  for (const e of exps) {
    for (const id of e.crew ?? [e.charId]) {
      if (!ids.has(id)) bad('exp-ghost', `Mission mit unbekannter Kompanie ${id}`);
      if (away.has(id)) bad('exp-dup', `Kompanie ${id} auf zwei Missionen`);
      away.add(id);
      for (const list of Object.values(s.war?.garrisons ?? {})) if (list.includes(id)) bad('exp-garrison', `Kompanie ${id} gleichzeitig in Garnison und auf Mission`);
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
