// Balancing-Bot: spielt Kepler-7 mit festen Regeln durch. Wird von scripts/balance-sim.mjs
// (Bericht) und engine.test.js (Leitplanken für die Zielkurve) benutzt. Keine UI-Abhängigkeiten.
import * as G from './engine.js';
import { WORLD, VEHICLES, ZONES_PER_REGION, RARITIES, ATTACKS } from './data.js';
import * as F from './flagship.js';

// Team-Ideen für den Vergleich "gibt es eine dominante Lösung?".
// classes: Klassen der Reihe nach (Unterklasse optional), origin: feste Fraktion oder null.
export const ARCHETYPES = {
  mixed: { name: 'Gemischter Trupp', origin: null, picks: [['guardian', 'colossus'], ['medic', 'fieldmedic'], ['sniper', 'marksman'], ['engineer', 'saboteur'], ['hunter', 'jetpack'], ['soldier', 'vanguard']] },
  brute: { name: 'Reine Feuerkraft (Soldaten)', origin: 'terran', picks: [['soldier', 'grenadier'], ['soldier', 'grenadier'], ['soldier', 'vanguard'], ['soldier', 'grenadier'], ['hunter', 'jetpack'], ['soldier', 'grenadier']] },
  terran: { name: 'Legion (Terraner)', origin: 'terran', picks: [['guardian', 'colossus'], ['medic', 'fieldmedic'], ['sniper', 'marksman'], ['engineer', 'saboteur'], ['hunter', 'jetpack'], ['soldier', 'vanguard']] },
  android: { name: 'Stahlverbund (Androiden)', origin: 'android', picks: [['guardian', 'colossus'], ['medic', 'fieldmedic'], ['sniper', 'marksman'], ['engineer', 'saboteur'], ['hunter', 'jetpack'], ['soldier', 'vanguard']] },
  xeno: { name: 'Schwarm (Xeno)', origin: 'xeno', picks: [['guardian', 'colossus'], ['medic', 'fieldmedic'], ['sniper', 'marksman'], ['engineer', 'saboteur'], ['hunter', 'jetpack'], ['soldier', 'vanguard']] },
  pirate: { name: 'Beuterecht (Piraten)', origin: 'pirate', picks: [['guardian', 'colossus'], ['medic', 'fieldmedic'], ['sniper', 'marksman'], ['engineer', 'saboteur'], ['hunter', 'trapper'], ['soldier', 'vanguard']] },
  order: { name: 'Klingentanz (Aschenorden)', origin: 'order', picks: [['guardian', 'colossus'], ['medic', 'fieldmedic'], ['sniper', 'marksman'], ['engineer', 'saboteur'], ['hunter', 'jetpack'], ['soldier', 'vanguard']] },
  helix: { name: 'Zielrechner (Helix)', origin: 'helix', picks: [['guardian', 'colossus'], ['medic', 'fieldmedic'], ['sniper', 'marksman'], ['engineer', 'saboteur'], ['hunter', 'jetpack'], ['soldier', 'vanguard']] },
  guild: { name: 'Handelsbund (Freihändler)', origin: 'guild', picks: [['guardian', 'colossus'], ['medic', 'fieldmedic'], ['sniper', 'marksman'], ['engineer', 'saboteur'], ['hunter', 'jetpack'], ['soldier', 'vanguard']] },
  militia: { name: 'Schanzwerk (Grenzsiedler)', origin: 'militia', picks: [['guardian', 'colossus'], ['medic', 'fieldmedic'], ['sniper', 'marksman'], ['engineer', 'saboteur'], ['hunter', 'jetpack'], ['soldier', 'vanguard']] },
  syndicate: { name: 'Nervengift (Syndikat)', origin: 'syndicate', picks: [['guardian', 'colossus'], ['medic', 'fieldmedic'], ['sniper', 'marksman'], ['engineer', 'saboteur'], ['hunter', 'jetpack'], ['soldier', 'vanguard']] },
  turtle: { name: 'Igel (2 Bollwerke, 2 Sanis)', origin: null, picks: [['guardian', 'colossus'], ['guardian', 'shieldbearer'], ['medic', 'fieldmedic'], ['medic', 'dronedoc'], ['sniper', 'scout'], ['sniper', 'marksman']] },
  snipers: { name: 'Kreuzfeuer (Scharfschützen)', origin: null, picks: [['sniper', 'marksman'], ['sniper', 'marksman'], ['sniper', 'scout'], ['hunter', 'trapper'], ['hunter', 'trapper'], ['engineer', 'saboteur']] },
};

