// Ein Spieler läuft eine Saison lang (eigener Prozess, damit mehrere Spieler parallel rechnen).
// Aufruf: node tools/playtest/world/chunk.js <spieler> <saison> <ordner>
// Liest <ordner>/world.json (Entscheidungen des Spielleiters) und <ordner>/<spieler>.state.json,
// schreibt Spielstand, Kennzahlen (<spieler>.s<n>.json) und den Stand an Tag 20 (für den PvP-Vergleich).
//
// Die Uhr ist simuliert: Date.now() liefert die Spielzeit, damit alle Teile des Spiels (Saisonuhr, Funkstille,
// PvP-Sperre, Forschung) dieselbe Zeit sehen wie in der App.
import fs from 'node:fs';
import path from 'node:path';

let NOW = 0;
const realNow = Date.now;
Date.now = () => NOW;

const G = await import('../../../src/game/engine.js');
const SE = await import('../../../src/game/season.js');
const W = await import('../../../src/game/war.js');
const WD = await import('../../../src/game/warData.js');
const ST = await import('../../../src/game/story.js');
const F = await import('../../../src/game/fleet.js');
const CH = await import('../../../src/game/chronicleData.js');
const PK = await import('../../../src/game/purgeKinds.js');
const CU = await import('../../../src/game/catchup.js');
const { checkState, checkRoundtrip, frontier } = await import('../invariants.js');
const { install } = await import('../rng.js');
const { playerById } = await import('./players.js');
const { zoneLabel } = await import('../sim.js');

const [pid, seasonArg, dir] = process.argv.slice(2);
const season = Number(seasonArg);
const player = playerById(pid);
const DAY = 86400e3;

// ---------- Welt (Spielleiter) anwenden, wie es seine Datei-Änderungen täten ----------
export function applyWorld(world) {
  for (const [id, e] of Object.entries(world.plan ?? {})) SE.SEASON_PLAN[id] = { ...(SE.SEASON_PLAN[id] ?? {}), ...e };
  for (const [id, e] of Object.entries(world.chronicle ?? {})) CH.WORLD_CHRONICLE[id] = e;
  for (const [id, e] of Object.entries(world.extra ?? {})) CH.STORY_EXTRA[id] = e;
  if (world.custom && Object.keys(world.custom).length) {
    Object.assign(CH.CUSTOM_KINDS, world.custom);
    Object.assign(SE.KINDS, PK.allKinds(CH.CUSTOM_KINDS));
  }
}
const world = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8'));
applyWorld(world);

// ---------- Lauf ----------
const bot = player.bot;
const interval = Math.max(bot.interval ?? 15, 30);
if (fs.existsSync(path.join(dir, `${pid}.s${season}.json`))) { console.log(`${pid} S${season}: bereits fertig, übersprungen`); process.exit(0); }
const statePath = path.join(dir, `${pid}.state.json`);
const memPath = path.join(dir, `${pid}.mem.json`);
const start = season === 1 ? SE.seasonStart(1) : SE.seasonStart(season) + DAY;
const joinAt = SE.seasonStart(player.join.season) + player.join.day * DAY;
const end = process.env.SIM_DAYS ? Math.max(start, joinAt) + Number(process.env.SIM_DAYS) * DAY : SE.seasonStart(season + 1) + DAY; // bis in die Funkstille der nächsten Saison: dort liest der Spielleiter
const rng = install(season * 100003 + pid.length * 7919 + pid.charCodeAt(0) * 31);

const findings = new Map();
const lastActions = [];
let s;
let t0 = Math.max(start, joinAt);
NOW = t0;
const find = (code, severity, msg, extra = {}) => {
  const f = findings.get(code);
  if (f) { f.count++; return; }
  findings.set(code, { code, severity, msg, count: 1, first: { at: new Date(NOW).toISOString(), player: pid, season, lastActions: lastActions.slice(-8), ...extra } });
};
const check = (state, where) => { for (const v of checkState(state)) find(v.code, 'hart', `${v.msg} (${where})`); };

const metrics = {
  player: pid, name: player.name, season, joined: null, sessions: 0, actions: {}, earned: 0,
  phases: {}, purge: null, k7Cleared: null, k7ClearedAfterPurge: null, maxPlanets: 0, maxClaimed: 0, warEvents: {},
  story: {}, intro: null, crashed: null, catchUp: null,
};

