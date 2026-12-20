// Bot-Spieler mit unterschiedlichen Strategien. Jeder Bot bekommt in step() den Zustand
// und gibt einen neuen zurück. Aktionen laufen über ctx.act(), damit der Runner zählt,
// prüft und bei Fehlern die letzte Aktion kennt.
import * as OR from '../../src/game/occupationRaid.js';
import * as G from '../../src/game/engine.js';
import { RARITIES, VEHICLES, WORLD } from '../../src/game/data.js';
import * as B from '../../src/game/balance.js';
import { syncDaily, dailyList, claimDaily } from '../../src/game/daily.js';
import { expStatus, claimExpedition, sendExpedition, canSendExpedition } from '../../src/game/expedition.js';
import { RESEARCH, startResearch, syncResearch, dataFree, nodeInfo } from '../../src/game/meta.js';
import * as F from '../../src/game/fleet.js';
import * as K from '../../src/game/flagship.js';
import * as LD from '../../src/game/landing.js';
import * as BK from '../../src/game/barracks.js';
import * as FL from '../../src/game/flotilla.js';
import * as SGM from '../../src/game/siege.js';
import { SHIP_CLASSES } from '../../src/game/shipData.js';
import { MISSIONS, missionTable, sendMission, suggestCrew, missionBlock, toggleGuard, guardIds, baseTier, baseLevel, atBase } from '../../src/game/base.js';

/** Sturmbefehl (ab 0.9.5) zünden, sobald bereit. */
function rally(s, ctx) {
  s = claimDailies(s, ctx);
  s = research(s, ctx);
  s = runExpeditions(s, ctx);
  // Zeitdehnung (ab 0.9.22): aktive Bots schalten die höchste Stufe ein
  const W = ctx.W;
  if (W?.warpMax && W.warpMax(s) > 1 && W.warpFactor(s) < W.warpMax(s)) s = ctx.act('setWarp', W.setWarp, s, W.warpMax(s));
  if (G.claimDrop && G.dropAvailable(s)) s = ctx.act('claimDrop', G.claimDrop, s);
  if (G.startRally && G.rallyStatus(s).phase === 'ready') return ctx.act('startRally', G.startRally, s);
  return s;
}

/** Expeditionen (ab 0.9.22): Rückkehrer einsammeln, freie Bank-Figuren für 4 Std. losschicken. */
function runExpeditions(s, ctx) {
  for (let e = expStatus(s, ctx.now()).find((x) => x.ready); e; e = expStatus(s, ctx.now()).find((x) => x.ready)) s = ctx.act('claimExpedition', claimExpedition, s, e.index, ctx.now());
  // Fahrzeug-Missionen (ab 0.9.46) nur mit Wagen, die nicht im Trupp fahren
  // Flottenmodus (ab 0.9.177): Kompanien fliegen mit Begleitschiffen, kein Wagen und keine Soldaten nötig
  const fleet = !!s.flagship;
  for (const [type, m] of Object.entries(missionTable(s))) {
    if (fleet ? !m.ship && type !== 'calibrate' && type !== 'recon' : !m.vehicle || G.garage(s).active === m.vehicle) continue;
    const crew = suggestCrew(s, type);
    if (!missionBlock(s, type, crew)) s = ctx.act('sendMission', sendMission, s, type, crew, m.hours.at(-1), ctx.now());
  }
  if (fleet) return s;
  for (const c of s.roster) if (canSendExpedition(s, c.id)) s = ctx.act('sendExpedition', sendExpedition, s, c.id, 4, ctx.now());
  return s;
}

/** Forschung (ab 0.9.62): fertige Projekte abschließen, das billigste freie Projekt starten. */
function research(s, ctx) {
  s = syncResearch(s, ctx.now());
  if (s.research?.active || dataFree(s) <= 0) return s;
  const pick = RESEARCH.map((n) => nodeInfo(s, n, ctx.now())).filter((i) => i.canStart).sort((a, b) => a.cost - b.cost)[0];
  return pick ? ctx.act('startResearch', startResearch, s, pick.id, ctx.now()) : s;
}

/** Tagesaufträge einlösen, sobald fertig (ab 0.9.19). */
function claimDailies(s, ctx) {
  s = syncDaily(s, ctx.now());
  for (const q of dailyList(s)) if (q.ready) s = ctx.act('claimDaily', claimDaily, s, q.index);
  return s;
}

/**
 * Saison/Purge (ab 0.9.44): ein aktiver Spieler wehrt in Vorboten und Finale Wellen ab, funkt, spendet,
 * setzt die Bastion und bestimmt vor dem Finale den Bunker. Eigene Aktionsnamen, damit der Bericht sie zählt.
 */
/** waves = höchstens so viele Wellen pro Tag. */
export function seasonStep(s, ctx, mem, { donate = true, waves = 12 } = {}) {
  const SE = ctx.SE;
  if (!SE || !s.season) return s;
  const now = ctx.now();
  const open = SE.defenseOpen(s, now);
  // Bunker (ab Beginn nutzbar): die höchsten Figuren
  const want = [...SE.unitsOf(s)].sort((a, b) => b.level - a.level).slice(0, SE.bunkerSlots(s)).map((c) => c.id);
  for (const id of want) if (!SE.bunkerPick(s).includes(id) && SE.bunkerPick(s).length < SE.bunkerSlots(s)) s = ctx.act('toggleBunker', SE.toggleBunker, s, id);
  if (!open) return s;
  // Bastion: Figuren von der Bank
  // Bastion: zuerst Figuren von der Bank, sonst auch Trupp/Garnison (die Bastion schließt nichts aus, wie im Spiel-Sheet;
  // vorher blieb sie bei Idle-Spielern mit voll besetzten Garnisonen leer, Mehr-Saisons-Sim Saison 1: 56 statt ~500 Punkte)
  const free = (c) => !c.inFight && !G.isAway(s, c.id);
  const bench = SE.unitsOf(s).filter((c) => !SE.bastionPick(s).includes(c.id)).sort((a, b) => Number(free(b)) - Number(free(a)) || b.level - a.level);
  while (SE.bastionPick(s).length < SE.cfg(s).defense.bastionSlots && bench.length) s = ctx.act('toggleBastion', SE.toggleBastion, s, bench.shift().id);
  s = ctx.act('scout', SE.scout, s, now);
  if (donate && s.credits > 0) s = ctx.act('donate', SE.donate, s, Math.floor(s.credits * 0.05), now);
  for (let i = 0; i < 12; i++) {
    if (i >= waves || SE.dailyOf(s, now).waves >= waves) break;
    const st = SE.waveStatus(s, now);
    if (!st.ok) break;
    s = ctx.act('fightWave', (x) => SE.fightWave(x, ctx.rng, now).state, s);
  }
  return s;
}

