// Balancing-Bot: spielt Kepler-7 mit festen Regeln durch. Wird von scripts/balance-sim.mjs
// (Bericht) und engine.test.js (Leitplanken für die Zielkurve) benutzt. Keine UI-Abhängigkeiten.
import * as G from './engine.js';
import { WORLD, ZONES_PER_REGION, ATTACKS } from './data.js';
import * as F from './flagship.js';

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

/** Erwartet die Boss-Aufklärung einen Sieg (wie ein Spieler, der die Anzeige liest)? */
export function bossLooksWinnable(s, margin = 1.1) {
  return bossScore(s) > margin;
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
export function simulateRun({ every = 10, maxTime = 40 * 3600, seed = 7, offlineProbe = false, planet = 'p1', rally = every < 600, away = every >= 600, warp = 1, start = null, clockMs = null, onTick = null } = {}) {
  const rng = mulberry(seed);
  let s = start ?? G.newGame(0);
  // Zeitdehnung testen: Stufe freigeschaltet und eingeschaltet (nur wenn aktiv gespielt wird, Rest offline x1)
  if (warp > 1) s = { ...s, command: { ...(s.command ?? {}), skills: { ...(s.command?.skills ?? {}), timewarp: Math.round(Math.log2(warp)) } }, warp };
  const regions = [];
  const p = WORLD.find((x) => x.id === planet);
  let t = 0, nextDecision = 0, bossTries = 0, defeatsHere = 0, earned = 0, spent0 = 0;
  let offline = null;
  let bossReadyAt = null;
  const zoneTimes = {};
  let zoneStart = 0;
  while (t < maxTime) {
    // Saison-Uhr für Wiederaufbau-Bonus (nur wenn clockMs gesetzt ist)
    if (clockMs != null && t % 10 === 0) s = { ...s, lastTick: clockMs + t * 1000 };
    if (t >= nextDecision) {
      s = fleetShop(s);
      // Nach einem Rückzug wieder nach vorn, sobald das Team die nächste Zone packt
      const { planet: pl, region: rg, zoneIndex: zi } = s.location;
      if (G.zoneProgress(s).cleared && zi < ZONES_PER_REGION && G.zoneUnlocked(s, pl, rg, zi + 1)) {
        const ahead = G.travel(s, pl, rg, zi + 1);
        if (canHandle(ahead)) s = ahead;
      }
      const zone = G.currentZone(s);
      if (zone.boss && G.canChallengeBoss(s) && bossReadyAt == null) bossReadyAt = t;
      if (zone.boss && G.canChallengeBoss(s) && !bossLooksWinnable(s)) s = fleetAdaptForBoss(s);
      if (zone.boss && G.canChallengeBoss(s) && s.battle.teamHp >= G.teamStats(s).hp * 0.9 && bossLooksWinnable(s)) {
        bossTries++;
        const fightRegion = s.location.region;
        const r = fightBoss(s, rng);
        s = r.s;
        t += r.t;
        if (r.won) {
          const ri = p.regions.findIndex((x) => x.id === fightRegion);
          regions.push({
            name: p.regions[ri].name, clearedAt: t, bossTries,
            avgLevel: F.getFlagship(s).guns,
            escorts: F.getFlagship(s).escorts.map((e) => `${e.type}:${e.level}`).join(' '),
            systems: { ...F.getFlagship(s).sys },
            creditsLeft: s.credits, earned, idleShare: 0, bossWait: t - (bossReadyAt ?? t), zoneTimes: { ...zoneTimes },
          });
          bossTries = 0;
          bossReadyAt = null;
          earned = 0;
          if (ri === p.regions.length - 1) return { regions, done: true, time: t, offline, state: s };
          // Fahrzeug besorgen (notfalls farmen), dann weiter
          let wait = 0;
          while (!F.hasEscort(s) && wait < 3600) {
            s = G.tick(s, 1, rng).state;
            s = fleetShop(s);
            wait++;
          }
          t += wait;
          // Das Spiel zieht mit Fahrzeug selbst weiter (autoAdvance), sonst von Hand
          if (s.location.region === fightRegion) s = nextRegion(s);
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