// Kleiner deterministischer Zufall, damit Läufe vergleichbar sind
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

const CLASS_PRIORITY = ['guardian', 'medic', 'sniper', 'engineer', 'hunter', 'soldier'];
const totalSlots = (s) => { const x = G.teamSlots(s); return x.ground + x.air; };

function offerScore(s, o) {
  const team = G.teamMembers(s);
  const classes = new Set(team.map((c) => c.classId));
  let score = RARITIES[o.rarity].mult * 2;
  if (!classes.has(o.classId)) score += 6 - CLASS_PRIORITY.indexOf(o.classId);
  const sameOrigin = team.filter((c) => c.origin === o.origin).length;
  score += sameOrigin * 0.8;
  return score;
}

function recruit(s, rng, archetype) {
  for (let guard = 0; guard < 6; guard++) {
    if (s.team.length >= totalSlots(s) || G.hiresLeft(s) <= 0 || s.roster.length >= G.rosterCapacity(s)) return s;
    if (archetype) {
      // Archetyp: Markt zeigt nur die nächste geplante Figur (Seltenheit bleibt zufällig)
      const [classId, subclassId] = archetype.picks[Math.min(s.team.length, archetype.picks.length - 1)];
      const o = G.generateCandidate(rng, { classId, subclassId, origin: archetype.origin ?? undefined, rarity: 'common' });
      s = { ...s, market: { ...s.market, offers: [o, ...s.market.offers.slice(1)] } };
      if (!G.canBuy(s, 0) || !G.canJoinTeam(s, o)) return s;
      s = G.buyOffer(s, 0);
      continue;
    }
    const idx = s.market.offers
      .map((o, i) => (o && G.canBuy(s, i) && G.canJoinTeam(s, o) ? i : -1))
      .filter((i) => i >= 0)
      .sort((a, b) => offerScore(s, s.market.offers[b]) - offerScore(s, s.market.offers[a]))[0];
    if (idx === undefined) return s;
    s = G.buyOffer(s, idx);
  }
  return s;
}

// ---------- Flottenkern (Kreuzer statt Trupp) ----------

/** Welche Begleiterklasse kontert die Angriffe des Gebietsbosses am besten (fehlende Konter zuerst)? */
export function wantedEscort(s) {
  const boss = G.currentZone(s).boss ?? G.zoneInfo(s.location.planet, s.location.region, ZONES_PER_REGION).boss;
  const kinds = new Set((boss?.attacks ?? []).map((id) => ATTACKS[id]?.kind));
  const have = new Set(F.getFlagship(s).escorts.map((e) => e.type));
  const order = [['charge', 'fighter'], ['plating', 'bomber'], ['volley', 'frigate']];
  for (const [k, t] of order) if (kinds.has(k) && !have.has(t)) return t;
  return have.has('destroyer') ? (have.has('fighter') ? 'frigate' : 'fighter') : 'destroyer';
}

/** Systeme in der Reihenfolge, wie ein Spieler sie gegen den nächsten Boss reparieren würde. */
export function wantedSystems(s) {
  const boss = G.zoneInfo(s.location.planet, s.location.region, ZONES_PER_REGION).boss;
  const kinds = new Set((boss?.attacks ?? []).map((id) => ATTACKS[id]?.kind));
  const pri = { armor: kinds.has('melee') || kinds.has('charge') ? 2 : 0, repair: kinds.has('toxic') ? 2 : 0, engines: kinds.has('blast') ? 2 : 0, shields: 1 };
  return Object.keys(pri).sort((a, b) => pri[b] - pri[a]);
}