/** Basis (ab 0.9.46): Wachen besetzen, wie ein Spieler es täte. */
export function baseStep(s, ctx) {
  if (baseLevel(s) < 1) return s;
  const slots = baseTier(s).defenders;
  const want = s.roster.filter((c) => atBase(s, c.id) || guardIds(s).includes(c.id)).sort((a, b) => b.level - a.level).slice(0, slots).map((c) => c.id);
  const have = guardIds(s);
  if (want.length === have.length && want.every((id) => have.includes(id))) return s;
  for (const id of have) if (!want.includes(id)) s = ctx.act('toggleGuard', toggleGuard, s, id);
  for (const id of want) if (!guardIds(s).includes(id)) s = ctx.act('toggleGuard', toggleGuard, s, id);
  return s;
}

// ---------- Hilfen ----------

/** Probekampf auf einer Kopie: gewinnt das Team (gegen Boss oder normalen Gegner)? */
export function scout(state, { boss = true, maxSec = 150, dt = 0.5 } = {}) {
  let s = boss ? G.challengeBoss(state) : G.resetBattle(state, false);
  if (boss && s === state) return { win: false, time: Infinity, left: 1 };
  s = { ...s, market: s.market && { ...s.market, refreshIn: 1e9 }, war: undefined, autoAdvance: false };
  if (state.war) s.war = { ...state.war, joined: false };
  const startHp = s.battle.enemy.maxHp;
  for (let t = 0; t < maxSec; t += dt) {
    const r = G.tick(s, dt, () => 0.5);
    if (boss ? r.events.bossKilled : r.events.kills > 0) return { win: true, time: t, left: 0 };
    if (r.events.defeated) return { win: false, time: t, left: s.battle.enemy.hp / startHp };
    s = r.state;
  }
  return { win: false, time: maxSec, left: s.battle.enemy.hp / startHp };
}

/** Bewertung eines Teams gegen den aktuellen Gegner (höher = besser). */
function teamScore(state, team, boss) {
  const s = G.resetBattle({ ...state, team }, false);
  const r = scout(s, { boss, maxSec: boss ? 90 : 30 });
  return r.win ? 2 - r.time / 1000 : 1 - r.left;
}

/** Gieriges Aufstellen: pro Platz den Kandidaten nehmen, der die Bewertung am meisten hebt. */
export function bestTeam(state, { boss } = {}) {
  const pool = state.roster.filter((c) => !isGarrisoned(state, c.id));
  const useBoss = boss ?? (G.currentZone(state).boss != null);
  let team = [];
  for (;;) {
    let best = null, bestScore = -Infinity;
    for (const c of pool) {
      if (team.includes(c.id)) continue;
      const trial = { ...state, team };
      if (team.length && !G.canJoinTeam(trial, c)) continue;
      const sc = teamScore(state, [...team, c.id], useBoss && G.canChallengeBoss({ ...state, team: [...team, c.id] }));
      if (sc > bestScore) { bestScore = sc; best = c; }
    }
    if (!best) break;
    team = [...team, best.id];
  }
  return team.length ? team : state.team;
}

function isGarrisoned(state, id) {
  return Object.values(state.war?.garrisons ?? {}).some((l) => l.includes(id));
}

/** Team setzen über die echten Aktionen (toggleTeam), damit deren Regeln greifen. */
export function applyTeam(state, ctx, team) {
  let s = state;
  for (const id of s.team) if (!team.includes(id) && s.team.length > 1) s = ctx.act('toggleTeam', G.toggleTeam, s, id);
  for (const id of team) if (!s.team.includes(id)) s = ctx.act('toggleTeam', G.toggleTeam, s, id);
  for (const id of s.team) if (!team.includes(id) && s.team.length > 1) s = ctx.act('toggleTeam', G.toggleTeam, s, id);
  return s;
}

/** Günstigstes Upgrade im Team kaufen, solange das Budget reicht. */
/** Kaserne (0.9.174): bauen/ausbauen und Kompanien ausbilden, wenn es höchstens ein Zehntel der Credits kostet. */
function barracksStep(state, ctx) {
  let s = state;
  if (!BK.kaserneLock(s) && BK.kaserneCost(s) <= s.credits * 0.1) s = ctx.act('upgradeKaserne', BK.upgradeKaserne, s);
  for (const t of BK.COMPANY_IDS) {
    if (BK.canTrain(s, t) && BK.trainCost(s) <= s.credits * 0.1 && !BK.companies(s).some((c) => c.type === t)) s = ctx.act('trainCompany', BK.trainCompany, s, t);
  }
  for (const c of BK.readyCompanies(s)) if (BK.canLevel(s, c.id) && BK.levelCost(s, c) <= s.credits * 0.05) s = ctx.act('levelCompany', BK.levelCompany, s, c.id);
  return s;
}

/**
 * Flottenkern (0.9.172): Kreuzer statt Trupp. Erst Pflichtkäufe (Hangardeck, Begleiter), dann Systeme gegen den
 * nächsten Boss, dann die günstigsten Stufen (Geschütze, Rumpf, Begleiter) bis zum Budget.
 */
function spendOnFlagship(state, ctx, budget) {
  let s = state;
  const start = s.credits;
  if (K.systemStage(s, 'hangar') === 0 && K.canRepair(s, 'hangar')) s = ctx.act('repairSystem', K.repairSystem, s, 'hangar');
  if (!K.escortLock(s) && K.canBuyEscort(s, B.wantedEscort(s))) s = ctx.act('buyEscort', K.buyEscort, s, B.wantedEscort(s));
  for (const id of ['hangar', ...B.wantedSystems(s)]) {
    if (!K.repairLock(s, id) && K.repairCost(s, id) <= s.credits * 0.6) s = ctx.act('repairSystem', K.repairSystem, s, id);
  }
  s = barracksStep(s, ctx);
  for (let guard = 0; guard < 500; guard++) {
    const best = K.cheapestUpgrade(s);
    if (!best || start - s.credits + best.cost > budget || s.credits < best.cost) break;
    s = ctx.act('upgradeFlagship', G.upgradeFlagship, s, best.kind, 1);
  }
  return s;
}

