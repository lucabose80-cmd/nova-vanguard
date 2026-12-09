// Reine Spiellogik ohne React. Alle Funktionen geben einen neuen Zustand zurück.
import { CLASSES, RARITIES, NAMES, MAX_TEAM_SIZE, getZone } from './data.js';

export const SAVE_VERSION = 1;
export const SPAWN_DELAY = 1.2; // Sekunden bis zum nächsten Gegner
export const BREATHER_REGEN = 0.12; // Anteil der max. HP pro Sekunde zwischen Gegnern
export const RECOVER_TIME = 5; // Sekunden Rückzug nach Niederlage
export const OFFLINE_CAP = 8 * 3600; // maximal 8 Stunden Offline-Fortschritt

let idCounter = 0;
const newId = () => `c${Date.now().toString(36)}${(idCounter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function makeCharacter(classId, rarity = 'common', name) {
  return {
    id: newId(),
    name: name ?? NAMES[Math.floor(Math.random() * NAMES.length)],
    classId,
    rarity,
    level: 1,
  };
}

export function charStats(c) {
  const cls = CLASSES[c.classId];
  const m = RARITIES[c.rarity].mult * (1 + 0.25 * (c.level - 1));
  return { atk: cls.atk * m, hp: cls.hp * m, heal: cls.heal * m };
}

export function upgradeCost(c) {
  return Math.ceil(12 * RARITIES[c.rarity].mult * Math.pow(1.25, c.level - 1));
}

export function recruitCost(state) {
  return Math.ceil(40 * Math.pow(1.55, state.roster.length - 1));
}

export function teamMembers(state) {
  return state.team.map((id) => state.roster.find((c) => c.id === id)).filter(Boolean);
}

export function teamStats(state) {
  return teamMembers(state).reduce(
    (acc, c) => {
      const s = charStats(c);
      acc.atk += s.atk;
      acc.hp += s.hp;
      acc.heal += s.heal;
      return acc;
    },
    { atk: 0, hp: 0, heal: 0 },
  );
}

export function currentZone(state) {
  const { planet, region, zone } = state.location;
  return getZone(planet, region, zone).zone;
}

function spawnEnemy(zone, boss) {
  const e = boss ? zone.boss : zone.enemy;
  return { name: e.name, icon: e.icon, hp: e.hp, maxHp: e.hp, atk: e.atk, boss };
}

export function newGame(now = Date.now()) {
  const starter = makeCharacter('soldier', 'common', 'Kael');
  const state = {
    version: SAVE_VERSION,
    credits: 0,
    roster: [starter],
    team: [starter.id],
    location: { planet: 'p1', region: 'r1', zone: 'z1' },
    zones: {}, // zoneId -> { kills, cleared }
    battle: null,
    stats: { kills: 0, bossKills: 0 },
    lastTick: now,
  };
  return resetBattle(state);
}

export function zoneProgress(state, zoneId = state.location.zone) {
  return state.zones[zoneId] ?? { kills: 0, cleared: false };
}

function resetBattle(state, boss = false) {
  const zone = currentZone(state);
  const ts = teamStats(state);
  return {
    ...state,
    battle: {
      enemy: spawnEnemy(zone, boss),
      teamHp: ts.hp,
      spawnIn: 0,
      recoverIn: 0,
      log: state.battle?.log ?? [],
    },
  };
}

function addLog(battle, text) {
  battle.log = [text, ...battle.log].slice(0, 6);
}

/** Simuliert dt Sekunden Kampf. Gibt neuen Zustand und Ereignisse zurück. */
export function tick(state, dt) {
  const s = { ...state, battle: { ...state.battle, enemy: { ...state.battle.enemy } }, zones: { ...state.zones }, stats: { ...state.stats } };
  const b = s.battle;
  const zone = currentZone(s);
  const ts = teamStats(s);
  const events = { kills: 0, credits: 0, bossKilled: false, defeated: false };

  if (ts.atk <= 0) return { state: s, events };
  b.teamHp = Math.min(b.teamHp, ts.hp);

  if (b.recoverIn > 0) {
    b.recoverIn = Math.max(0, b.recoverIn - dt);
    b.teamHp = Math.min(ts.hp, b.teamHp + (ts.hp / RECOVER_TIME) * dt);
    if (b.recoverIn === 0) {
      b.teamHp = ts.hp;
      b.enemy = spawnEnemy(zone, false);
    }
    return { state: s, events };
  }

  if (b.spawnIn > 0) {
    b.spawnIn = Math.max(0, b.spawnIn - dt);
    // Zwischen zwei Gegnern verschnauft das Team etwas
    b.teamHp = Math.min(ts.hp, b.teamHp + (ts.heal + ts.hp * BREATHER_REGEN) * dt);
    return { state: s, events };
  }

  b.enemy.hp -= ts.atk * dt;
  b.teamHp = Math.min(ts.hp, b.teamHp - b.enemy.atk * dt + ts.heal * dt);

  if (b.enemy.hp <= 0) {
    const prog = { ...zoneProgress(s, zone.id) };
    if (b.enemy.boss) {
      prog.cleared = true;
      s.credits += zone.bossReward;
      events.credits += zone.bossReward;
      events.bossKilled = true;
      s.stats.bossKills += 1;
      addLog(b, `👑 ${b.enemy.name} besiegt! +${zone.bossReward} Credits`);
    } else {
      prog.kills += 1;
      s.credits += zone.reward;
      events.credits += zone.reward;
      events.kills += 1;
      s.stats.kills += 1;
    }
    s.zones[zone.id] = prog;
    b.enemy = spawnEnemy(zone, false);
    b.spawnIn = SPAWN_DELAY;
  } else if (b.teamHp <= 0) {
    events.defeated = true;
    addLog(b, b.enemy.boss ? `💥 Gegen ${b.enemy.name} verloren. Rückzug!` : '💥 Team besiegt. Rückzug!');
    b.teamHp = 0;
    b.recoverIn = RECOVER_TIME;
  }
  return { state: s, events };
}

/** Offline-Fortschritt: Simulation in 1-Sekunden-Schritten (nur normale Gegner). */
export function simulateOffline(state, seconds) {
  const total = Math.min(Math.max(0, Math.floor(seconds)), OFFLINE_CAP);
  let s = state;
  if (s.battle.enemy.boss) s = resetBattle(s, false);
  const before = { credits: s.credits, kills: s.stats.kills };
  for (let i = 0; i < total; i++) {
    s = tick(s, 1).state;
    // Offline wird nie ein Boss gekämpft
  }
  return {
    state: s,
    summary: { seconds: total, credits: s.credits - before.credits, kills: s.stats.kills - before.kills },
  };
}

export function canChallengeBoss(state) {
  const zone = currentZone(state);
  return zoneProgress(state, zone.id).kills >= zone.waves && !state.battle.enemy.boss;
}

export function challengeBoss(state) {
  if (!canChallengeBoss(state)) return state;
  const s = resetBattle(state, true);
  addLog(s.battle, `⚔️ Boss-Kampf gegen ${s.battle.enemy.name}!`);
  return s;
}

export function recruit(state, rng = Math.random) {
  const cost = recruitCost(state);
  if (state.credits < cost) return state;
  const classIds = Object.keys(CLASSES);
  const classId = classIds[Math.floor(rng() * classIds.length)];
  const totalWeight = Object.values(RARITIES).reduce((a, r) => a + r.weight, 0);
  let roll = rng() * totalWeight;
  let rarity = 'common';
  for (const [key, r] of Object.entries(RARITIES)) {
    if (roll < r.weight) { rarity = key; break; }
    roll -= r.weight;
  }
  const c = makeCharacter(classId, rarity);
  const team = state.team.length < MAX_TEAM_SIZE ? [...state.team, c.id] : state.team;
  return withTeamHpScaled(state, { ...state, credits: state.credits - cost, roster: [...state.roster, c], team, lastRecruit: c.id });
}

export function upgrade(state, charId) {
  const c = state.roster.find((x) => x.id === charId);
  if (!c) return state;
  const cost = upgradeCost(c);
  if (state.credits < cost) return state;
  const roster = state.roster.map((x) => (x.id === charId ? { ...x, level: x.level + 1 } : x));
  return withTeamHpScaled(state, { ...state, credits: state.credits - cost, roster });
}

export function toggleTeam(state, charId) {
  let team;
  if (state.team.includes(charId)) {
    if (state.team.length <= 1) return state; // mindestens ein Mitglied
    team = state.team.filter((id) => id !== charId);
  } else {
    if (state.team.length >= MAX_TEAM_SIZE) return state;
    team = [...state.team, charId];
  }
  return withTeamHpScaled(state, { ...state, team });
}

// Hält den HP-Anteil des Teams gleich, wenn sich die maximalen HP ändern.
function withTeamHpScaled(prev, next) {
  const oldMax = teamStats(prev).hp;
  const newMax = teamStats(next).hp;
  const ratio = oldMax > 0 ? prev.battle.teamHp / oldMax : 1;
  return { ...next, battle: { ...next.battle, teamHp: newMax * ratio } };
}

export function serialize(state) {
  return JSON.stringify(state);
}

export function deserialize(json) {
  try {
    const s = JSON.parse(json);
    if (!s || s.version !== SAVE_VERSION || !Array.isArray(s.roster)) return null;
    return s;
  } catch {
    return null;
  }
}