function fleetShop(s) {
  // Pflicht zuerst: Hangardeck und ein Begleiter fürs nächste Gebiet
  if (!F.hasEscort(s)) {
    if (F.systemStage(s, 'hangar') === 0) s = F.repairSystem(s, 'hangar');
    if (F.escortSlots(s) > 0) s = F.buyEscort(s, wantedEscort(s));
  }
  // Größere Käufe (Hangardeck, Begleiter, Systeme): sparen, wenn sie höchstens 30 Min. Einkommen kosten
  const plan = [];
  if (!F.repairLock(s, 'hangar')) plan.push({ cost: F.repairCost(s, 'hangar'), buy: (x) => F.repairSystem(x, 'hangar') });
  if (!F.escortLock(s)) plan.push({ cost: F.escortCost(s), buy: (x) => F.buyEscort(x, wantedEscort(x)) });
  // Werft: Träger-Umbau, sobald das Hangardeck voll ist (zwei Plätze mehr)
  if (F.flagshipType(s) === 'line' && F.systemStage(s, 'hangar') >= F.MAX_STAGE && F.getFlagship(s).escorts.length >= F.escortSlots(s) && s.credits >= F.typeCost(s) * 3) s = F.retypeFlagship(s, 'carrier'); // nur aus Überschuss, ohne zu sparen
  for (const id of wantedSystems(s)) if (!F.repairLock(s, id)) plan.push({ cost: F.repairCost(s, id), buy: (x) => F.repairSystem(x, id) });
  plan.sort((x, y) => x.cost - y.cost);
  let reserve = 0;
  for (const p of plan) {
    if (s.credits >= p.cost) { s = p.buy(s); continue; }
    if (p.cost <= (s.incomeAvg ?? 0) * 1800) { reserve = p.cost; break; }
  }
  // Rücklage für den Pflichtkauf, dann die günstigste Stufe
  if (!F.hasEscort(s) && G.regionCleared(s, s.location.planet, s.location.region)) reserve += (F.systemStage(s, 'hangar') ? 0 : F.repairCost(s, 'hangar') ?? 0) + (F.escortCost(s) ?? 0);
  for (let guard = 0; guard < 2000; guard++) {
    const best = F.cheapestUpgrade(s);
    if (!best || s.credits - reserve < best.cost) break;
    s = G.upgradeFlagship(s, best.kind, 1);
  }
  return s;
}

/** Vor dem Boss: fehlenden Konter durch Umrüsten eines Begleiters holen. */
export function fleetAdaptForBoss(s) {
  const want = wantedEscort(s);
  const f = F.getFlagship(s);
  if (f.escorts.some((e) => e.type === want) || !f.escorts.length) return s;
  const base = bossScore(s);
  let best = null;
  for (const e of f.escorts) {
    const t = F.refitEscort(s, e.id, want);
    if (t === s) continue;
    const sc = bossScore(t);
    if (sc > base * 1.1 && (!best || sc > best.sc)) best = { sc, t };
  }
  return best ? best.t : s;
}

function vehicles(s) {
  if (!G.hangarUnlocked(s)) return s;
  const g = G.garage(s);
  if (!G.ownsGroundVehicle(s)) {
    if (s.credits >= G.vehicleCost('transport')) s = G.buyVehicle(s, 'transport');
    return s;
  }
  if (G.vehicleUnlocked(s, 'gunship') && !g.owned.gunship && s.credits >= G.vehicleCost('gunship')) {
    s = G.buyVehicle(s, 'gunship');
    s = G.setVehicle(s, 'gunship');
  }
  const v = G.activeVehicle(s);
  if (v && v.level < 10 && G.vehicleUpgradeCost(v.id, v.level) < s.credits * 0.25) s = G.upgradeVehicle(s, v.id);
  return s;
}

/** Was ein Konter-Tausch vor dem Boss etwa kostet: Anwerbung + auf Teamlevel bringen. */
function swapCost(s) {
  const team = G.teamMembers(s);
  const lvl = Math.min(...team.map((c) => c.level));
  const probe = { ...team[0], rarity: 'rare', level: 1 };
  return G.offerPrice(s, probe) + G.upgradeCost(probe, lvl - 1);
}

function spend(s, bossBlocked = false) {
  // Rücklage für das Pflicht-Fahrzeug, sobald der Hangar offen ist, und für Konter vor dem Boss
  let reserve = G.hangarUnlocked(s) && !G.ownsGroundVehicle(s) ? G.vehicleCost('transport') : 0;
  if (bossBlocked) reserve += swapCost(s);
  for (let guard = 0; guard < 2000; guard++) {
    const team = G.teamMembers(s);
    const c = [...team].sort((a, b) => G.upgradeCost(a) - G.upgradeCost(b))[0];
    if (!c || s.credits - reserve < G.upgradeCost(c)) break;
    s = G.upgrade(s, c.id, 1);
  }
  return s;
}