function spendOnUpgrades(state, ctx, budget, ids = state.team) {
  if (state.flagship && ids === state.team) return spendOnFlagship(state, ctx, budget);
  let s = state;
  let spent = 0;
  for (let guard = 0; guard < 500; guard++) {
    const members = s.roster.filter((c) => ids.includes(c.id));
    if (!members.length) break;
    const c = members.reduce((a, b) => (G.upgradeCost(a) <= G.upgradeCost(b) ? a : b));
    const cost = G.upgradeCost(c);
    if (spent + cost > budget || s.credits < cost) break;
    s = ctx.act('upgrade', G.upgrade, s, c.id, 1);
    spent += cost;
  }
  return s;
}

/** Weiter-Knopf: Bodenfahrzeug bzw. ab Kepler-7-Ende das Raumschiff (ab 0.9.75) bauen, dann weiter. */
function advance(s, ctx) {
  let step = G.nextRegionStep(s);
  if (step?.kind === 'ship' && F.canBuildShip(s)) { s = ctx.act('buildShip', F.buildShip, s); step = G.nextRegionStep(s); }
  // Flottenkern: Hangardeck reparieren und passenden Begleiter holen (Konter zum nächsten Boss)
  if (step?.kind === 'escort') {
    if (K.systemStage(s, 'hangar') === 0 && K.canRepair(s, 'hangar')) s = ctx.act('repairSystem', K.repairSystem, s, 'hangar');
    if (K.canBuyEscort(s, B.wantedEscort(s))) s = ctx.act('buyEscort', K.buyEscort, s, B.wantedEscort(s));
    step = G.nextRegionStep(s);
  }
  if (step && (step.kind === 'buy' || step.kind === 'travel')) s = ctx.act('advanceRegion', G.advanceRegion, s);
  return s;
}

/** Nächstes Sparziel der Flotte (Preis) oder 0. */
function fleetGoal(s) {
  if (!s.war?.joined) return 0;
  if (F.stationReady(s) && !F.hasStation(s)) return F.stationCost(s);
  // Kreuzer bringen eigene Quartiere mit (Kaderplätze für die Crew)
  if (F.hasStation(s) && F.getFleet(s).cruisers.length < F.cruiserSlots(s)) return F.cruiserCost(s);
  if (F.hasStation(s) && F.getFleet(s).cruisers.length >= F.cruiserSlots(s) && Number.isFinite(F.upgradeCost(s))) return F.upgradeCost(s);
  return 0;
}

/** Begleitschiffe (Raumschlachten): Konter zur häufigsten feindlichen Klasse bauen, schwächstes Schiff aufrüsten. */
function escortStep(s, ctx, cid) {
  const c = FL.findCruiser(s, cid);
  if (!c) return s;
  if (FL.repairAllCost(s, cid) > 0 && FL.repairAllCost(s, cid) < s.credits * 0.2) s = ctx.act('repairFleet', FL.repairAll, s, cid);
  const seen = {};
  for (const m of FL.mapFleets(s)) if (m.kind !== 'own') for (const [cls, n] of Object.entries(m.mix)) seen[cls] = (seen[cls] ?? 0) + n;
  const foe = Object.entries(seen).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'fighter';
  const counter = Object.keys(SHIP_CLASSES).find((x) => SHIP_CLASSES[x].beats.includes(foe)) ?? 'bomber';
  const want = FL.escortsOf(FL.findCruiser(s, cid)).some((e) => e.cls === 'bomber') ? counter : 'bomber';
  if (FL.canBuildEscort(s, cid, want) && FL.escortBuildCost(s) < s.credits * 0.3) s = ctx.act('buildEscort', FL.buildEscort, s, cid, want);
  if (FL.canUpgradeCruiser(s, cid) && FL.cruiserUpgradeCost(s, FL.cruiserLevel(FL.findCruiser(s, cid))) < s.credits * 0.25) s = ctx.act('upgradeCruiser', FL.upgradeCruiser, s, cid);
  for (let n = 0; n < 4; n++) {
    const es = FL.escortsOf(FL.findCruiser(s, cid));
    if (!es.length) break;
    const i = es.reduce((bi, e, k) => (e.level < es[bi].level ? k : bi), 0);
    if (!FL.canUpgradeEscort(s, cid, i) || FL.escortUpgradeCost(s, es[i].level) > s.credits * 0.15) break;
    s = ctx.act('upgradeEscort', FL.upgradeEscort, s, cid, i);
  }
  return s;
}

/** Landungsträger (0.9.176): Kompanien laden, bestes sicheres Ziel (Siegchance >= 60 %) einnehmen. */
function landerStep(s, ctx, cid) {
  const W = ctx.W;
  for (const c of BK.unloaded(s)) if (LD.canLoad(s, cid, c.id)) s = ctx.act('loadCompany', LD.load, s, cid, c.id);
  const crew = LD.aboard(s, cid);
  if (!crew.length) return s;
  let best = null;
  for (const p of ctx.SECTOR.planets) {
    for (const idx of [W.HQ, ...p.regions.map((_, i) => i)]) {
      if (!F.canCruiserAttack(s, cid, p.id, idx)) continue;
      if (FL.assaultChance(s, cid, p.id) < 0.6) continue;
      const ch = LD.landingChance(s, crew, p.id, idx);
      if (ch >= 0.6 && (!best || ch > best.ch)) best = { pid: p.id, idx, ch };
    }
  }
  if (best) s = ctx.act('startCruiserOp', F.startCruiserOp, s, cid, best.pid, best.idx);
  return s;
}