if (fs.existsSync(statePath)) {
  s = G.deserialize(fs.readFileSync(statePath, 'utf8'));
  // Wie die App beim Öffnen: Saisonwechsel prüfen, Offline-Zeit nachholen (höchstens 8 h zählen)
  const before = SE.getSeason(s).id;
  const chk = SE.checkSeason(s, t0);
  const elapsed = (t0 - (s.lastTick ?? t0)) / 1000;
  s = chk.state;
  if (chk.purged) metrics.catchUp = { from: before, to: SE.getSeason(s).id, report: s.season.report, awayDays: +(elapsed / 86400).toFixed(1) };
} else {
  s = { ...G.newGame(t0), lastTick: t0 };
  s = { ...s, season: { ...s.season, lastSettle: t0 } };
  metrics.joined = new Date(t0).toISOString();
  metrics.intro = ST.newcomerIntro(s, t0);
}
const mem = fs.existsSync(memPath) ? JSON.parse(fs.readFileSync(memPath, 'utf8')) : bot.init();
if (fs.existsSync(memPath)) { mem.lastTeam = -1e9; mem.lastBossTry = -1e9; }

let t = (t0 - SE.SEASON.epoch) / 1000; // Sekunden seit Saison 1 (für die Bot-Zeitgeber)
const nowMs = () => SE.SEASON.epoch + t * 1000;
let earned = 0;
const defeats = [];
const incomeWindow = [];
const ctx = {
  rng, W, SE, SECTOR: WD.SECTOR, JUMPS: WD.JUMPS, WAR: WD.WAR, COMMAND_TREE: WD.COMMAND_TREE,
  get t() { return t; },
  session: 0,
  act(name, fn, state, ...a) {
    metrics.actions[name] = (metrics.actions[name] ?? 0) + 1;
    const next = fn(state, ...a);
    lastActions.push(`${new Date(nowMs()).toISOString().slice(5, 16)} ${name}${next === state ? ' → nichts' : ''}`);
    if (lastActions.length > 20) lastActions.shift();
    if (next !== state) check(next, `nach ${name}`);
    return next;
  },
  checkRecruitAfterDismiss() {},
  now: () => nowMs(),
  incomeLast(sec) { const old = incomeWindow.find(([ts]) => ts >= t - sec); return old ? earned - old[1] : earned; },
  recentDefeats(sec) { return defeats.filter((d) => d > t - sec).length; },
  frontierZone: null,
  reload(state) { return G.deserialize(G.serialize(state)) ?? state; },
};
// frontierZone wie in sim.js (vorderste offene Zone)
const { WORLD, ZONES_PER_REGION } = await import('../../../src/game/data.js');
ctx.frontierZone = (state) => {
  for (const p of WORLD) for (const r of p.regions) for (let i = 1; i <= ZONES_PER_REGION; i++) {
    if (G.zoneUnlocked(state, p.id, r.id, i) && !state.zones[G.zoneKey(p.id, r.id, i)]?.cleared) return [p.id, r.id, i];
  }
  return null;
};

const K7 = WORLD[0];
const HYP = WORLD[1];
const hyperionDone = (state) => !!HYP && HYP.regions.every((r) => state.zones[G.zoneKey(HYP.id, r.id, ZONES_PER_REGION)]?.cleared);
const k7Done = (state) => K7.regions.every((r) => state.zones[G.zoneKey(K7.id, r.id, ZONES_PER_REGION)]?.cleared);

/** Wie App.catchUp: Saison prüfen, Offline-Zeit, Bastion verbuchen. */
function wake(state, now) {
  const chk = SE.checkSeason(state, now);
  if (chk.purged) onPurge(state, chk.state, now);
  let x = chk.state;
  const elapsed = (now - (x.lastTick ?? now)) / 1000;
  if (elapsed > 10) {
    const before = x.credits;
    const r = G.simulateOffline(x, elapsed, rng);
    earned += r.summary.earned ?? r.state.credits - before;
    x = r.state;
    check(x, 'nach Offline-Fortschritt');
  }
  return SE.settle({ ...x, lastTick: now }, now);
}

function onPurge(prev, next, now) {
  const rep = next.season.report;
  metrics.purge = {
    at: new Date(now).toISOString(), from: SE.getSeason(prev).id, to: SE.getSeason(next).id,
    points: Math.round(SE.getSeason(prev).points ?? 0), lastSettleH: +((now - (SE.getSeason(prev).lastSettle ?? now)) / 3600e3).toFixed(1),
    frontier: zoneLabel(frontier(prev)), planets: W.heldPlanets(prev).length, report: rep,
    fleet: F.fleetSummary ? summarizeFleet(prev) : null,
  };
  check(next, 'nach dem Purge');
  for (const v of checkRoundtrip(next)) find('purge-' + v.code, 'hart', v.msg + ' (nach dem Purge)');
  mem.lastTeam = -1e9;
  metrics.purgeT = t;
}

