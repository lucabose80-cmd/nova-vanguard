// Ein einzelner Bot-Lauf über die Engine (ohne Browser). Von run.js und dem Test genutzt.
import * as G from '../../src/game/engine.js';
import * as K from '../../src/game/flagship.js';
import { WORLD, ZONES_PER_REGION } from '../../src/game/data.js';
import { install, restore } from './rng.js';
import { checkState, checkRoundtrip, frontier } from './invariants.js';
import { scout, BOTS } from './bots.js';

// Galaxiekrieg ist optional (erst ab v0.8.0 vorhanden)
export let W = null, WD = null;
try {
  W = await import('../../src/game/war.js');
  WD = await import('../../src/game/warData.js');
} catch { /* ohne Krieg */ }
// Saison/Purge (ab 0.9.44, optional)
export let SE = null;
try { SE = await import('../../src/game/season.js'); } catch { /* ohne Saison */ }

export const REGION_LIST = WORLD.flatMap((p) => p.regions.map((r) => ({ planet: p.id, region: r.id, name: `${p.name} / ${r.name}` })));
export const fmtH = (sec) => (sec / 3600).toFixed(sec < 36000 ? 2 : 1) + ' h';
export const zoneLabel = (n) => {
  if (n <= 0) return '–';
  const r = REGION_LIST[Math.floor((n - 1) / ZONES_PER_REGION)];
  return r ? `${r.name} Z${((n - 1) % ZONES_PER_REGION) + 1}` : `#${n}`;
};

// ---------- Ein Lauf ----------
/** Aktionen, die Credits bringen: Quelle für die Einkommens-Tabelle im Bericht. */
const SOURCE_OF = { claimDrop: 'Abwürfe', claimDaily: 'Tagesaufträge', claimExpedition: 'Expeditionen', dismiss: 'Entlassen (Abfindung)', abandonPlanet: 'Krieg' };