/** Flotte (ab 0.9.75): Station, Kreuzer, Crew, Kreuzer-Angriffe. */
function fleetStep(s, ctx) {
  const W = ctx.W;
  if (F.canBuildStation(s)) s = ctx.act('buildStation', F.buildStation, s);
  // Typen reihum: Schlacht, Belagerung, Wache, Träger (testet alle Kreuzertypen im Lauf)
  // Der erste Kreuzer ist der Landungsträger (nur er nimmt Planeten ein)
  if (F.canBuildCruiser(s)) s = ctx.act('buildCruiser', F.buildCruiser, s, ['lander', 'battle', 'siege', 'guard', 'carrier'][F.getFleet(s).cruisers.length % 5]);
  if (F.stationActive(s) && F.stationFocusId(s) === 'standard' && F.canRefocus(s, 'fort') && F.refocusCost(s) < s.credits * 0.2) s = ctx.act('refocusStation', F.refocusStation, s, 'fort');
  if (F.canUpgradeStation(s) && F.getFleet(s).cruisers.length >= F.cruiserSlots(s) ) s = ctx.act('upgradeStation', F.upgradeStation, s);
  let idle = false;
  for (let k of F.getFleet(s).cruisers) {
    if (k.op) continue;
    const posted = !!FL.cruiserPost(s, k);
    if (LD.isLander(k)) { s = landerStep(s, ctx, k.id); continue; }
    // Flottenmodus: Kreuzer fliegen mit eigener Besatzung, keine Soldaten-Crew; Planeten nimmt nur der Landungsträger
    const fleetMode = W.fleetWar(s);
    if (!fleetMode) {
      for (const c of F.crewCandidates(s)) {
        if (F.getFleet(s).cruisers.find((x) => x.id === k.id).crew.length >= F.FLEET.crew) break;
        s = ctx.act('toggleCrew', F.toggleCrew, s, k.id, c.id);
      }
      if (F.trainCost(s, k.id) > 0 && F.trainCost(s, k.id) < s.credits * 0.5) s = ctx.act('trainCrew', F.trainCrew, s, k.id);
    }
    s = escortStep(s, ctx, k.id);
    const kk = F.getFleet(s).cruisers.find((x) => x.id === k.id);
    if (!fleetMode && !kk.crew.length) continue;
    let best = null;
    const probe = posted ? FL.recallCruiser(s, k.id) : s; // Ziele so prüfen, als stünde der Kreuzer im Dock
    for (const p of fleetMode ? [] : ctx.SECTOR.planets) {
      for (const idx of [W.HQ, ...p.regions.map((_, i) => i)]) {
        if (!F.canCruiserAttack(probe, k.id, p.id, idx)) continue;
        if (FL.assaultChance(probe, k.id, p.id) < 0.6) continue; // erst den Orbit schlagen können
        const ch = W.attackChance(probe, p.id, idx, kk.crew);
        if (ch >= 0.6 && (!best || ch > best.ch)) best = { pid: p.id, idx, ch };
      }
    }
    if (best && posted) s = ctx.act('recallCruiser', FL.recallCruiser, s, k.id);
    if (best) s = ctx.act('startCruiserOp', F.startCruiserOp, s, k.id, best.pid, best.idx);
    else {
      idle = true;
      const home = posted ? null : ctx.SECTOR.planets.find((p) => FL.canPost(s, k.id, p.id));
      if (home) s = ctx.act('postCruiser', FL.postCruiser, s, k.id, home.id); // Verteidigungsflotte statt im Dock zu stehen
    }
  }
  // Flaggschiff: eigene Begleitflotte ausbauen (nur wenn kein Bodeneinsatz läuft), dann koordinierte Stationsangriffe
  if (FL.hasFlagship?.(s) && F.hasStation(s)) {
    if (!s.war.op && !s.fleet?.flag?.op) s = escortStep(s, ctx, FL.FLAG_ID);
    const SG = SGM;
    if (SG && !s.war.op) {
      const ready = SG.readyCruisers(s).map((c) => c.id);
      if (ready.length >= 2) {
        let best = null;
        for (const r of SG.RIVALS) {
          for (const n of [ready.length, Math.max(2, ready.length - 1)]) {
            const ids = ready.slice(0, n);
            const pv = SG.siegePreview(s, r.id, ids);
            if (pv.reason) continue;
            if (pv.chance >= 0.7 && (!best || r.mult > best.mult)) best = { rid: r.id, ids, mult: r.mult };
          }
        }
        if (best) s = ctx.act('startSiege', SG.startSiege, s, best.rid, best.ids);
      }
    }
  }
  // Keine Ziele in Reichweite: Station Richtung Front verlegen (teuer), wenn reichlich Geld da ist
  if (idle && !F.getFleet(s).cruisers.some((k) => k.op)) {
    const to = F.moveTargets(s).filter((x) => F.canMoveStation(s, x)).at(-1);
    if (to && s.credits > F.moveCost(s) * 1.5) s = ctx.act('moveStation', F.moveStation, s, to);
  }
  return s;
}

const rarityRank = (r) => Object.keys(RARITIES).indexOf(r);