function summarizeFleet(state) {
  const f = state.fleet;
  return { ship: !!G.hasShip?.(state), station: F.stationLevel(state), post: F.getFleet(state).cruisers.filter((c) => c.post).length, cruisers: F.getFleet(state).cruisers.length };
}

function phaseSnapshot(state, now, label) {
  const se = SE.getSeason(state);
  const plan = SE.planPurge(state);
  metrics.phases[label] = {
    at: new Date(now).toISOString(), season: se.id, phase: SE.phaseAt(state, now).id,
    frontier: zoneLabel(frontier(state)), companies: state.barracks?.companies?.length ?? 0, maxLevel: state.flagship.guns,
    credits: Math.round(state.credits), power: Math.round(W.teamPower(state)),
    planets: W.heldPlanets(state).length, claimed: WD.SECTOR.planets.filter((p) => state.war?.sector?.[p.id]?.claimed).length,
    systems: W.systemBonusList(state).length, command: state.command?.earned ?? 0, archive: state.command?.archive ?? 0,
    points: Math.round(se.points ?? 0), tier: SE.seasonTier(state), galaxyTier: se.galaxyTier ?? 0,
    quota: plan.quota.total, keep: plan.survivors.length, grace: plan.grace,
    fleet: summarizeFleet(state), stats: se.stats, kind: SE.cfg(state).kind, lateFactor: SE.cfg(state).lateFactor ?? 1,
    frontBonus: +CU.frontBonus(state, now).toFixed(2), rebuild: +SE.rebuildBonus(state).toFixed(2),
  };
}

const marks = [
  { label: 'calm', at: SE.seasonStart(season) + 1.5 * DAY },
  { label: 'reconquest', at: SE.seasonStart(season) + 12 * DAY },
  { label: 'day20', at: SE.seasonStart(season) + 20 * DAY, save: true },
  { label: 'omens', at: SE.seasonStart(season) + 24 * DAY },
  { label: 'final', at: SE.seasonEnd(season) - 60e3 },
  { label: 'nextCalm', at: SE.seasonStart(season + 1) + DAY - 60e3 },
].filter((m) => m.at > t0 && m.at <= end);

const absent = (player.absent ?? []).includes(season);
const schedule = bot.schedule ?? { online: 1e12, offline: 0 };
let onlineUntil = absent ? -1 : nowMs() / 1000 + schedule.online;
let nextAct = t, nextCheck = t, nextRoundtrip = t + 3600;
const DT = 0.5;
const wall0 = realNow();