/** Verhältnis "Schaden bis zum Umfallen" zu Boss-Leben laut Boss-Aufklärung (>1 = Sieg erwartet). */
export function bossScore(s) {
  const boss = G.currentZone(s).boss;
  if (!boss) return 0;
  const ts = G.teamStats(s);
  const threat = G.threatReport(boss.attacks, boss.atk, ts);
  const survive = Math.min(600, ts.hp / Math.max(0.01, threat.dps - ts.heal));
  const wear = G.bossWear(s);
  return (ts.bossAtk * threat.dmgFactor * survive) / (boss.hp * (1 - wear) * (1 - wear * G.BOSS_WEAR.atkShare));
}

/** Wie gut farmt das Team die aktuelle Zone? Kills pro Sekunde, abgewertet, wenn es umfällt. */
export function farmScore(s) {
  const z = G.currentZone(s);
  const ts = G.teamStats(s);
  if (ts.atk <= 0) return 0;
  const kill = z.enemy.hp / ts.atk;
  const threat = G.threatReport(z.enemy.attacks, z.enemy.atk, ts);
  const survive = ts.hp / Math.max(0.01, threat.dps - ts.heal);
  return (1 / (kill + 1.2)) * Math.min(1, survive / (3 * kill));
}

/** Hält das Team die Zone aus (überlebt mindestens zwei Kills)? */
function canHandle(s) {
  const z = G.currentZone(s);
  const ts = G.teamStats(s);
  const kill = z.enemy.hp / ts.atk;
  const threat = G.threatReport(z.enemy.attacks, z.enemy.atk, ts);
  const survive = ts.hp / Math.max(0.01, threat.dps - ts.heal);
  return survive > 2 * kill && kill < 30;
}

/** Tauscht Bank-Figuren ins Team, solange das die Wertung verbessert (wie ein Spieler, der umstellt). */
export function optimizeTeam(s, score = farmScore) {
  for (let round = 0; round < 4; round++) {
    const base = score(s);
    let best = null;
    for (const c of s.roster) {
      if (s.team.includes(c.id)) continue;
      for (const out of s.team) {
        let t = G.toggleTeam(s, out);
        if (!G.canJoinTeam(t, c)) continue;
        t = G.toggleTeam(t, c.id);
        const sc = score(t);
        if (sc > base * 1.03 && (!best || sc > best.sc)) best = { sc, t };
      }
    }
    if (!best) return s;
    s = best.t;
  }
  return s;
}

/** Erwartet die Boss-Aufklärung einen Sieg (wie ein Spieler, der die Anzeige liest)? */
export function bossLooksWinnable(s, margin = 1.1) {
  return bossScore(s) > margin;
}

/**
 * Taktik vor dem Boss: probiert Bank-Figuren und Marktangebote (auf Teamlevel gebracht) als Ersatz
 * und übernimmt den besten Tausch, wenn er die Boss-Aussicht deutlich verbessert.
 */
export function adaptForBoss(s) {
  const base = bossScore(s);
  const team = G.teamMembers(s);
  const lvl = Math.min(...team.map((c) => c.level));
  let best = null;
  const tryTeam = (st, inId, cost) => {
    for (const out of st.team) {
      if (out === inId) continue;
      let t = G.toggleTeam(st, out);
      const c = t.roster.find((x) => x.id === inId);
      if (!G.canJoinTeam(t, c)) continue;
      t = G.toggleTeam(t, inId);
      const sc = bossScore(t);
      if (sc > base * 1.15 && (!best || sc > best.sc)) best = { sc, out, inId, cost, st };
    }
  };
  for (const c of s.roster) if (!s.team.includes(c.id)) tryTeam(s, c.id, 0);
  s.market.offers.forEach((o, i) => {
    if (!o || !G.canBuy(s, i)) return;
    let st = G.buyOffer(s, i);
    // buyOffer setzt die Figur ggf. direkt ins Team; für den Vergleich wieder rausnehmen
    if (st.team.includes(o.id)) st = { ...st, team: st.team.filter((x) => x !== o.id) };
    const lvlCost = G.upgradeCost(o, Math.max(0, lvl - o.level));
    st = { ...st, roster: st.roster.map((x) => (x.id === o.id ? { ...x, level: lvl } : x)), credits: st.credits - lvlCost };
    if (st.credits < 0) return;
    tryTeam(st, o.id, lvlCost);
  });
  if (!best) return s;
  let t = G.toggleTeam(best.st, best.out);
  t = G.toggleTeam(t, best.inId);
  return t;
}

function fightBoss(s, rng) {
  s = G.challengeBoss(s);
  let t = 0;
  for (; t < 900; t += 0.2) {
    const r = G.tick(s, 0.2, rng);
    s = r.state;
    if (r.events.bossKilled) return { s, won: true, t };
    if (r.events.defeated) return { s, won: false, t };
  }
  return { s: G.resetBattle(s, false), won: false, t };
}