function warStep(s, ctx, { attack = true, garrison = true, skills = true } = {}) {
  const W = ctx.W;
  if (!W) return s;
  if (!W.warUnlocked(s)) return s;
  if (!G.hasShip(s) && F.canBuildShip(s)) s = ctx.act('buildShip', F.buildShip, s);
  if (!s.war?.joined) s = ctx.act('joinWar', W.joinWar, s);
  if (!s.war?.joined) return s;
  s = fleetStep(s, ctx);
  if (attack && !s.war.op) {
    let best = null;
    // Flottenmodus: keine Bodenangriffe des Trupps, Planeten nimmt der Landungsträger (landerStep); Tore kämpft die Flotte
    for (const p of W.noGroundTeam?.(s) ? [] : ctx.SECTOR.planets) {
      // ab 0.9.8: HQ (Index W.HQ) nach Gebietsmehrheit; HQ zuerst, es macht den Planeten deins
      const idxs = W.HQ !== undefined ? [W.HQ, ...p.regions.map((_, i) => i)] : p.regions.map((_, i) => i);
      idxs.forEach((idx) => {
        if (!W.canAttack(s, p.id, idx)) return;
        const ch = W.attackChance ? W.attackChance(s, p.id, idx) : W.winChance(W.teamPower(s), W.defensePower(s, p.id, idx));
        const score = ch + (idx === W.HQ ? 0.2 : 0);
        if (ch >= 0.6 && (!best || score > best.score)) best = { pid: p.id, idx, ch, score };
      });
    }
    if (best) s = ctx.act('startOperation', W.startOperation, s, best.pid, best.idx);
    // Sprungpunkte (ab 0.9.0): Blockade freikämpfen, wenn sicher, sonst Tor bauen, wenn reichlich Geld da ist
    else if (ctx.JUMPS && W.canBreach) {
      for (const jid of Object.keys(ctx.JUMPS)) {
        if (W.canSeize && W.canSeize(s, jid) && (W.jumpChance ? W.jumpChance(s, jid, true) : W.winChance(W.teamPower(s), W.seizePower(s, jid))) >= 0.6) { s = ctx.act('startSeize', W.startSeize, s, jid); break; }
        if (W.canBreach(s, jid) && (W.jumpChance ? W.jumpChance(s, jid) : W.winChance(W.teamPower(s), W.blockadePower(jid))) >= 0.6) { s = ctx.act('startBreach', W.startBreach, s, jid); break; }
        if (W.canBuildGate(s, jid) && W.gateCost(jid) < s.credits * 0.3) { s = ctx.act('buildGate', W.buildGate, s, jid); break; }
      }
    }
  }
  // Anflug auf einen schwach besetzten Planeten: Alarm geben (occupationRaid.js)
  if (OR.canAlarm(s)) s = ctx.act('occAlarm', OR.occAlarm, s);
  if (garrison && !W.fleetWar(s)) {
    const bench = s.roster.filter((c) => !s.team.includes(c.id) && !isGarrisoned(s, c.id) && !G.isAway(s, c.id)).sort((a, b) => b.level - a.level);
    const camp = ['p1', 'p2'].filter((pid) => G.planetCleared(s, pid)); // Kampagnenplaneten besetzen (ab 0.9.130)
    for (const pid of [...camp, ...W.heldPlanets(s)]) {
      while (W.garrisonOf(s, pid).length < ctx.WAR.garrisonSize && bench.length) {
        s = ctx.act('toggleGarrison', W.toggleGarrison, s, pid, bench.shift().id);
      }
    }
  }
  // Prestige: bei Überdehnung den schwächsten eroberten Planeten aufgeben (Skillpunkte)
  if (W.overextension && W.overextension(s) > 0) {
    // nur wenn es Punkte gibt (sonst sinnlos, ab 0.9.9 Mindest-Haltezeit)
    const claimed = ctx.SECTOR.planets.filter((p) => s.war.sector[p.id]?.claimed && W.abandonPoints(s, p.id) > 0).sort((a, b) => a.tier - b.tier);
    if (claimed.length) s = ctx.act('abandonPlanet', W.abandonPlanet, s, claimed[0].id, ctx.rng);
  }
  if (skills) {
    const ids = Object.keys(ctx.COMMAND_TREE);
    for (let guard = 0; guard < 20; guard++) {
      const id = ids.filter((k) => W.skillCost(s, k) <= s.command.points).sort((a, b) => W.skillCost(s, a) - W.skillCost(s, b))[0];
      if (!id) break;
      s = ctx.act('buySkill', W.buySkill, s, id);
    }
  }
  return s;
}

// ---------- Strategien ----------