try {
  s = wake(s, nowMs());
  const markLoop = () => {
    while (marks.length && nowMs() >= marks[0].at) {
      const m = marks.shift();
      phaseSnapshot(s, nowMs(), m.label);
      if (pid === 'sturm' || !metrics.story[m.label]) {
        const ch = ST.chapter(s, nowMs());
        metrics.story[m.label] = { title: ch.title, date: ch.date, text: ch.text, rule: ch.rule ?? null, sitrep: ST.sitrep(s, nowMs()) };
      }
      if (m.save) fs.writeFileSync(path.join(dir, `${pid}.s${season}.day20.json`), G.serialize(s));
    }
  };
  let nextLog = nowMs() + 5 * DAY;
  while (nowMs() < end) {
    NOW = nowMs();
    if (NOW >= nextLog) { nextLog += 5 * DAY; process.stderr.write(`${pid} S${season} Tag ${((NOW - SE.seasonStart(season)) / DAY).toFixed(0)} (${Math.round((realNow() - wall0) / 1000)} s)\n`); }
    markLoop();
    if (absent) {
      // Saison ausgelassen: Spiel bleibt zu
      t = (end - SE.SEASON.epoch) / 1000;
      break;
    }
    if (nowMs() / 1000 >= onlineUntil) {
      // Pause: Zeit springt, beim nächsten Öffnen holt die App alles nach
      const next = Math.min(end, nowMs() + schedule.offline * 1000);
      // Phasenmarken in der Pause: Stand vor dem Aufwachen (wie ein anderer Spieler ihn sähe)
      while (marks.length && marks[0].at <= next) {
        t = (marks[0].at - SE.SEASON.epoch) / 1000; NOW = nowMs();
        markLoop();
      }
      t = (next - SE.SEASON.epoch) / 1000;
      NOW = nowMs();
      if (nowMs() >= end) break;
      s = wake(s, nowMs());
      ctx.session++;
      metrics.sessions++;
      onlineUntil = nowMs() / 1000 + schedule.online;
      nextAct = t;
      continue;
    }
    if (t >= nextAct) {
      s = { ...s, lastTick: nowMs() };
      s = bot.step(s, ctx, mem);
      nextAct = t + interval;
    }
    const r = G.tick(s, DT, rng);
    s = { ...r.state };
    t += DT;
    earned += r.events.credits;
    if (r.events.defeated) { defeats.push(t); if (defeats.length > 100) defeats.shift(); }
    if (r.events.war) for (const k of Object.keys(r.events.war)) if (r.events.war[k]) metrics.warEvents[k] = (metrics.warEvents[k] ?? 0) + 1;
    if (t >= nextCheck) {
      NOW = nowMs();
      const chk = SE.checkSeason({ ...s, lastTick: nowMs() }, nowMs());
      if (chk.purged) onPurge(s, chk.state, nowMs());
      s = SE.settle({ ...chk.state, lastTick: nowMs() }, nowMs());
      check(s, 'Kampf-Tick');
      nextCheck = t + 10;
      incomeWindow.push([t, earned]);
      while (incomeWindow.length > 1 && incomeWindow[1][0] <= t - 600) incomeWindow.shift();
      metrics.maxPlanets = Math.max(metrics.maxPlanets, W.heldPlanets(s).length);
      metrics.maxSystems = Math.max(metrics.maxSystems ?? 0, W.systemBonusList(s).filter((x) => !WD.SYSTEMS[x.id]?.home).length);
      if (!metrics.hyperionCleared && hyperionDone(s) && SE.getSeason(s).id === season) metrics.hyperionCleared = +((nowMs() - SE.seasonStart(season)) / 3600e3).toFixed(1);
      metrics.maxClaimed = Math.max(metrics.maxClaimed, WD.SECTOR.planets.filter((p) => s.war?.sector?.[p.id]?.claimed).length);
      if (!metrics.k7Cleared && k7Done(s) && SE.getSeason(s).id === season) metrics.k7Cleared = +((nowMs() - SE.seasonStart(season)) / 3600e3).toFixed(1);
      if (metrics.purgeT != null && !metrics.k7ClearedAfterPurge && k7Done(s)) metrics.k7ClearedAfterPurge = +((t - metrics.purgeT) / 3600).toFixed(1);
    }
    if (t >= nextRoundtrip) {
      for (const v of checkRoundtrip(s)) find(v.code, 'hart', v.msg);
      nextRoundtrip = t + 6 * 3600;
    }
  }
  NOW = nowMs();
  markLoop();
} catch (err) {
  metrics.crashed = { message: err.message, stack: err.stack?.split('\n').slice(0, 8).join('\n'), lastActions: lastActions.slice(-10) };
  find('crash', 'hart', `Absturz: ${err.message}`, { stack: metrics.crashed.stack });
}

metrics.earned = Math.round(earned);
metrics.wallSec = Math.round((realNow() - wall0) / 1000);
metrics.final = { season: SE.getSeason(s).id, companies: s.barracks?.companies?.length ?? 0, frontier: zoneLabel(frontier(s)), credits: Math.round(s.credits), account: { veteran: s.account?.veteran, seasons: (s.account?.seasons ?? []).map((a) => ({ id: a.id, kind: a.kind, points: Math.round(a.points), tier: a.tier, galaxyTier: a.galaxyTier, kept: a.kept, fallen: a.fallen, crew: a.crew })) }, command: s.command?.earned ?? 0, mentors: s.command?.mentors ?? {} };
metrics.findings = [...findings.values()];
fs.writeFileSync(statePath, G.serialize({ ...s, lastTick: s.lastTick ?? NOW }));
fs.writeFileSync(memPath, JSON.stringify(mem));
fs.writeFileSync(path.join(dir, `${pid}.s${season}.json`), JSON.stringify(metrics, null, 1));
console.log(`${pid} S${season}: ${metrics.wallSec}s, ${metrics.final.frontier}, Funde ${metrics.findings.length}${metrics.crashed ? ' ABSTURZ ' + metrics.crashed.message : ''}`);