export function runOne(bot, seed, { hours = 24, dt = 0.5, stallHours = 4 } = {}) {
  resetPeak();
  const HOURS = hours, DT = dt, STALL_H = bot.stallHours ?? stallHours; // Idle-Spieler brauchen für Endbosse legitim länger
  const rng = install(seed * 7919 + bot.id.length * 104729);
  const end = HOURS * 3600 + (bot.warmup ? bot.warmup.hours * 3600 : 0);
  const findings = new Map(); // code -> { code, severity, msg, count, first }
  const lastActions = [];
  const defeats = [];
  const run = {
    bot: bot.id, seed, crashed: null, actions: {}, noops: {},
    regionClears: {}, bossFails: 0, defeats: 0, earned: 0, offlineEarned: 0,
    recruitBlocked: { count: 0, waited: 0 }, stalls: [], checkpoints: [],
  };
  let s = G.newGame(0);
  let t = 0;
  // Späte Chaos-Läufe: erst ein Optimierer bis ins Endspiel (Krieg, Zeitdehnung, Auto-Upgrade), dann übernimmt der Bot
  if (bot.warmup) {
    const w = runOne(BOTS[bot.warmup.bot], seed, { hours: bot.warmup.hours, dt, stallHours });
    s = w.finalState;
    t = bot.warmup.hours * 3600;
    install(seed * 7919 + bot.id.length * 104729);
  }
  // Saison-Bots: die Saisonuhr startet so, dass die Spielzeit mitten in der Rückeroberung liegt (Tag 22);
  // nach dem Purge läuft derselbe Bot in der neuen Saison weiter
  if (bot.season && SE) {
    const skew = SE.seasonStart(s.season?.id ?? 1) + (bot.season.startDay ?? 22) * 86400e3 - t * 1000;
    s = { ...s, lastTick: t * 1000, season: { ...SE.getSeason(s), skew, lastSettle: t * 1000, nestDay: -1 } };
    run.seasonLog = [];
  }
  let lastFrontier = 0, lastProgressT = t, stallReported = -1;
  const incomeWindow = []; // [t, credits]

  const find = (code, severity, msg, extra = {}) => {
    const f = findings.get(code);
    if (f) { f.count++; return; }
    findings.set(code, { code, severity, msg, count: 1, first: { t, seed, bot: bot.id, location: { ...s.location }, lastActions: lastActions.slice(-8), ...extra } });
  };
  const check = (state, where) => {
    for (const v of checkState(state)) find(v.code, 'hart', `${v.msg} (${where})`);
  };

  const ctx = {
    rng, W, SE, SECTOR: WD?.SECTOR, JUMPS: WD?.JUMPS, WAR: WD?.WAR, COMMAND_TREE: WD?.COMMAND_TREE,
    get t() { return t; },
    session: 0,
    act(name, fn, state, ...a) {
      run.actions[name] = (run.actions[name] ?? 0) + 1;
      const before = name === 'advanceRegion' ? G.nextRegionStep(state) : null;
      const next = fn(state, ...a);
      if (next !== state && next.credits > state.credits && SOURCE_OF[name]) {
        run.income ??= {};
        run.income[SOURCE_OF[name]] = (run.income[SOURCE_OF[name]] ?? 0) + (next.credits - state.credits);
      }
      if ((name === 'startOperation' || name === 'startSeize' || name === 'startBreach') && next !== state && next.credits < state.credits) {
        run.tollPaid = (run.tollPaid ?? 0) + (state.credits - next.credits);
        run.tolls = (run.tolls ?? 0) + 1;
      }
      lastActions.push(`${fmtH(t)} ${name}(${a.filter((x) => typeof x !== 'function').map((x) => JSON.stringify(x)).join(', ')})${next === state ? ' → nichts' : ''}`);
      if (lastActions.length > 20) lastActions.shift();
      if (next === state) run.noops[name] = (run.noops[name] ?? 0) + 1;
      if (name === 'advanceRegion' && before && (before.kind === 'buy' || before.kind === 'travel') && next === state) {
        find('advance-noop', 'hart', `Weiter-Knopf (${before.kind}) zeigt Aktion, aber advanceRegion tut nichts`);
      }
      if (next !== state) check(next, `nach ${name}`);
      return next;
    },
    /** Nach dem Entlassen: kann man den frei gewordenen Platz sofort neu besetzen? */
    checkRecruitAfterDismiss(state) {
      if (state.roster.length >= G.rosterCapacity(state)) return;
      const offers = state.market.offers.map((o, i) => o && { i, price: G.offerPrice(state, o) }).filter(Boolean);
      const affordable = offers.filter((o) => o.price <= state.credits);
      if (G.hiresLeft(state) <= 0 || offers.length === 0) {
        run.recruitBlocked.count++;
        run.recruitBlocked.waited += state.market.refreshIn;
        // Bewusste Regel (Marktrunden begrenzen das Anwerben, Entlassen gibt schon einen Platz zurück): nur zählen, kein Befund
      } else if (affordable.length && !affordable.some((o) => G.canBuy(state, o.i))) {
        find('recruit-blocked', 'hart', 'Nach dem Entlassen: Platz frei, Geld da, Kontingent da, aber canBuy() = false');
      }
    },
    /** Simulierte Uhrzeit in ms (Tagesaufträge, Expeditionen). */
    now() {
      return t * 1000;
    },
    incomeLast(sec) {
      const old = incomeWindow.find(([ts]) => ts >= t - sec);
      return old ? run.earned - old[1] : run.earned;
    },
    recentDefeats(sec) {
      return defeats.filter((d) => d > t - sec).length;
    },
    frontierZone(state) {
      for (const p of WORLD) for (const r of p.regions) for (let i = 1; i <= ZONES_PER_REGION; i++) {
        if (G.zoneUnlocked(state, p.id, r.id, i) && !state.zones[G.zoneKey(p.id, r.id, i)]?.cleared) return [p.id, r.id, i];
      }
      return null;
    },
    reload(state) {
      for (const v of checkRoundtrip(state)) find(v.code, 'hart', v.msg);
      return G.deserialize(G.serialize(state)) ?? state;
    },
    offline(state, sec) {
      const before = state.credits;
      const r = G.simulateOffline(state, sec);
      // Brutto-Einnahmen: Auto-Upgrade gibt offline gleichzeitig aus, das ist kein negatives Einkommen
      const got = r.summary.earned ?? r.state.credits - before;
      run.offlineEarned += got;
      run.earned += got;
      run.income ??= {};
      run.income['Kampf'] = (run.income['Kampf'] ?? 0) + got;
      t += r.summary.seconds;
      check(r.state, 'nach Offline-Fortschritt');
      return r.state;
    },
  };

  const mem = bot.init();
  let nextAct = t;
  let nextCheck = t, nextRoundtrip = t + 1800, nextCheckpoint = t + 3600;
  let onlineUntil = bot.schedule ? bot.schedule.online : Infinity;

  try {
    while (t < end) {
      if (t >= onlineUntil) {
        s = ctx.offline(s, bot.schedule.offline);
        ctx.session++;
        onlineUntil = t + bot.schedule.online;
        nextAct = t;
      }
      if (t >= nextAct) {
        s = bot.step(s, ctx, mem);
        nextAct = t + bot.interval;
      }
      const prevLoc = s.location;
      const r = G.tick(s, DT, rng);
      const e = r.events;
      s = r.state;
      t += DT;
      run.earned += e.credits;
      run.income ??= {};
      run.income['Kampf'] = (run.income['Kampf'] ?? 0) + e.credits;
      if (e.defeated) {
        run.defeats++;
        defeats.push(t);
        if (defeats.length > 200) defeats.shift();
        if (r.state.battle.enemy.boss) run.bossFails++;
      }
      if (e.bossKilled) {
        const key = `${prevLoc.planet}-${prevLoc.region}`;
        if (!run.regionClears[key]) run.regionClears[key] = t;
        // Softlock-Prüfung nach dem Gebietsboss
        const next = G.nextRegionOf(prevLoc.planet, prevLoc.region);
        // Flottenkern (0.9.172): Begleitschiff statt Bodenfahrzeug
        const ride = s.flagship ? K.hasEscort(s) : G.ownsGroundVehicle(s);
        if (next && s.autoAdvance !== false && ride && s.location.region === prevLoc.region) {
          find('boss-no-advance', 'hart', 'Nach dem Gebietsboss mit Fahrzeug und Auto-Weiter bleibt das Team im alten Gebiet');
        }
        if (next && !ride && !G.nextRegionStep(s)) {
          find('boss-no-next-step', 'hart', 'Nach dem Gebietsboss ohne Fahrzeug gibt es keinen Weiter-Schritt (kein Knopf)');
        }
      }
      if (e.war?.failed) run.warFails = (run.warFails ?? 0) + 1;
      if (e.war?.captured) run.warCaptures = (run.warCaptures ?? 0) + 1;
      if (e.war) for (const k of Object.keys(e.war)) if (e.war[k]) { run.warEvents ??= {}; run.warEvents[k] = (run.warEvents[k] ?? 0) + 1; }

      if (bot.season && SE && t >= nextCheck) {
        const before = mem.phase ?? SE.phaseAt(s, t * 1000);
        s = { ...s, lastTick: t * 1000 };
        const c = SE.checkSeason(s, t * 1000);
        if (c.purged) {
          run.seasonLog.push({ t, purge: true, report: c.state.season.report, frontierBefore: frontier(s), roster: s.roster.length, credits: s.credits });
          s = { ...c.state, lastTick: t * 1000 };
          check(s, 'nach dem Purge');
          for (const v of checkRoundtrip(s)) find('purge-' + v.code, 'hart', v.msg + ' (nach dem Purge)');
          mem.afterPurge = t;
          mem.lastTeam = -1e9;
          lastFrontier = 0; lastProgressT = t; // neuer Anlauf: Fortschrittsmaß neu starten
        } else s = SE.settle(c.state, t * 1000);
        const ph = SE.phaseAt(s, t * 1000);
        if (ph && before && ph.id !== before.id) run.seasonLog.push({ t, phase: ph.id, points: s.season?.points ?? 0, frontier: frontier(s) });
        mem.phase = ph;
      }
      if (t >= nextCheck) {
        check(s, 'Kampf-Tick');
        nextCheck = t + 10;
        // Fortschritt / Hänger
        const f = frontier(s);
        if (f > lastFrontier) { lastFrontier = f; lastProgressT = t; }
        incomeWindow.push([t, run.earned]);
        while (incomeWindow.length > 1 && incomeWindow[1][0] <= t - 3600) incomeWindow.shift();
        if (!bot.noStallCheck && t - lastProgressT > (STALL_H + (bot.schedule ? bot.schedule.offline / 3600 : 0)) * 3600 && stallReported !== lastFrontier && lastFrontier < REGION_LIST.length * ZONES_PER_REGION) {
          stallReported = lastFrontier;
          const inc = run.earned - incomeWindow[0][1];
          const z = G.currentZone(s);
          const bossScout = z.boss ? scout({ ...s, zones: { ...s.zones, [z.key]: { ...G.zoneProgress(s), kills: z.waves } } }) : null;
          const st = G.nextRegionStep(s);
          const stall = {
            since: lastProgressT, frontier: zoneLabel(lastFrontier), at: `${s.location.planet}-${s.location.region}-z${s.location.zoneIndex}`,
            incomePerH: Math.round(inc), credits: Math.round(s.credits), autoAdvance: s.autoAdvance,
            bossScout: bossScout && { win: bossScout.win, left: +bossScout.left.toFixed(2) }, nextStep: st?.kind ?? null,
            team: s.team.length, maxLevel: s.flagship ? s.flagship.guns : Math.max(...s.roster.map((c) => c.level)),
          };
          run.stalls.push(stall);
          if (st?.kind === 'space') { run.contentEnd = run.contentEnd ?? lastProgressT; continue; }
          if (inc <= 0) find(`stall-no-income`, 'hart', `Hängt ohne Einnahmen (${stall.frontier}): Team kommt weder vor noch zurück`, { stall });
          else if (st?.kind === 'poor') find('stall-vehicle', 'Balancing', `Hängt beim Fahrzeugkauf nach ${stall.frontier}`, { stall });
          else if (bossScout && !bossScout.win) find(`stall-boss-${bot.id}`, 'Balancing', `${bot.label}: Gebietsboss-Wand bei ${stall.frontier} (Boss behält ${Math.round(bossScout.left * 100)} % HP)`, { stall });
          else find(`stall-${bot.id}`, 'Balancing', `${bot.label}: ${STALL_H} h ohne neue Zone bei ${stall.frontier}`, { stall });
        }
      }
      if (t >= nextRoundtrip) {
        for (const v of checkRoundtrip(s)) find(v.code, 'hart', v.msg);
        nextRoundtrip = t + 1800;
      }
      while (t >= nextCheckpoint) {
        run.checkpoints.push(snapshot(s, t));
        nextCheckpoint += 3600;
      }
    }
  } catch (err) {
    run.crashed = { t, message: err.message, stack: err.stack?.split('\n').slice(0, 6).join('\n'), lastActions: lastActions.slice(-10) };
    findings.set('crash', { code: 'crash', severity: 'hart', msg: `Absturz: ${err.message}`, count: 1, first: { t, seed, bot: bot.id, location: s?.location, lastActions: lastActions.slice(-10), stack: run.crashed.stack } });
  }
  restore();
  run.final = snapshot(s, t);
  run.finalState = s;
  run.findings = [...findings.values()];
  return run;
}