/** Aktiv und optimiert: schaut alle 15 s rein, plant mit Probekämpfen, nutzt Synergien und Fahrzeuge. */
function makeOptimizer({ id, label, tactics, schedule, auto, season, warmup, seasonWaves }) {
  return {
  id,
  label,
  ...(season && { season }),
  ...(warmup && { warmup }),
  ...(schedule && { schedule }),
  interval: 15,
  init: () => ({ lastTeam: -1e9, bossFails: 0, lastBossTry: -1e9 }),
  step(state, ctx, mem) {
    let s = state;
    s = advance(s, ctx);

    // Fahrzeuge: Bodenfahrzeug mit Bonus, später Luft; aktives Fahrzeug aufrüsten
    if (G.hangarUnlocked(s)) {
      for (const id of ['transport', 'scout', 'bunker', 'walker', 'striker', 'bike', 'miner', 'prism', 'titan', 'artillery', 'stomper', 'medevac', 'gunship', 'dropship', 'carrier']) {
        if (!G.garage(s).owned[id] && G.vehicleUnlocked(s, id) && s.credits > G.vehicleCost(id) * 2) s = ctx.act('buyVehicle', G.buyVehicle, s, id);
      }
      const av = G.activeVehicle(s);
      // Aktives Fahrzeug: das mit der höchsten Team-Stärke (Leben × Schaden); alle 5 Min. neu bewertet
      if (ctx.t - (mem.lastVeh ?? -1e9) > 300) {
        mem.lastVeh = ctx.t;
        // Bonuswert der Sondereffekte grob in Prozent Kampfkraft (sonst gewinnen immer nur reine Wertfahrzeuge)
        const score = (x) => {
          const ts = G.teamStats(x);
          const fx = 1 + (ts.pierce ?? 0) * 0.2 + (ts.spawnCut ?? 0) * 0.5 + (ts.ambush ?? 0) * 0.05 + (ts.mines ?? 0) * 1.5 + (ts.focus ?? 0) * 3 + (ts.shell ?? 0) * 0.08 + (ts.stomp ?? 0) * 0.08 + (ts.hunt ?? 0) * 0.1 + (ts.cover ?? 0) * 0.4;
          return ts.atk * ts.hp * fx;
        };
        let best = null;
        for (const vid of Object.keys(G.garage(s).owned)) {
          const x = G.setVehicle(s, vid);
          if (x === s && G.garage(s).active !== vid) continue;
          const sc = score(x);
          if (!best || sc > best.sc * 1.02) best = { vid, sc };
        }
        if (best && best.vid !== G.garage(s).active) { s = ctx.act('setVehicle', G.setVehicle, s, best.vid); mem.lastTeam = -1e9; }
      }
      if (av && av.level < 10 && s.credits > G.vehicleUpgradeCost(av.id, av.level) * 3) s = ctx.act('upgradeVehicle', G.upgradeVehicle, s, av.id);
      // Fahrzeug-Armee: freie Plätze mit den stärksten Bodenfahrzeugen füllen
      for (let i = 0; i < G.ARMY_MAX && G.armyList(s).length < G.armySlots(s); i++) {
        const pick = Object.keys(G.garage(s).owned).filter((vid) => VEHICLES[vid].kind === 'ground' && G.addToArmy(s, vid) !== s).sort((a, b) => G.garage(s).owned[b] - G.garage(s).owned[a])[0];
        if (!pick) break;
        s = ctx.act('addToArmy', G.addToArmy, s, pick);
      }
    }

    // Rekrutieren: beste Seltenheit, passend zur Team-Herkunft, wenn bezahlbar mit Reserve
    if (G.hiresLeft(s) > 0 && s.roster.length < G.rosterCapacity(s)) {
      const teamOrigins = s.roster.filter((c) => s.team.includes(c.id)).map((c) => c.origin);
      const scored = s.market.offers
        .map((o, i) => o && { i, o, price: G.offerPrice(s, o), score: rarityRank(o.rarity) * 2 + teamOrigins.filter((x) => x === o.origin).length + (o.classId === 'medic' || o.classId === 'guardian' ? 1 : 0) })
        .filter((x) => x && x.price <= s.credits * 0.7)
        .sort((a, b) => b.score - a.score);
      if (scored.length) { s = ctx.act('buyOffer', G.buyOffer, s, scored[0].i); mem.lastTeam = -1e9; }
      else if (G.rerollsLeft(s) > 0 && G.rerollCost(s) < s.credits * 0.05) s = ctx.act('rerollMarket', G.rerollMarket, s, ctx.rng);
    } else if (s.roster.length >= G.rosterCapacity(s)) {
      // Kader voll: schwächsten Ersatzmann entlassen, um Platz für Besseres zu schaffen
      const bench = s.roster.filter((c) => !s.team.includes(c.id) && !isGarrisoned(s, c.id) && !G.isAway(s, c.id));
      const good = s.market.offers.some((o) => o && rarityRank(o.rarity) >= 2);
      // Prestige: Veteranen lieber in den Ruhestand (Skillpunkte + Ausbilder) als entlassen
      const vet = ctx.W?.canRetire && bench.filter((c) => ctx.W.canRetire(s, c.id)).sort((a, b) => ctx.W.retirePoints(b) - ctx.W.retirePoints(a))[0];
      if (vet && good) {
        s = ctx.act('retireVeteran', ctx.W.retireVeteran, s, vet.id);
      } else if (bench.length && good) {
        const worst = bench.reduce((a, b) => (rarityRank(a.rarity) * 100 + a.level <= rarityRank(b.rarity) * 100 + b.level ? a : b));
        s = ctx.act('dismiss', G.dismiss, s, worst.id);
        ctx.checkRecruitAfterDismiss(s);
      }
    }

    // Team neu aufstellen (alle 5 Minuten oder nach Kauf)
    if (ctx.t - mem.lastTeam > 300) {
      s = applyTeam(s, ctx, bestTeam(s));
      mem.lastTeam = ctx.t;
    }

    // Upgrades: 80 % des Guthabens ins Team
    // Auto-Upgrade (Kommando-Skill, ab 0.9.25): wer es hat, schaltet es ein und kauft nicht mehr von Hand
    if (auto && G.autoUpgradeUnlocked?.(s) && !s.autoUpgrade) s = ctx.act('setAutoUpgrade', G.setAutoUpgrade, s, true);
    // Flotte (ab 0.9.75): auf Station/Kreuzer sparen, dann weniger ins Team
    const goal = fleetGoal(s);
    if (!(auto && s.autoUpgrade)) s = spendOnUpgrades(s, ctx, goal ? Math.max(Math.max(0, s.credits - goal) * 0.8, s.credits * 0.3) : s.credits * 0.8); // Sparziel bindet höchstens 70 % (sonst stand der Bot stundenlang mit Milliarden still)

    s = rally(s, ctx);

    // Boss nur angreifen, wenn der Probekampf gewinnt (oder alle 5 Min., Zermürbung macht ihn schwächer)
    if (G.canChallengeBoss(s) && !G.zoneProgress(s).cleared) {
      // Taktiker: vorher fehlende Konter aus Kader oder Markt einsetzen (wie die Balancing-Simulation)
      if (tactics && s.flagship) {
        const t = B.fleetAdaptForBoss(s);
        if (t !== s) { ctx.act('refitEscort', () => t, s); s = t; }
      } else if (tactics && B.adaptForBoss) {
        const before = s;
        let t = B.adaptForBoss(s);
        if (!B.bossLooksWinnable(t) && G.rerollsLeft(t) > 0 && G.rerollCost(t) < t.credits * 0.5) t = B.adaptForBoss(G.rerollMarket(t, ctx.rng));
        if (t !== before) { ctx.act('adaptForBoss', () => t, before); s = t; mem.lastTeam = ctx.t; }
      }
      const r = scout(s, { maxSec: 900 });
      if ((r.win && s.battle.teamHp >= G.teamStats(s).hp * 0.9) || ctx.t - mem.lastBossTry > 300) {
        s = ctx.act('challengeBoss', G.challengeBoss, s);
        mem.lastBossTry = ctx.t;
      }
    }

    // Zu schwer? Eine Zone zurück zum Farmen, wenn 5 Minuten lang nichts reinkommt (wie ein Mensch es täte)
    if (ctx.recentDefeats(300) >= 3 && ctx.incomeLast(300) <= 0 && s.location.zoneIndex > 1 && !s.battle.enemy.boss) {
      const { planet, region, zoneIndex } = s.location;
      s = ctx.act('setAutoAdvance', G.setAutoAdvance, s, false);
      s = ctx.act('travel', G.travel, s, planet, region, zoneIndex - 1);
      mem.farmUntil = ctx.t + 1800;
    }
    if (mem.farmUntil && ctx.t > mem.farmUntil) {
      mem.farmUntil = 0;
      s = ctx.act('setAutoAdvance', G.setAutoAdvance, s, true);
      const f = ctx.frontierZone(s);
      if (f) s = ctx.act('travel', G.travel, s, ...f);
    }

    s = warStep(s, ctx);
    s = baseStep(s, ctx);
    if (season) s = seasonStep(s, ctx, mem, { waves: seasonWaves ?? 12 });
    return s;
  },
  };
}

export const optimizer = makeOptimizer({ id: 'optimizer', label: 'Aktiv & optimiert' });
/** Wie optimizer, wirbt aber vor dem Boss gezielt fehlende Konter an (Boss-Aufklärung). */
export const tactician = makeOptimizer({ id: 'tactician', label: 'Taktiker (Konter vor dem Boss)', tactics: true });

/** Aktiver Spieler durch Vorboten, Finale, Purge und die ersten Tage der neuen Saison (14 h Warm-up, dann Saisonuhr auf Tag 22). */
export const seasonist = makeOptimizer({ id: 'seasonist', label: 'Saison: Abwehr und Purge (Optimierer)', season: { startDay: 22 }, warmup: { bot: 'optimizer', hours: 14 } });
/** Gelegenheitsspieler im Purge: kurze Sitzungen, Abwehr nebenbei. */
export const seasonCasual = makeOptimizer({ id: 'seasonCasual', label: 'Saison: Gelegenheitsspieler im Purge', season: { startDay: 22 }, warmup: { bot: 'optimizer', hours: 14 }, schedule: { online: 1800, offline: 9000 }, auto: true, seasonWaves: 4 });