function nextRegion(s) {
  const { planet, region } = s.location;
  const p = WORLD.find((x) => x.id === planet);
  const i = p.regions.findIndex((r) => r.id === region);
  const next = p.regions[i + 1];
  if (!next) return s;
  return G.travel(s, planet, next.id, 1);
}

/**
 * Spielt Kepler-7 durch. every: Sekunden zwischen zwei Entscheidungen (10 = aktiv, 1800 = gelegentlich).
 * Liefert Zeit bis zu jedem Gebietsboss und Kennzahlen.
 */
export function simulateRun({ crew = false, every = 10, archetype = null, maxTime = 40 * 3600, seed = 7, offlineProbe = false, planet = 'p1', rally = every < 600, away = every >= 600, warp = 1, start = null, clockMs = null, onTick = null } = {}) {
  const rng = mulberry(seed);
  const arch = archetype ? ARCHETYPES[archetype] : null;
  const fleet = !crew && !archetype && (!start || !!start.flagship);
  let s = start ?? (fleet ? G.newGame(0) : G.newCrewGame(0));
  if (!start) s = { ...s, market: G.rollMarket(s, rng) };
  if (arch && !start) {
    // Startfigur passend zur Teamidee
    const [classId, subclassId] = arch.picks[0];
    const c = G.makeCharacter(classId, 'common', 'Kael', { origin: arch.origin ?? 'terran', traits: ['leader'], subclassId });
    s = G.resetBattle({ ...s, roster: [c], team: [c.id] });
  }
  // Zeitdehnung testen: Stufe freigeschaltet und eingeschaltet (nur wenn aktiv gespielt wird, Rest offline x1)
  if (warp > 1) s = { ...s, command: { ...(s.command ?? {}), skills: { ...(s.command?.skills ?? {}), timewarp: Math.round(Math.log2(warp)) } }, warp };
  const regions = [];
  const p = WORLD.find((x) => x.id === planet);
  let t = 0, nextDecision = 0, bossTries = 0, defeatsHere = 0, earned = 0, spent0 = 0;
  let offline = null;
  let lastOptimize = 0;
  let bossReadyAt = null;
  const zoneTimes = {};
  let zoneStart = 0;
  while (t < maxTime) {
    // Saison-Uhr für Wiederaufbau-Bonus (nur wenn clockMs gesetzt ist)
    if (clockMs != null && t % 10 === 0) s = { ...s, lastTick: clockMs + t * 1000 };
    if (t >= nextDecision) {
      if (fleet) s = fleetShop(s);
      else {
        s = recruit(s, rng, arch);
        s = vehicles(s);
        const atBoss = !!G.currentZone(s).boss && G.canChallengeBoss(s);
        s = spend(s, atBoss && !bossLooksWinnable(s));
      }
      if (!fleet && t - lastOptimize > 600 && !G.currentZone(s).boss) {
        s = optimizeTeam(s);
        lastOptimize = t;
      }
      // Nach einem Rückzug wieder nach vorn, sobald das Team die nächste Zone packt
      const { planet: pl, region: rg, zoneIndex: zi } = s.location;
      if (G.zoneProgress(s).cleared && zi < ZONES_PER_REGION && G.zoneUnlocked(s, pl, rg, zi + 1)) {
        const ahead = G.travel(s, pl, rg, zi + 1);
        if (canHandle(ahead)) s = ahead;
      }
      const zone = G.currentZone(s);
      if (zone.boss && G.canChallengeBoss(s) && bossReadyAt == null) bossReadyAt = t;
      if (fleet && zone.boss && G.canChallengeBoss(s) && !bossLooksWinnable(s)) s = fleetAdaptForBoss(s);
      else if (zone.boss && G.canChallengeBoss(s) && !bossLooksWinnable(s)) {
        s = adaptForBoss(s);
        // Kein passender Konter im Angebot: neu auswählen, wenn es nicht zu teuer ist
        if (!bossLooksWinnable(s) && G.rerollsLeft(s) > 0 && G.rerollCost(s) < s.credits * 0.5) {
          s = G.rerollMarket(s, rng);
          s = adaptForBoss(s);
        }
      }
      if (zone.boss && G.canChallengeBoss(s) && s.battle.teamHp >= G.teamStats(s).hp * 0.9 && bossLooksWinnable(s)) {
        bossTries++;
        const fightRegion = s.location.region;
        const r = fightBoss(s, rng);
        s = r.s;
        t += r.t;
        if (r.won) {
          const ri = p.regions.findIndex((x) => x.id === fightRegion);
          const team = G.teamMembers(s);
          regions.push({
            name: p.regions[ri].name, clearedAt: t, bossTries,
            avgLevel: fleet ? F.getFlagship(s).guns : team.reduce((a, c) => a + c.level, 0) / team.length,
            escorts: fleet ? F.getFlagship(s).escorts.map((e) => `${e.type}:${e.level}`).join(' ') : undefined,
            systems: fleet ? { ...F.getFlagship(s).sys } : undefined,
            creditsLeft: s.credits, earned, idleShare: 0, bossWait: t - (bossReadyAt ?? t), zoneTimes: { ...zoneTimes },
          });
          bossTries = 0;
          bossReadyAt = null;
          earned = 0;
          if (ri === p.regions.length - 1) return { regions, done: true, time: t, offline, state: s };
          // Fahrzeug besorgen (notfalls farmen), dann weiter
          let wait = 0;
          while (!(fleet ? F.hasEscort(s) : G.ownsGroundVehicle(s)) && wait < 3600) {
            s = G.tick(s, 1, rng).state;
            s = fleet ? fleetShop(s) : vehicles(s);
            wait++;
          }
          t += wait;
          // Das Spiel zieht mit Fahrzeug selbst weiter (autoAdvance), sonst von Hand
          if (s.location.region === fightRegion) s = nextRegion(s);
          if (!fleet) s = optimizeTeam(s);
          zoneStart = t;
          if (offlineProbe && !offline && s.location.region === 'r3') {
            const before = s.credits;
            const probe = G.simulateOffline(s, G.OFFLINE_CAP);
            const perSec = G.currentZone(s).reward * G.teamStats(s).creditMult * 15 / 60; // grob
            offline = { where: G.currentZone(s).region.name, credits: probe.state.credits - before, minutesOfUpgrades: (probe.state.credits - before) / perSec / 60 };
          }
        }
        if (!r.won) defeatsHere++;
      }
      // Aktiver Spieler zündet den Sturmbefehl, sobald er bereit ist
      if (rally) s = G.startRally(s);
      nextDecision = t + every;
      if (away) {
        // App zu: bis zur nächsten Entscheidung läuft der Offline-Fortschritt
        const before = s.credits;
        s = G.simulateOffline(s, every, rng).state;
        earned += s.credits - before;
        t += every;
        continue;
      }
    }
    const before = s.location.zoneIndex;
    const r = G.tick(s, 1, rng);
    s = r.state;
    if (onTick) onTick(s, r.events, t);
    earned += r.events.credits;
    t += 1;
    if (r.events.defeated) {
      defeatsHere++;
      // Zu schwach: eine Zone zurück und farmen
      if (defeatsHere >= 3 && s.location.zoneIndex > 1) {
        s = G.travel(s, s.location.planet, s.location.region, s.location.zoneIndex - 1);
        defeatsHere = 0;
      }
    }
    if (s.location.zoneIndex !== before) {
      zoneTimes[before] = (zoneTimes[before] ?? 0) + (t - zoneStart);
      zoneStart = t;
      defeatsHere = 0;
    }
  }
  return { regions, done: false, time: t, stuckAt: `${G.currentZone(s).region.name} Zone ${s.location.zoneIndex}`, offline, state: s };
}

void ZONES_PER_REGION; void VEHICLES;

/**
 * Ein-Tipp-Aufstellung für Spieler: füllt freie Plätze und tauscht Bank-Figuren ein, solange die
 * Wertung steigt. Vor einem Gebietsboss zählt die Boss-Aussicht, sonst die Farm-Leistung.
 */
export function autoTeam(state) {
  const score = G.canChallengeBoss(state) && !G.zoneProgress(state).cleared ? bossScore : farmScore;
  let s = state;
  for (let i = 0; i < 8; i++) {
    const base = score(s);
    let best = null;
    for (const c of s.roster) {
      if (s.team.includes(c.id)) continue;
      const t = G.toggleTeam(s, c.id);
      if (t === s) continue;
      const sc = score(t);
      if (sc >= base && (!best || sc > best.sc)) best = { sc, t };
    }
    if (!best) break;
    s = best.t;
  }
  return optimizeTeam(s, score);
}