export function snapshot(s, t) {
  const f = frontier(s);
  return {
    t, frontier: f, frontierLabel: zoneLabel(f), credits: Math.round(s.credits), roster: s.roster.length, team: s.team.length,
    maxLevel: s.flagship ? s.flagship.guns : Math.max(...s.roster.map((c) => c.level)), avgTeamLevel: Math.round(G.teamMembers(s).reduce((a, c) => a + c.level, 0) / Math.max(1, s.team.length)),
    vehicles: Object.keys(G.garage(s).owned), kills: s.stats.kills, bossKills: s.stats.bossKills,
    power: W ? Math.round(W.teamPower(s)) : null,
    war: W && s.war?.joined ? warSnapshot(s) : null,
    ...(W ? powerSnapshot(s) : {}),
  };
}


// Höchstwerte über den Lauf (Bots geben Planeten für Kommandopunkte auf; gezählt wird, was je gleichzeitig gehalten wurde)
const peak = { planets: 0, systems: 0 };
export function resetPeak() { peak.planets = 0; peak.systems = 0; }

function warSnapshot(s) {
  const planets = W.heldPlanets(s).length;
  const systems = W.systemProgress ? Object.keys(WD.SYSTEMS).filter((id) => !WD.SYSTEMS[id].home && W.systemProgress(s, id).owned === W.systemProgress(s, id).total && W.systemProgress(s, id).total > 0).length : 0;
  peak.planets = Math.max(peak.planets, planets);
  peak.systems = Math.max(peak.systems, systems);
  return { planets, systems, maxPlanets: peak.planets, maxSystems: peak.systems, points: s.command?.earned ?? 0, regions: WD.SECTOR.planets.reduce((n, p) => n + W.playerRegions(s.war, p.id), 0) };
}

/** Kampfkraft relativ zum Kepler-7-Endboss und die Kriegsstufe, die das Team mit ~60 % schlägt. */
function powerSnapshot(s) {
  if (!W.anchorPower || !WD.WAR?.garrison) return {};
  const ratio = W.teamPower(s) / W.anchorPower();
  const g = WD.WAR.garrison;
  // winChance 60 % bei r = 1.07 (winSteep 6)
  const tier = 1 + Math.log(ratio / (g.base * 1.07)) / Math.log(g.step);
  return { anchorRatio: +ratio.toFixed(2), tierReach: +Math.max(0, tier).toFixed(2) };
}