/**
 * Gelegenheitsspieler (Mensch): spielt wie der Optimierer, aber nur 30 Minuten alle 3 Stunden
 * (etwa 8 Sitzungen am Tag, dazwischen offline). Prüft die Zielkurve für echte Spieler.
 */
export const casualAuto = makeOptimizer({ id: 'casualAuto', label: 'Gelegenheitsspieler mit Auto-Upgrade', auto: true, schedule: { online: 1800, offline: 9000 } });
export const casual = makeOptimizer({ id: 'casual', label: 'Gelegenheitsspieler (30 Min. alle 3 h)', schedule: { online: 1800, offline: 9000 } });

/** Idle-lastig: alle 2 h für 3 Minuten online, sonst Offline-Fortschritt. Kauft dann pauschal ein. */
export const idler = {
  id: 'idler',
  stallHours: 8,
  label: 'Idle (alle 2 h kurz rein)',
  interval: 30,
  schedule: { online: 180, offline: 2 * 3600 },
  init: () => ({ sessionDone: -1 }),
  step(state, ctx, mem) {
    let s = state;
    if (mem.sessionDone === ctx.session) {
      // Während der Session nur den Haupt-Knopf drücken (wie ein Mensch, der kurz zuschaut)
      s = rally(s, ctx);
      if (G.canChallengeBoss(s) && !G.zoneProgress(s).cleared) s = ctx.act('challengeBoss', G.challengeBoss, s);
      return s;
    }
    mem.sessionDone = ctx.session;
    s = advance(s, ctx);
    // Billigste Rekruten nehmen, bis Team-Plätze voll sind
    for (let i = 0; i < 3; i++) {
      if (s.team.length >= G.teamSlots(s).ground + G.teamSlots(s).air) break;
      const cheap = s.market.offers.map((o, idx) => o && { idx, p: G.offerPrice(s, o) }).filter(Boolean).sort((a, b) => a.p - b.p)[0];
      if (cheap && G.canBuy(s, cheap.idx)) s = ctx.act('buyOffer', G.buyOffer, s, cheap.idx);
    }
    if (G.autoUpgradeUnlocked?.(s) && !s.autoUpgrade) s = ctx.act('setAutoUpgrade', G.setAutoUpgrade, s, true);
    if (!s.autoUpgrade) s = spendOnUpgrades(s, ctx, s.credits);
    if (G.canChallengeBoss(s) && !G.zoneProgress(s).cleared) s = ctx.act('challengeBoss', G.challengeBoss, s);
    s = warStep(s, ctx, { garrison: true, skills: true });
    return s;
  },
};

/** Brute Force: nur Soldaten (höchster Grundschaden), ignoriert Konter/Synergien, alles in Level. */
export const brute = {
  id: 'brute',
  label: 'Brute Force (nur Soldaten, nur Level)',
  interval: 20,
  init: () => ({ lastBossTry: -1e9 }),
  step(state, ctx, mem) {
    let s = state;
    s = advance(s, ctx);
    if (s.team.length < G.teamSlots(s).ground && G.hiresLeft(s) > 0) {
      const idx = s.market.offers.findIndex((o) => o && o.classId === 'soldier');
      if (idx >= 0 && G.canBuy(s, idx)) s = ctx.act('buyOffer', G.buyOffer, s, idx);
      else if (idx < 0 && G.rerollsLeft(s) > 0 && G.rerollCost(s) <= s.credits * 0.1) s = ctx.act('rerollMarket', G.rerollMarket, s, ctx.rng);
    }
    s = spendOnUpgrades(s, ctx, s.credits);
    if (G.canChallengeBoss(s) && !G.zoneProgress(s).cleared && ctx.t - mem.lastBossTry > 300) {
      s = ctx.act('challengeBoss', G.challengeBoss, s);
      mem.lastBossTry = ctx.t;
    }
    return s;
  },
};

/** Chaos: zufällige Aktionen in zufälligen Abständen, auch unsinnige. Sucht Abstürze und kaputte Zustände. */
export const chaos = {
  id: 'chaos',
  label: 'Chaos (zufällige Aktionen)',
  interval: 7,
  noStallCheck: true, // zufällige Reisen/Teamwechsel sind kein Fortschrittsmaß
  init: () => ({}),
  step(state, ctx) {
    let s = state;
    const r = ctx.rng;
    const any = (arr) => arr[Math.floor(r() * arr.length)];
    const W = ctx.W;
    const n = 1 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const roll = r();
      const char = any(s.roster);
      if (roll < 0.14) s = ctx.act('buyOffer', G.buyOffer, s, Math.floor(r() * 5));
      else if (roll < 0.2) s = ctx.act('rerollMarket', G.rerollMarket, s, r);
      else if (roll < 0.3) {
        s = ctx.act('dismiss', G.dismiss, s, char.id);
        ctx.checkRecruitAfterDismiss(s);
      } else if (roll < 0.42) s = ctx.act('toggleTeam', G.toggleTeam, s, char.id);
      else if (roll < 0.55) s = ctx.act('upgrade', G.upgrade, s, char.id, any([1, 10, 'max']));
      else if (roll < 0.6) s = ctx.act('buyVehicle', G.buyVehicle, s, any(Object.keys(VEHICLES)));
      else if (roll < 0.63) s = ctx.act('upgradeVehicle', G.upgradeVehicle, s, any(Object.keys(VEHICLES)));
      else if (roll < 0.67) s = ctx.act('setVehicle', G.setVehicle, s, any([...Object.keys(VEHICLES), null]));
      else if (roll < 0.73) {
        const p = any(WORLD);
        const reg = any(p.regions);
        s = ctx.act('travel', G.travel, s, p.id, reg.id, 1 + Math.floor(r() * 20));
      } else if (roll < 0.76) s = ctx.act('setAutoAdvance', G.setAutoAdvance, s, r() < 0.7);
      else if (roll < 0.83) s = ctx.act('challengeBoss', G.challengeBoss, s);
      else if (roll < 0.86) s = ctx.act('advanceRegion', G.advanceRegion, s);
      else if (roll < 0.87 && G.startRally) s = ctx.act('startRally', G.startRally, s);
      else if (roll < 0.875) s = ctx.act('claimDrop', G.claimDrop, s);
      else if (roll < 0.88) s = ctx.act('setAutoUpgrade', G.setAutoUpgrade, s, r() < 0.5);
      else if (roll < 0.885 && W?.setWarp) s = ctx.act('setWarp', W.setWarp, s, any([1, 2, 4, 8, 0, -3]));
      else if (roll < 0.89) {
        s = syncDaily(s, ctx.now());
        const q = any([0, 1, 2, 5]);
        s = ctx.act('claimDaily', claimDaily, s, q);
      } else if (roll < 0.895) {
        const st = expStatus(s, ctx.now());
        s = ctx.act('claimExpedition', claimExpedition, s, Math.floor(r() * 3) - (st.length ? 0 : 0), ctx.now());
      } else if (roll < 0.897) s = ctx.act('sendExpedition', sendExpedition, s, char.id, any([1, 4, 8, 3, 100]), ctx.now());
      else if (roll < 0.9) s = ctx.act('sendMission', sendMission, s, any([...Object.keys(MISSIONS), 'nope']), [char.id, char.id, ...s.team].slice(0, Math.floor(r() * 4)), any([1, 3, 4, 6, 8, -1]), ctx.now());
      else if (roll < 0.905 && s.flagship) {
        // Flottenkern: zufällige, auch unsinnige Kreuzer-Aktionen
        const q = r();
        const esc = s.flagship.escorts ?? [];
        const kinds = ['guns', 'hull', ...esc.map((e) => e.id), 'nope'];
        if (q < 0.35) s = ctx.act('upgradeFlagship', G.upgradeFlagship, s, any(kinds), any([1, 10, 100, 0, -2]));
        else if (q < 0.6) s = ctx.act('repairSystem', K.repairSystem, s, any([...K.SYSTEM_IDS, 'warp']));
        else if (q < 0.8) s = ctx.act('buyEscort', K.buyEscort, s, any([...K.ESCORT_IDS, 'tank']));
        else s = ctx.act('refitEscort', K.refitEscort, s, any([...esc.map((e) => e.id), 'x']), any([...K.ESCORT_IDS, 'tank']));
      }
      else if (roll < 0.91) s = ctx.reload(s);
      else if (roll < 0.92) s = ctx.offline(s, Math.floor(r() * 4 * 3600));
      else if (roll < 0.95 && ctx.SE) {
        // Saison und Basis (ab 0.9.44/0.9.46): zufällige, auch unsinnige Aktionen
        const SE = ctx.SE, now = ctx.now(), q = r();
        if (q < 0.15) s = ctx.act('toggleBunker', SE.toggleBunker, s, char.id);
        else if (q < 0.3) s = ctx.act('toggleBastion', SE.toggleBastion, s, char.id);
        else if (q < 0.5) s = ctx.act('fightWave', (x) => SE.fightWave(x, r, now).state, s);
        else if (q < 0.6) s = ctx.act('donate', SE.donate, s, Math.floor(r() * s.credits * 1.2) - 5, now);
        else if (q < 0.7) s = ctx.act('scout', SE.scout, s, now);
        else if (q < 0.85) s = ctx.act('toggleGuard', toggleGuard, s, char.id);
        else if (q < 0.93) s = ctx.act('devNextPhase', (x) => SE.devNextPhase(x, now), s);
        else if (q < 0.96 && s.season?.skew !== undefined) s = ctx.act('devPurgeNow', (x) => SE.devPurgeNow(x, now), s);
        else s = ctx.act('settle', SE.settle, s, now + Math.floor(r() * 36e5));
      }
      else if (W) {
        const wr = r();
        const p = any(ctx.SECTOR.planets);
        if (wr < 0.2) s = ctx.act('joinWar', W.joinWar, s);
        else if (wr < 0.4) s = ctx.act('startOperation', W.startOperation, s, p.id, Math.floor(r() * 4) - 1);
        else if (wr < 0.45 && W.startSeize) s = ctx.act('startSeize', W.startSeize, s, any(Object.keys(ctx.JUMPS ?? { j1: 1 })));
        else if (wr < 0.5) s = ctx.act('cancelOperation', W.cancelOperation, s);
        else if (wr < 0.7) s = ctx.act('toggleGarrison', W.toggleGarrison, s, p.id, char.id);
        else if (wr < 0.8) s = ctx.act('abandonPlanet', W.abandonPlanet, s, p.id, r);
        else if (wr < 0.9) s = ctx.act('retireVeteran', W.retireVeteran, s, char.id);
        else if (wr < 0.95 || !ctx.JUMPS) s = ctx.act('buySkill', W.buySkill, s, any(Object.keys(ctx.COMMAND_TREE)));
        else {
          const jid = any(Object.keys(ctx.JUMPS));
          s = r() < 0.5 ? ctx.act('buildGate', W.buildGate, s, jid) : ctx.act('startBreach', W.startBreach, s, jid);
        }
      }
    }
    // Damit der Chaos-Bot nicht ewig in Zone 1 hängt: meistens trotzdem upgraden
    if (r() < 0.5) s = spendOnUpgrades(s, ctx, s.credits * 0.5);
    return s;
  },
};

/** Chaos im Endspiel: startet nach 14 Spielstunden Optimierer (Kepler-7 durch, Krieg, Kommando-Skills). */
export const chaosLate = { ...chaos, id: 'chaosLate', label: 'Chaos im Endspiel (nach 14 h Optimierer)', warmup: { bot: 'optimizer', hours: 14 } };

/** Idle-Spieler im Purge: kurze Sitzungen, nur Bastion besetzen und Funkdienst (keine Wellen, keine Spenden). */
export const seasonIdler = {
  ...idler,
  id: 'seasonIdler',
  label: 'Saison: Idle-Spieler (nur Bastion + Funk)',
  season: { startDay: 22 },
  warmup: { bot: 'optimizer', hours: 14 },
  step(state, ctx, mem) { return seasonStep(idler.step(state, ctx, mem), ctx, mem, { donate: false, waves: 0 }); },
};

/** Chaos während Vorboten und Finale: Saison-Aktionen, Phasensprünge und Purges durcheinander. */
export const chaosSeason = { ...chaos, id: 'chaosSeason', label: 'Chaos in der Saison (Purge-Aktionen)', warmup: { bot: 'optimizer', hours: 14 }, season: { startDay: 26 }, interval: 3 };

export const BOTS = { optimizer, tactician, casual, casualAuto, idler, brute, chaos, chaosLate, seasonist, seasonCasual, seasonIdler, chaosSeason };
