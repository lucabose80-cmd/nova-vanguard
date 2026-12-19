// Reine Spiellogik ohne React. Alle Funktionen geben einen neuen Zustand zurück.
import { factionName, subRng } from './lore.js';
import {
  CLASSES, SUBCLASSES, subclassesOf, RARITIES, ORIGINS, TRAITS, SYNERGIES, NAMES, TEAM_SLOTS, VEHICLES, VEHICLE_MAX_LEVEL, MAX_ARMOR, ROSTER, MARKET_HIRES, MARKET_REROLLS, DISMISS_REFUND,
  MARKET_SIZE, MARKET_REFRESH, WORLD, ENEMY_TYPES, ATTACKS, ZONES_PER_REGION, ZONES_PER_SECTION, WAVES_PER_ZONE,
  findRegion, regionOrdinal,
} from './data.js';
import { achievementBonus } from './achievements.js';
import { metaBonus, offlineBonus, rollRelic, relicRng } from './meta.js';
import { advanceBase, breachOf } from './base.js';
import { advanceOccRaids } from './occupationRaid.js';
import { rebuildBonus, newSeasonState, newAccount, seasonIdAt, SEASON } from './season.js';
import { applyStart } from './startWorld.js';
import { initialGalaxy } from './galaxySize.js';
import { frontBonus, joinStamp, applyArchive } from './catchup.js';
import { record as recordChronicle } from './chronicle.js';
import { flagshipParts, newFlagship, hasEscort, escortCost, escortLock, buyEscort, ESCORTS, cheapestUpgrade, upgradePart, isFleetMode } from './flagship.js';
import { warpFactor, prestigeBonus, mentorMult, advanceWar, marketDiscount, offlineBonusHours, isGarrisoned, newWar, newCommand, autopilotUnlocked } from './war.js';

export const SAVE_VERSION = 6; // 6: Flottenkern (Kreuzer statt Trupp im Orbitkampf, flagship.js)
export const SPAWN_DELAY = 1.2; // Sekunden bis zum nächsten Gegner
export const BREATHER_REGEN = 0.12; // Anteil der max. HP pro Sekunde zwischen Gegnern
export const RECOVER_TIME = 5; // Sekunden Rückzug nach Niederlage
// Softlock-Schutz bei Auto-Weiter: nach so vielen Niederlagen ohne Abschuss eine Zone zurück,
// nach so vielen Abschüssen dort neuer Versuch.
export const RETREAT = { afterDefeats: 3, retryKills: 15 };
export const OFFLINE_STEP = 0.25; // Schrittweite der Offline-Simulation (Sekunden), wie online
export const OFFLINE_CAP = 8 * 3600; // maximal 8 Stunden Offline-Fortschritt
// Offline gibt es weniger Credits als bei offener App: aktives Spielen soll sich lohnen.
export const OFFLINE_RATE = 0.75;

// Sturmbefehl: aktive Fähigkeit nur für PvE. Wirkt in tick() gegen normale Gegner, NICHT in
// teamStats, damit Galaxiekrieg/PvP (rechnen mit teamStats) davon unberührt bleiben.
// Zermürbung: Jede verlorene Bossschlacht kostet den Gebietsboss dauerhaft etwas Leben (bis max).
// Schutz für schwächere oder weniger taktische Spieler: Niemand bleibt ewig vor einem Boss hängen.
export const BOSS_WEAR = { step: 0.07, max: 0.8, atkShare: 0.6 };
export const RALLY = { duration: 90, cooldown: 90, atk: 0.3, credits: 0.5 };

let idCounter = 0;
const newId = () => `c${Date.now().toString(36)}${(idCounter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// Standard-Eigenschaft je Klasse (für alte Spielstände)
const CLASS_DEFAULT_TRAIT = { soldier: 'overcharge', guardian: 'shield', medic: 'healDrone', sniper: 'bossHunter' };

/**
 * Erzeugt einen Charakter. Die feste Eigenschaft der Unterklasse (perk) steht vorn in traits,
 * damit Anzeige und Grafik alles an einer Stelle finden.
 */
export function makeCharacter(classId, rarity = 'common', name, { origin = 'terran', traits, subclassId } = {}) {
  const sub = subclassId ?? subclassesOf(classId)[0];
  const perk = SUBCLASSES[sub]?.perk;
  let list = traits ?? [CLASS_DEFAULT_TRAIT[classId] ?? 'overcharge'];
  if (perk && !list.includes(perk)) list = [perk, ...list];
  return {
    id: newId(),
    name: name ?? NAMES[Math.floor(Math.random() * NAMES.length)],
    classId,
    subclassId: sub,
    rarity,
    origin,
    traits: list,
    level: 1,
  };
}

const sumSelf = (c, key) => (c.traits ?? []).reduce((a, t) => a + (TRAITS[t]?.self?.[key] ?? 0), 0);
const sumTeam = (members, key) =>
  members.reduce((a, c) => a + (c.traits ?? []).reduce((b, t) => b + (TRAITS[t]?.team?.[key] ?? 0), 0), 0);

/** Kann der Charakter fliegen/schweben und damit den Luftplatz nutzen? */
export function isFlying(c) {
  return !!SUBCLASSES[c.subclassId]?.flying || (c.traits ?? []).some((t) => TRAITS[t]?.flying);
}

// Stärke pro Level: linear + leicht exponentiell, damit späte Gebiete erreichbar bleiben
export const LEVEL = { lin: 0.1, exp: 1.053 };
// Upgrade-Kosten: base × Seltenheit × growth^(Level−1). growth muss zu LEVEL.exp und SCALE passen,
// sonst entsteht eine Upgrade-Wand (siehe scripts/balance-sim.mjs).
export const COST = { base: 60, growth: 1.1 };
// Level-Meilensteine: bei diesen Stufen verdoppelt sich der Schaden der Figur (Belohnung fürs Hochleveln)
export const MILESTONES = [25, 50, 100];
export const milestoneMult = (level) => Math.pow(2, MILESTONES.filter((m) => level >= m).length);
export const nextMilestone = (level) => MILESTONES.find((m) => level < m) ?? null;
export const levelMult = (level) => (1 + LEVEL.lin * (level - 1)) * Math.pow(LEVEL.exp, level - 1) * milestoneMult(level);

/** Werte eines einzelnen Charakters inkl. Unterklasse und eigener Eigenschaften (ohne Team-Boni). */
export function charStats(c) {
  const cls = CLASSES[c.classId];
  const mods = SUBCLASSES[c.subclassId]?.mods ?? {};
  const m = RARITIES[c.rarity].mult * levelMult(c.level);
  const drone = sumSelf(c, 'droneAtk') * m;
  const droneHeal = sumSelf(c, 'healFlat') * m;
  const own = cls.atk * m * (mods.atk ?? 1) * (1 + sumSelf(c, 'atk'));
  return {
    burst: own * sumSelf(c, 'burst'),
    atk: own + drone,
    hp: cls.hp * m * (mods.hp ?? 1) * (1 + sumSelf(c, 'hp')),
    heal: cls.heal * m * (mods.heal ?? 1) + droneHeal,
    boss: sumSelf(c, 'boss'),
    drone,
    droneHeal,
  };
}

/** Alle Synergien mit Anzahl im Team und erreichter Stufe (-1 = inaktiv). */
export function synergyStatus(members) {
  return SYNERGIES.map((syn) => {
    let count;
    if (syn.kind === 'distinct') count = new Set(members.map((c) => c[syn.key])).size;
    else if (syn.kind === 'flying') count = members.filter(isFlying).length;
    else count = members.filter((c) => (syn.kind === 'origin' ? c.origin : c.classId) === syn.key).length;
    let tier = -1;
    syn.tiers.forEach((t, i) => { if (count >= t.count) tier = i; });
    return { ...syn, count, tier, active: tier >= 0, next: syn.tiers[tier + 1] ?? null };
  });
}

export function synergyBonuses(members) {
  const bonus = {
    atk: 0, armor: 0, regen: 0, credits: 0, heal: 0, boss: 0, hpPct: 0, drone: 0, bossCredits: 0,
    reflect: 0, trash: 0, chargeBlock: 0, stim: 0, staggerTime: 0, execute: 0, interruptMult: 0, counterMult: 0,
    pierce: 0, blastCut: 0, recover: 0, flyerAtk: 0, dodge: 0, riposte: 0, crit: 0,
    dividend: 0, entrench: 0, venom: 0, // Freihändler, Grenzsiedler, Schattensyndikat
    spawnCut: 0, ambush: 0, shell: 0, // Fahrzeuge: Späh-Gleiter, Sturmläufer, Belagerungsläufer
    stomp: 0, focus: 0, mines: 0, drop: 0, // Fahrzeuge: Stampfer, Prisma-Panzer, Minenraupe, Landungsschiff
    hunt: 0, cover: 0, decoy: 0, // Fahrzeuge: Jagdbike, Schwebe-Artillerie, Drohnenträger
  };
  for (const s of synergyStatus(members)) {
    if (!s.active) continue;
    for (const [k, v] of Object.entries(s.tiers[s.tier].bonus)) bonus[k] = (bonus[k] ?? 0) + v;
  }
  return bonus;
}

const levelCost = (c, level) => Math.ceil(COST.base * RARITIES[c.rarity].mult * Math.pow(COST.growth, level - 1));

/** Kosten für n Upgrades ab dem aktuellen Level. */
export function upgradeCost(c, n = 1) {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += levelCost(c, c.level + i);
  return sum;
}

/** Wie viele Upgrades sind mit diesen Credits bezahlbar (höchstens cap)? */
export function maxUpgrades(c, credits, cap = 1000) {
  let n = 0;
  let sum = 0;
  while (n < cap) {
    const next = levelCost(c, c.level + n);
    if (sum + next > credits) break;
    sum += next;
    n++;
  }
  return n;
}

/** Bisher in Upgrades investierte Credits. */
export function investedCredits(c) {
  let sum = 0;
  for (let l = 1; l < c.level; l++) sum += levelCost(c, l);
  return sum;
}

export function teamMembers(state) {
  return state.team.map((id) => state.roster.find((c) => c.id === id)).filter(Boolean);
}

/**
 * Kampfwerte des Teams inkl. Eigenschaften und Synergien.
 * atk: Schaden/s gegen normale Gegner, bossAtk: gegen Bosse, armor: Anteil weniger Schaden,
 * heal: Heilung/s (inkl. Regeneration), creditMult: Faktor auf Credits.
 */
/** opts.pvp: Spielerkampf, ewige Boni zählen nur gedeckelt (Späteinsteiger, catchup.js). */
/** opts.ground: Bodentrupp rechnen (Galaxiekrieg-Landungen, Garnisonen), auch wenn der Spielstand mit Kreuzer spielt. */
export function teamStats(state, opts = {}) {
  if (state.flagship && !opts.ground) return fleetStats(state, opts);
  const members = teamMembers(state);
  const syn = synergyBonuses(members);
  const vb = vehicleBonus(state);
  for (const [k, v] of Object.entries(vb)) syn[k] = (syn[k] ?? 0) + v;
  // Fahrzeug-Armee: Begleitfahrzeuge steuern einen Teil ihres Bonus bei
  for (const [k, v] of Object.entries(armyBonus(state))) syn[k] = (syn[k] ?? 0) + v;
  // Galaxiekrieg (Herrschaftsboni) und Kommando-Baum
  for (const [k, v] of Object.entries(prestigeBonus(state, opts))) syn[k] = (syn[k] ?? 0) + v;
  // Forschung und Relikte (dauerhaft, überleben den Purge)
  for (const [k, v] of Object.entries(metaBonus(state))) syn[k] = (syn[k] ?? 0) + v;
  let atk = 0, bossAtk = 0, hp = 0, heal = 0, pierceAtk = 0, burst = 0;
  for (const c of members) {
    const s = charStats(c);
    // Ausbilder im Ruhestand stärken ihre Klasse
    const mm = state.command ? mentorMult(state, c.classId, opts) : 1;
    if (mm !== 1) { s.atk *= mm; s.drone *= mm; s.hp *= mm; s.burst *= mm; }
    // Kanonenboot: Flieger schießen stärker
    const fly = isFlying(c) ? 1 + syn.flyerAtk : 1;
    // Drohnen/Geschütze profitieren von der Techniker-Synergie
    const a = (s.atk + s.drone * syn.drone) * fly;
    burst += s.burst * fly;
    atk += a;
    if (PIERCE_CLASSES.includes(c.classId)) pierceAtk += a;
    bossAtk += a * (1 + s.boss);
    hp += s.hp;
    heal += s.heal + s.droneHeal * syn.drone;
  }
  // Zielrechner (Helix): kritische Treffer als fester Durchschnitt
  const atkMult = (1 + sumTeam(members, 'atk') + syn.atk) * (1 + syn.crit * (CRIT.mult - 1));
  hp *= 1 + syn.hpPct;
  const regen = syn.regen * hp;
  return {
    atk: atk * atkMult * (1 + syn.trash),
    bossAtk: bossAtk * atkMult * (1 + syn.boss),
    // Eigene Mechaniken (jede nur aus einer Quelle)
    burst: burst * atkMult, // Überladungsschuss alle BURST.every Sekunden
    barrier: Math.min(BARRIER.cap, sumTeam(members, 'barrier')) * hp * (syn.chargeBlock > 0 ? 1 : BARRIER.soloShare), // Barriere-Pool (Schildgenerator): volle Kuppel erst mit Schildwall (2 Bollwerke)
    intercept: sumTeam(members, 'intercept'), // abgefangene Geschosse pro Salve
    reflect: syn.reflect, // Anteil zurückgeworfener Treffer (Androiden)
    dodge: Math.min(0.5, syn.dodge), // Anteil ausgewichener Treffer (Aschenorden)
    riposte: syn.riposte, // Gegenschlag nach Ausweichen in Sekunden Teamschaden (Aschenorden)
    crit: syn.crit, // Anteil kritischer Treffer (Helix)
    dividend: syn.dividend, // Schaden je Abschuss-Stapel (Freihändler-Gilde)
    entrench: Math.min(ENTRENCH.cap, syn.entrench), // weniger Schaden nach Eingraben (Grenzsiedler-Miliz)
    venom: syn.venom, // Lebensverlust des Gegners pro Sekunde als Anteil (Schattensyndikat)
    stim: syn.stim, // Notfall-Stim (Sanitäter-Synergie)
    staggerMult: 1 + syn.staggerTime, // Taumeldauer (Scharfschützen)
    execute: syn.execute > 0, // Exekution (Jäger)
    rush: sumTeam(members, 'rush') > 0, // Sturmangriff (Anführer)
    slow: Math.min(0.5, sumTeam(members, 'slow')), // langsameres Ausholen (Sabotage)
    recoverMult: 1 - Math.min(0.85, syn.recover), // Rückzugsdauer (Sanitätsgleiter)
    spawnMult: 1 - Math.min(SCOUT_CAP, syn.spawnCut), // Wartezeit auf den nächsten Gegner (Späh-Gleiter)
    ambush: syn.ambush, // Hinterhalt: Mehrschaden auf frische Gegner (Sturmläufer)
    shell: syn.shell, // Mörserschuss in Sekunden Teamschaden (Belagerungsläufer)
    stomp: syn.stomp, // Stampfschlag: Taumeln in Sekunden (Stampfer)
    focus: syn.focus, // Strahlbündelung: Mehrschaden pro Sekunde (Prisma-Panzer)
    mines: syn.mines, // Minenfeld: Lebensverlust neuer Gegner (Minenraupe)
    hunt: syn.hunt, // Fangprämie: jeder 5. Abschuss bringt Mehr-Credits (Jagdbike)
    cover: Math.min(0.6, syn.cover), // Deckungsfeuer unter halbem Teamleben (Schwebe-Artillerie)
    decoy: Math.min(3, Math.round(syn.decoy)), // Köderdrohnen-Ladungen (Drohnenträger)
    drop: syn.drop, // Landungswelle zum Boss-Kampf in Sekunden Boss-Schaden (Landungsschiff)
    hp,
    heal: heal * (1 + syn.heal) + regen,
    regen,
    armor: Math.min(MAX_ARMOR, sumTeam(members, 'armor') + syn.armor),
    creditMult: 1 + sumTeam(members, 'credits') + syn.credits + dailyBonus(state) + achievementBonus(state) + rebuildBonus(state) + frontBonus(state),
    bossCreditMult: 1 + sumTeam(members, 'credits') + syn.credits + sumTeam(members, 'bossCredits') + syn.bossCredits,
    defense: teamDefense(members, (atk > 0 ? pierceAtk / atk : 0) + syn.crit, syn),
  };
}

/**
 * Kampfwerte des Kreuzers mit Begleitern (Flottenkern, flagship.js), in derselben Form wie teamStats.
 * Krieg, Kommando, Forschung, Relikte und Tagesaufträge zählen wie beim Trupp; Fahrzeuge und Synergien nicht.
 */
function fleetStats(state, opts = {}) {
  const p = flagshipParts(state);
  const syn = {};
  for (const src of [prestigeBonus(state, opts), metaBonus(state)]) for (const [k, v] of Object.entries(src)) syn[k] = (syn[k] ?? 0) + v;
  const g = (k) => syn[k] ?? 0;
  const atkMult = (1 + g('atk')) * (1 + g('crit') * (CRIT.mult - 1));
  const hp = p.hp * (1 + g('hpPct'));
  const regen = g('regen') * hp + p.healShare * hp;
  const d = { volley: 0, melee: p.melee, toxic: p.toxic, blast: p.blast, interrupt: p.interrupt, pierce: p.pierce, sources: p.sources };
  for (const k of Object.keys(COUNTER_CAP)) d[k] = Math.min(COUNTER_CAP[k], d[k]);
  d.chargeBlock = d.melee / 2;
  d.intercept = p.intercept;
  return {
    atk: p.atk * atkMult * (1 + g('trash')),
    bossAtk: p.atk * atkMult * (1 + g('boss')),
    burst: p.burst * atkMult,
    barrier: p.barrier * hp,
    intercept: p.intercept,
    reflect: g('reflect'), dodge: Math.min(0.5, g('dodge')), riposte: g('riposte'), crit: g('crit'),
    dividend: 0, entrench: 0, venom: 0, stim: 0, staggerMult: 1 + g('staggerTime'), execute: false, rush: false, slow: 0,
    recoverMult: 1 - Math.min(0.85, g('recover')),
    spawnMult: 1 - Math.min(SCOUT_CAP, g('spawnCut')),
    ambush: 0, shell: 0, stomp: 0, focus: 0, mines: 0, hunt: 0, cover: 0, decoy: 0, drop: 0,
    hp,
    heal: regen * (1 + g('heal')),
    regen,
    armor: Math.min(MAX_ARMOR, g('armor')),
    creditMult: 1 + g('credits') + dailyBonus(state) + achievementBonus(state) + rebuildBonus(state) + frontBonus(state),
    bossCreditMult: 1 + g('credits') + g('bossCredits'),
    defense: d,
    fleet: true,
  };
}

// ---------- Konter gegen Gegnerangriffe ----------
// Jede Angriffsart hat eigene Konter. Werte sind Anteile (0-1) weniger Schaden.
export const PIERCE_CLASSES = ['sniper', 'hunter'];
export const COUNTER_CAP = { volley: 0.75, melee: 0.75, toxic: 0.85, blast: 0.7 };
export const PLATING_REDUCTION = 0.75; // Panzerung schluckt 75 % des Schadens ohne Durchschlag
export const STAGGER = { time: 4, mult: 1.75 }; // unterbrochener Boss taumelt und nimmt mehr Schaden
// Eigene Bonus-Mechaniken (siehe TRAITS/SYNERGIES in data.js)
export const BURST = { every: 6 }; // Überladung: Schuss alle 6 s
export const RUSH = { time: 10, mult: 1.4 }; // Anführer: Sturmangriff
export const BARRIER = { delay: 4, rate: 0.25, soloShare: 0.5, cap: 0.4 }; // Barriere lädt nach 4 s ohne Treffer mit 25 %/s
export const EXECUTE = { trash: 0.25, boss: 0.05 }; // Jäger-Synergie
export const CRIT = { mult: 2.5 }; // Helix: kritischer Treffer
export const DIVIDEND = { max: 10 }; // Freihändler: höchstens 10 Abschuss-Stapel
export const ENTRENCH = { time: 15, cap: 0.5, fire: 0.8 }; // Grenzsiedler: nach 15 s im Gefecht voll eingegraben, Stellungsfeuer = Schutz
export const VENOM = { boss: 0.35, fxEvery: 2 }; // Schattensyndikat: Bosse verlieren gut ein Drittel davon
export const SCOUT_CAP = 0.7; // Späh-Gleiter: höchstens 70 % kürzere Wartezeit
export const AMBUSH = { time: 3 }; // Sturmläufer: so lange gilt der Hinterhalt nach dem Auftauchen
export const SHELL = { every: 9 }; // Belagerungsläufer: Mörserschuss alle 9 s
export const STOMP = { every: 12 }; // Stampfer: Stampfschlag alle 12 s
export const FOCUS = { cap: 10 }; // Prisma-Panzer: so viele Sekunden steigt der Strahlschaden
export const HUNT = { every: 5 }; // Jagdbike: jeder 5. Abschuss
export const COVER = { below: 0.5 }; // Schwebe-Artillerie: unter diesem Anteil Teamleben
export const DECOY = { every: 6 }; // Drohnenträger: Sekunden bis zur nächsten Köderdrohne
export const MINES = { boss: 0.5 }; // Minenraupe: Bosse verlieren nur die Hälfte
const FX_TTL = 1.5; // Sekunden, die ein Effekt in battle.fx bleibt
const INTERRUPT_BY_SUB = { marksman: 1, scout: 1, saboteur: 1.5, trapper: 1, grenadier: 0.5 };

/**
 * Konter des Teams pro Angriffsart, mit Quellen für die Anzeige.
 * volley/melee/toxic/blast: Schadensreduktion, chargeBlock: Block gegen Ladeangriffe,
 * interrupt: Unterbrechungskraft, pierce: Anteil Schaden, der Panzerung durchschlägt.
 */
export function teamDefense(members, pierceShare = 0, syn = {}) {
  const d = { volley: 0, melee: 0, toxic: 0, blast: 0, interrupt: 0, pierce: 0, sources: { volley: [], melee: [], toxic: [], blast: [], charge: [], plating: [] } };
  const add = (kind, v, who, key = kind) => { d[kind] += v; d.sources[key].push(who); };
  const has = (c, t) => (c.traits ?? []).includes(t);
  let guards = 0;
  for (const c of members) {
    const who = c.name;
    if (c.classId === 'guardian') {
      const block = guards === 0 ? (c.subclassId === 'colossus' ? 0.55 : 0.45) : 0.15;
      add('melee', block, who);
      add('volley', 0.15, who);
      guards++;
    }
    if (has(c, 'shieldDrone')) d.sources.volley.push(who);
    if (c.subclassId === 'fieldmedic') add('toxic', 0.4, who);
    else if (c.subclassId === 'dronedoc') add('toxic', 0.3, who);
    if (isFlying(c)) add('blast', 1 / Math.max(1, members.length), who);
    const intr = INTERRUPT_BY_SUB[c.subclassId] ?? 0;
    if (intr) add('interrupt', intr, who, 'charge');
    if (PIERCE_CLASSES.includes(c.classId) || has(c, 'sabotage')) d.sources.plating.push(who);
  }
  if (synergyStatus(members).some((x) => x.id === 'xeno' && x.active)) add('toxic', 0.2, 'Schwarmbewusstsein');
  if (syn.blastCut) add('blast', syn.blastCut, 'Kampfläufer');
  // Gemischter Trupp verstärkt alle Konter
  const cm = 1 + (syn.counterMult ?? 0);
  for (const k of Object.keys(COUNTER_CAP)) d[k] = Math.min(COUNTER_CAP[k], d[k] * cm);
  d.interrupt *= 1 + (syn.interruptMult ?? 0);
  if (syn.chargeBlock) d.sources.charge.push('Schildwall');
  d.chargeBlock = 1 - (1 - d.melee / 2) * (1 - (syn.chargeBlock ?? 0));
  d.pierce = Math.min(1, pierceShare + (members.some((c) => has(c, 'sabotage')) ? 0.25 : 0) + (syn.pierce ?? 0));
  if (syn.pierce) d.sources.plating.push('Kampfläufer');
  d.intercept = members.reduce((n, c) => n + (has(c, 'shieldDrone') ? TRAITS.shieldDrone.team.intercept : 0), 0);
  return d;
}

/**
 * Rechnet einen Gegnerangriff gegen das Team aus (ohne Zufall).
 * Ergebnis: dmg (Sofortschaden), raw (ohne Konter), blocked (Anteil abgewehrt),
 * interrupted, evaded (Flieger weichen aus), dot ({ dps, dur } Nachschaden) oder plating (Sekunden).
 */
export function resolveAttack(attackId, enemyAtk, ts) {
  const a = ATTACKS[attackId] ?? ATTACKS.claw;
  const d = ts.defense;
  const raw = enemyAtk * a.power;
  const out = { id: attackId, kind: a.kind, raw, dmg: 0, blocked: 0, interrupted: false, evaded: false, dot: null, plating: 0 };
  if (a.kind === 'plating') {
    out.plating = a.dur ?? 6;
    return out;
  }
  let counter = 0;
  if (a.kind === 'charge') {
    const need = a.interrupt ?? 1;
    if (d.interrupt >= need) {
      out.interrupted = true;
      out.blocked = 1;
      return out;
    }
    // Teilweise gestört: bis zu 50 % weniger, dazu blocken Bollwerke die Hälfte ihres Nahkampfblocks
    counter = 1 - (1 - 0.5 * (d.interrupt / need)) * (1 - d.chargeBlock);
  } else {
    counter = d[a.kind] ?? 0;
    // Abfangdrohnen holen einzelne Geschosse einer Salve vom Himmel
    if (a.kind === 'volley' && d.intercept > 0) {
      const hits = a.hits ?? 3;
      out.intercepted = Math.min(hits, d.intercept);
      counter = Math.min(0.85, 1 - (1 - counter) * (1 - out.intercepted / hits));
    }
  }
  out.evaded = a.kind === 'blast' && counter > 0 && d.sources.blast.length > 0;
  out.blocked = counter;
  out.dmg = raw * (1 - ts.armor) * (1 - counter);
  if (a.dot) out.dot = { dps: (enemyAtk * a.dot.power / a.dot.dur) * (1 - ts.armor) * (1 - counter), dur: a.dot.dur };
  return out;
}

/** Schadensfaktor des Teams gegen einen Gegner (Panzerung, Taumeln). */
export function damageFactor(enemy, ts) {
  let f = 1;
  if (enemy.plating > 0) f *= 1 - PLATING_REDUCTION * (1 - ts.defense.pierce);
  if (enemy.stagger > 0) f *= STAGGER.mult;
  return f;
}

/**
 * Bedrohung eines Angriffsmusters für das Team: Schaden/s im Durchschnitt mit und ohne Konter,
 * plus Bericht pro Angriff für die Boss-Aufklärung.
 */
export function threatReport(attacks, enemyAtk, ts) {
  const noCounter = { ...ts, armor: 0, defense: teamDefense([]) };
  let wind = 0, dmg = 0, raw = 0, platingTime = 0, staggerTime = 0;
  const rows = attacks.map((id) => {
    const a = ATTACKS[id];
    const r = resolveAttack(id, enemyAtk, ts);
    const base = resolveAttack(id, enemyAtk, noCounter);
    wind += a.wind;
    const total = (x) => x.dmg + (x.dot ? x.dot.dps * x.dot.dur : 0);
    dmg += total(r);
    raw += total(base);
    platingTime += r.plating;
    if (r.interrupted) staggerTime += STAGGER.time;
    const countered = a.kind === 'plating' ? ts.defense.pierce >= 0.3 : r.interrupted || r.blocked >= 0.3;
    return { id, attack: a, result: r, countered, reduction: a.kind === 'plating' ? ts.defense.pierce : r.blocked, sources: ts.defense.sources[a.kind] ?? [] };
  });
  // Mittlerer Schadensfaktor des Teams über das Muster
  const platedShare = Math.min(1, platingTime / wind);
  const staggerShare = Math.min(1, staggerTime / wind);
  const dmgFactor = (1 - platedShare * PLATING_REDUCTION * (1 - ts.defense.pierce)) * (1 + staggerShare * (STAGGER.mult - 1));
  // Klingentanz: ausgewichene Treffer
  const dodge = 1 - (ts.dodge ?? 0);
  // Eingraben (Grenzsiedler): im Mittel drei Viertel des vollen Schutzes
  const dug = 1 - (ts.entrench ?? 0) * 0.75;
  return { rows, dps: (dmg / wind) * dodge * dug, rawDps: raw / wind, dmgFactor };
}

// ---------- Welt und Fortschritt ----------

// Balancing (Zielkurve, gemessen mit scripts/balance-sim.mjs): Gebiet 1 ~25 Min., 2 ~40 Min.,
// 3 ~1,5 Std., 4 ~2,5–3 Std., 5 ~4,5 Std. aktiv (Kepler-7 ~10 Std.). Faustregel: Gegner +15 %/Zone verlangen ~2 Level
// pro Zone (LEVEL.exp 1,053); deren Kosten (COST.growth^2) wachsen etwas schneller als die Belohnung
// (+16 %/Zone), deshalb werden Zonen sanft länger statt an einer Wand zu enden.
// Skalierung pro Zone (über alle Gebiete fortlaufend)
export const SCALE = { waves: WAVES_PER_ZONE, hp: 1.15, atk: 1.15, reward: 1.16, regionSteps: [4, 2, 1.15], trashAtk: { start: 16, rise: 3, fade: 40 }, bossHp: 10, bossAtk: 2.5, bossRelief: { hp: 0.8, atk: 0.8 }, bossReward: 60 };

/**
 * Ab dem zweiten Planeten (Gebiet from = 5, Hyperion) wachsen die Gegner langsamer: Dort sind Trupp, Fahrzeuge,
 * Synergien und Meilensteine ausgereizt, jede Zone kostet nur noch Level. Mit +15 %/Zone wurde jedes Hyperion-Gebiet
 * ~2,5x länger als das vorige (Optimierer: 11 h, 24 h, >24 h). Mit zone ~+9,5 % und ohne Gebietssprung wächst die
 * Kampfkraft pro Gebiet ~x6 statt ~x19, das passt zu Kriegsstufe x5 (ungefähr eine Stufe je Hyperion-Gebiet).
 * Zielkurve: docs/progress-curve.md.
 */
export const LATE_SCALE = { from: 5, hp: 1.1, atk: 1.1, regionStep: 1 };

/**
 * Normale Gegner schlagen in den ersten Gebieten härter zu (Faktor start; steigt über die ersten rise Zonen an, damit der Einstieg sanft bleibt, und läuft über fade Zonen auf 1 aus).
 * Grund (Owner-Test 0.9.105): Heilung wuchs schneller als der Gegnerangriff, ab Zone 3 war das Team nie in Gefahr
 * (Heilung 4-5x Gegner-DPS). Bosse und spätere Gebiete bleiben unverändert.
 */
export function trashAtkMult(g) {
  const { start, rise, fade } = SCALE.trashAtk;
  return 1 + (start - 1) * Math.min(1, g / rise) * Math.max(0, 1 - g / fade);
}

/** Zonen-Wachstum der Gegner bis zur g-ten Zone (über alle Gebiete fortlaufend), Leben und Angriff getrennt. */
export function enemyGrowth(g) {
  const early = Math.min(g, LATE_SCALE.from * ZONES_PER_REGION);
  const late = Math.max(0, g - early);
  return { hp: Math.pow(SCALE.hp, early) * Math.pow(LATE_SCALE.hp, late), atk: Math.pow(SCALE.atk, early) * Math.pow(LATE_SCALE.atk, late) };
}

/**
 * Zusätzlicher Faktor auf Gegnerleben/-angriff ab dem n-ten Gebiet. SCALE.regionSteps[i] ist der
 * Sprung beim Wechsel in Gebiet i+2; danach gilt der letzte Wert weiter. Der erste Sprung ist größer,
 * weil zwischen Gebiet 1 und 2 Team, Transporter und Synergien zusammenkommen.
 */
export function regionDifficulty(ordinal) {
  let f = 1;
  const steps = SCALE.regionSteps;
  for (let i = 0; i < ordinal; i++) f *= i + 1 >= LATE_SCALE.from ? LATE_SCALE.regionStep : steps[Math.min(i, steps.length - 1)];
  return f;
}

/**
 * Bosse späterer Gebiete werden relativ etwas leichter: Dort dauert jedes zusätzliche Level länger,
 * sonst wächst die Wartezeit vor dem Boss von Gebiet zu Gebiet (gemessen: 0/1/20/50/90 Min.).
 */
export function bossRelief(ordinal) {
  return { hp: Math.pow(SCALE.bossRelief.hp, ordinal), atk: Math.pow(SCALE.bossRelief.atk, ordinal) };
}

export const zoneKey = (planet, region, index) => `${planet}-${region}-z${index}`;
/** Abschnitt 0-3 einer Zone (Zonen 1-5, 6-10, 11-15, 16-20). */
export const sectionOf = (index) => Math.floor((index - 1) / ZONES_PER_SECTION);

/** Alle Daten einer Zone, berechnet aus Gebiet und Zonennummer. */
export function zoneInfo(planetId, regionId, index) {
  const { planet, region } = findRegion(planetId, regionId);
  const section = sectionOf(index);
  const sec = region.sections[section];
  const type = ENEMY_TYPES[sec.enemy];
  const ord = regionOrdinal(planetId, regionId);
  const g = ord * ZONES_PER_REGION + (index - 1);
  // Jedes neue Gebiet macht einen Sprung (regionStep), damit Gebiete zunehmend länger dauern,
  // obwohl Team, Fahrzeuge und Synergien früh große Einmal-Schübe bringen.
  const step = regionDifficulty(ord);
  const grow = enemyGrowth(g);
  const hp = 60 * grow.hp * step;
  const atk = 3 * grow.atk * step;
  const isBossZone = index === ZONES_PER_REGION;
  return {
    id: zoneKey(planetId, regionId, index),
    key: zoneKey(planetId, regionId, index),
    planet, region, index, section,
    name: sec.name,
    waves: SCALE.waves,
    enemy: { sprite: sec.enemy, name: type.name, icon: type.icon, hp: hp * type.hp, atk: atk * type.atk * trashAtkMult(g), attacks: type.attacks ?? ['claw'] },
    boss: isBossZone
      ? { sprite: region.boss.sprite, name: region.boss.name, icon: region.boss.icon, hp: hp * SCALE.bossHp * bossRelief(ord).hp, atk: atk * SCALE.bossAtk * bossRelief(ord).atk, attacks: region.boss.attacks ?? ['buttStrike', 'chaingun'] }
      : null,
    reward: 5 * Math.pow(SCALE.reward, g),
    bossReward: isBossZone ? Math.round(5 * Math.pow(SCALE.reward, g) * SCALE.bossReward) : 0,
  };
}

export function currentZone(state) {
  const { planet, region, zoneIndex } = state.location;
  return zoneInfo(planet, region, zoneIndex);
}

function spawnEnemy(zone, boss) {
  const e = boss ? zone.boss : zone.enemy;
  return {
    name: e.name, icon: e.icon, sprite: e.sprite, section: zone.section, hp: e.hp, maxHp: e.hp, atk: e.atk, boss,
    attacks: e.attacks, pattern: 0, cast: newCast(e.attacks, 0), hitSeq: 0, lastHit: null, plating: 0, stagger: 0,
  };
}

/** Nächster Angriff aus dem Muster. t läuft bis wind, dann trifft er. */
function newCast(attacks, pattern) {
  const id = attacks[pattern % attacks.length];
  return { id, t: 0, wind: ATTACKS[id]?.wind ?? 1.2 };
}

export function regionCleared(state, planet, region) {
  return !!state.zones[zoneKey(planet, region, ZONES_PER_REGION)]?.cleared;
}

export function ownsGroundVehicle(state) {
  return Object.keys(garage(state).owned).some((id) => VEHICLES[id]?.kind === 'ground');
}

/** Raumfahrt (und damit weitere Planeten) erst nach Abschluss des ganzen Planeten. */
export function planetCleared(state, planetId) {
  const planet = WORLD.find((p) => p.id === planetId);
  return planet.regions.every((r) => regionCleared(state, planetId, r.id));
}

export function spaceUnlocked(state) {
  return planetCleared(state, 'p1');
}

/** Flaggschiff gebaut (fleet.js)? Alte Spielstände, die schon im Krieg sind, haben eins. */
export const hasShip = (state) => !!state.fleet?.ship || !!state.war?.joined;

/** Nächster Planet der Kampagne nach diesem (null = keiner). */
export const nextPlanetOf = (planetId) => WORLD[WORLD.findIndex((p) => p.id === planetId) + 1] ?? null;

/** Warum ein Gebiet gesperrt ist (null = offen). */
export function regionLock(state, planetId, regionId) {
  const { pi, ri } = findRegion(planetId, regionId);
  if (pi === 0 && ri === 0) return null;
  if (ri === 0) {
    const prev = WORLD[pi - 1];
    if (!planetCleared(state, prev.id)) return `Erst ${prev.name} erobern`;
    if (!hasShip(state)) return isFleetMode(state) ? 'Sprungantrieb reparieren (Kreuzer)' : 'Raumschiff nötig (Werft im Lager)';
    return null;
  }
  const prev = WORLD[pi].regions[ri - 1];
  if (!regionCleared(state, planetId, prev.id)) return `Erst Gebietsboss in ${prev.name} besiegen`;
  if (isFleetMode(state)) return hasEscort(state) ? null : 'Begleitschiff nötig (Kreuzer, Hangardeck)';
  if (!ownsGroundVehicle(state)) return 'Bodenfahrzeug nötig (Hangar)';
  return null;
}

export function zoneUnlocked(state, planetId, regionId, index) {
  if (regionLock(state, planetId, regionId)) return false;
  if (index === 1) return true;
  return !!state.zones[zoneKey(planetId, regionId, index - 1)]?.cleared;
}

/** Reisen in eine freigeschaltete Zone. */
export function travel(state, planet, region, index) {
  if (!zoneUnlocked(state, planet, region, index)) return state;
  const s = { ...state, location: { planet, region, zone: `z${index}`, zoneIndex: index } };
  return resetBattle(s);
}

/** Das Gebiet davor, notfalls das letzte des vorigen Planeten ({ planet, region } oder null). */
export function prevRegionOf(planetId, regionId) {
  const { pi, ri } = findRegion(planetId, regionId);
  if (ri > 0) return { planet: planetId, region: WORLD[pi].regions[ri - 1].id };
  if (pi > 0) return { planet: WORLD[pi - 1].id, region: WORLD[pi - 1].regions.at(-1).id };
  return null;
}

/** Das Gebiet nach dem aktuellen auf demselben Planeten (null = Planet zu Ende). */
export function nextRegionOf(planetId, regionId) {
  const { planet, ri } = findRegion(planetId, regionId);
  return planet?.regions[ri + 1] ?? null;
}

/** Günstigstes Bodenfahrzeug, das man gerade kaufen darf. */
export function cheapestGroundVehicle(state) {
  return Object.keys(VEHICLES)
    .filter((id) => VEHICLES[id].kind === 'ground' && vehicleUnlocked(state, id))
    .sort((a, b) => vehicleCost(a, state) - vehicleCost(b, state))[0] ?? null;
}

/**
 * Nächster Schritt nach einem eroberten Gebiet, solange man im Bosszonen-Kampf steht.
 * kind: 'travel' (Fahrzeug vorhanden), 'buy' (Bodenfahrzeug leistbar), 'poor' (zu wenig Credits),
 * 'ship' (Planet erobert, Raumschiff fehlt), 'space' (letzter Planet erobert). null = nichts zu tun.
 * Bei einem neuen Planeten steht dessen Id in planet.
 */
export function nextRegionStep(state) {
  const zone = currentZone(state);
  if (!zone.boss || !zoneProgress(state, zone.key).cleared) return null;
  const { planet, region } = state.location;
  const next = nextRegionOf(planet, region);
  if (!next) {
    const np = nextPlanetOf(planet);
    if (!np) return { kind: 'space', region: null };
    if (!hasShip(state)) return { kind: 'ship', region: np.regions[0], planet: np.id };
    return { kind: 'travel', region: np.regions[0], planet: np.id };
  }
  if (isFleetMode(state)) {
    // Flottenkern: ein Begleitschiff statt Bodenfahrzeug. 'escort' = im Kreuzer-Tab kaufen (Klasse wählen).
    if (hasEscort(state)) return { kind: 'travel', region: next };
    const cost = escortCost(state);
    return { kind: 'escort', region: next, cost, lock: escortLock(state), afford: cost != null && state.credits >= cost };
  }
  if (ownsGroundVehicle(state)) return { kind: 'travel', region: next };
  const vehicle = cheapestGroundVehicle(state);
  if (!vehicle) return null;
  const cost = vehicleCost(vehicle, state);
  return { kind: state.credits >= cost ? 'buy' : 'poor', region: next, vehicle, cost };
}

/** Ins nächste Gebiet: kauft bei Bedarf das günstigste Bodenfahrzeug und reist nach Zone 1. */
export function advanceRegion(state) {
  const step = nextRegionStep(state);
  if (!step || (step.kind !== 'travel' && step.kind !== 'buy' && step.kind !== 'escort')) return state;
  let s = state;
  if (step.kind === 'buy') s = buyVehicle(s, step.vehicle);
  // Flottenkern: ohne Wahl kommt ein Jäger (Standard), die Klasse lässt sich später umrüsten
  if (step.kind === 'escort') s = buyEscort(s, 'fighter');
  const moved = travel(s, step.planet ?? s.location.planet, step.region.id, 1);
  if (moved === s) return state;
  addLog(moved.battle, step.planet ? `🚀 Flug nach ${WORLD.find((p) => p.id === step.planet).name}: ${step.region.name}!` : isFleetMode(s) ? `🛰️ Kurs auf den Orbit über ${step.region.name}!` : `🚙 Aufbruch nach ${step.region.name}!`);
  return moved;
}

export function setAutoAdvance(state, on) {
  return { ...state, autoAdvance: on };
}

// ---------- Auto-Upgrade (Kommando-Skill) ----------
// Mit Schalter an und freigeschaltetem Skill gibt das Spiel Credits über der Rücklage
// automatisch für das günstigste Teammitglied aus. Höchstens perTick Upgrades pro Tick.
export const AUTO_UPGRADE = { reserve: 0.2, perTick: 20 };
export const AUTO_TARGETS = ['both', 'crew', 'vehicles'];

export function setAutoUpgrade(state, on) {
  return { ...state, autoUpgrade: !!on };
}

/** Was Auto-Upgrade hochstuft: Crew, Fahrzeuge oder beides (Standard). */
export const autoUpgradeTarget = (state) => (AUTO_TARGETS.includes(state.autoUpgradeTarget) ? state.autoUpgradeTarget : 'both');
export function setAutoUpgradeTarget(state, target) {
  return AUTO_TARGETS.includes(target) ? { ...state, autoUpgradeTarget: target } : state;
}

/** Einzelne Figuren/Fahrzeuge vom Auto-Upgrade ausnehmen (Liste von IDs in state.autoUpgradeSkip). */
export const autoUpgradeSkipped = (state, id) => (state.autoUpgradeSkip ?? []).includes(id);
export function toggleAutoUpgradeSkip(state, id) {
  const cur = state.autoUpgradeSkip ?? [];
  return { ...state, autoUpgradeSkip: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
}

/** Auto-Upgrade gibt es nur über den Kommando-Skill (nicht schon durch frühe Bosskills). */
export const autoUpgradeUnlocked = (state) => autopilotUnlocked(state);

export function autoUpgrade(state) {
  if (!state.autoUpgrade || !autoUpgradeUnlocked(state)) return state;
  // Vor einem Pflichtkauf (Raumschiff zum nächsten Planeten, Fahrzeug fürs nächste Gebiet) spart Auto-Upgrade:
  // Sonst frisst es jedes Einkommen, und Gelegenheits-/Idle-Spieler warteten bis zu 18 h vor Hyperion.
  const step = nextRegionStep(state);
  if (step && (step.kind === 'ship' || step.kind === 'poor' || (step.kind === 'escort' && !step.afford))) return state;
  if (isFleetMode(state)) return autoUpgradeFleet(state);
  const target = autoUpgradeTarget(state);
  let s = state;
  for (let i = 0; i < AUTO_UPGRADE.perTick; i++) {
    let best = null;
    let bestCost = Infinity;
    if (target !== 'vehicles') {
      for (const c of teamMembers(s)) {
        if (autoUpgradeSkipped(s, c.id)) continue;
        const cost = upgradeCost(c, 1);
        if (cost < bestCost) { best = { kind: 'char', id: c.id }; bestCost = cost; }
      }
    }
    if (target !== 'crew') {
      for (const [id, level] of Object.entries(garage(s).owned)) {
        if (!VEHICLES[id] || level >= VEHICLE_MAX_LEVEL || autoUpgradeSkipped(s, id)) continue;
        const cost = vehicleUpgradeCost(id, level, s);
        if (cost < bestCost) { best = { kind: 'vehicle', id }; bestCost = cost; }
      }
    }
    // Nur ausgeben, wenn danach noch die Rücklage übrig bleibt
    if (!best || bestCost > s.credits * (1 - AUTO_UPGRADE.reserve)) break;
    const next = best.kind === 'char' ? upgrade(s, best.id, 1) : upgradeVehicle(s, best.id);
    if (next === s) break;
    s = next;
  }
  return s;
}

/** Altes Spiel mit Trupp im Zonenkampf (Tests der Trupp-Mechaniken, Balancing-Vergleich). */
export const newCrewGame = (now = Date.now(), start = 'k7') => newGame(now, start, { crew: true });

/** Flottenkern: Geschütze, Rumpf und Begleiter, immer die günstigste Stufe, mit derselben Rücklage. */
function autoUpgradeFleet(state) {
  let s = state;
  for (let i = 0; i < AUTO_UPGRADE.perTick; i++) {
    const best = cheapestUpgrade(s, (kind) => autoUpgradeSkipped(s, kind));
    if (!best || best.cost > s.credits * (1 - AUTO_UPGRADE.reserve)) break;
    const next = withTeamHpScaled(s, upgradePart(s, best.kind, 1));
    if (next.credits === s.credits) break;
    s = next;
  }
  return s;
}

/** Stufe am Kreuzer kaufen und dabei den Rumpf im laufenden Kampf mitwachsen lassen. */
export function upgradeFlagship(state, kind, n = 1) {
  return withTeamHpScaled(state, upgradePart(state, kind, n));
}

/**
 * Neues Spiel. Standard (seit Save-Version 6): Outlander-Kreuzer im Orbit (flagship.js), der Kommandant bleibt als
 * Bodentrupp für Landungen. opts.crew: altes Spiel mit Trupp im Zonenkampf (Tests, Vergleich, Balancing).
 */
export function newGame(now = Date.now(), start = 'k7', opts = {}) {
  const starter = { ...makeCharacter('soldier', 'common', 'Kael', { origin: 'terran', traits: ['leader'] }), commander: true };
  applyStart(start);
  let state = {
    version: SAVE_VERSION,
    credits: 0,
    roster: [starter],
    team: [starter.id],
    location: { planet: 'p1', region: 'r1', zone: 'z1', zoneIndex: 1 },
    zones: {}, // zoneKey -> { kills, cleared }
    autoAdvance: true,
    autoUpgrade: false,
    battle: null,
    stats: { kills: 0, bossKills: 0 },
    vehicles: { owned: {}, active: null },
    war: newWar(),
    command: newCommand(),
    season: newSeasonState(seasonIdAt(now)),
    account: { ...newAccount(), ...joinStamp(seasonIdAt(now), now), start, galaxy: initialGalaxy() },
    lastTick: now,
    ...(opts.crew ? {} : { flagship: newFlagship() }),
  };
  // Kriegsarchiv: Späteinsteiger starten mit dem Kommandopunkte-Sockel der laufenden Saison
  state = applyArchive(state);
  state = { ...state, market: rollMarket(state) };
  return resetBattle(state);
}

export function zoneProgress(state, key = currentZone(state).key) {
  return state.zones[key] ?? { kills: 0, cleared: false };
}

/** Anteil Boss-Leben, den verlorene Schlachten schon gekostet haben (0 bis BOSS_WEAR.max). */
export function bossWear(state, key = currentZone(state).key) {
  return Math.min(BOSS_WEAR.max, state.zones?.[key]?.bossWear ?? 0);
}

export function resetBattle(state, boss = false) {
  const zone = currentZone(state);
  const ts = teamStats(state);
  const enemy = spawnEnemy(zone, boss);
  if (boss) {
    const wear = bossWear(state, zone.key);
    enemy.hp *= 1 - wear;
    enemy.atk *= 1 - wear * BOSS_WEAR.atkShare;
    // Bresche aus einem Vorstoß (Basis-Mission): einmalig weniger Leben, danach verbraucht
    const breach = breachOf(state);
    if (breach > 0) {
      enemy.hp *= 1 - breach;
      enemy.breach = breach;
      state = { ...state, base: { ...state.base, breach: 0 } };
    }
  }
  return {
    ...state,
    battle: {
      enemy,
      teamHp: ts.hp,
      spawnIn: 0,
      recoverIn: 0,
      dot: null,
      log: state.battle?.log ?? [],
      rush: boss && ts.rush ? RUSH.time : 0,
      time: 0,
      fx: [],
    },
  };
}

/** Effekt für die Grafik merken (battle.fx, einige Sekunden sichtbar). */
function pushFx(b, type, amount) {
  b.fx = [...(b.fx ?? []), { type, amount, t: b.time ?? 0 }];
}

function addLog(battle, text) {
  battle.log = [text, ...battle.log].slice(0, 6);
}

/** Simuliert dt Sekunden Kampf. Gibt neuen Zustand und Ereignisse zurück. */
/** Dauerbonus aus abgeschlossenen Tagesaufträgen: +0,5 % Credits je Auftrag, höchstens +20 %. */
export const dailyBonus = (state) => Math.min(0.2, 0.005 * (state.daily?.done ?? 0));

/**
 * Zeitdehnung (Kommando-Upgrade): der Kampf läuft x2/x4 schneller, in Teilschritten der Länge dt.
 * Galaxiekrieg, Markt, Sturmbefehl und Versorgungsabwürfe laufen weiter in echter Zeit
 * (sonst würde die Dehnung den Krieg/PvP beschleunigen und Aktiv-Belohnungen entwerten).
 */
export function tick(state, dt, rng = Math.random) {
  state = autoUpgrade(state);
  const wf = warpFactor(state);
  let r = tickCore(state, dt, dt, rng);
  for (let i = 1; i < wf; i++) {
    const n = tickCore(r.state, dt, 0, rng);
    r = { state: n.state, events: mergeEvents(r.events, n.events) };
  }
  // Gleitender Mittelwert der Kampfeinnahmen (Credits/s, ~15 Min.): Missionen zahlen höchstens einen Anteil davon.
  if (dt > 0) {
    const rate = (r.events.credits ?? 0) / (dt * wf);
    const prev = r.state.incomeAvg ?? rate;
    r.state.incomeAvg = prev + (rate - prev) * Math.min(1, dt / INCOME_AVG_SECONDS);
  }
  return r;
}
export const INCOME_AVG_SECONDS = 900;

/**
 * Wie tick, aber lange Zeitschritte (Ruckler, Tab im Hintergrund, schwacher Akku) werden in kleine
 * Teilschritte zerlegt. Ein Tick besiegt höchstens einen Gegner und wartet beim Spawn einen ganzen Tick,
 * deshalb schrumpfte das Einkommen mit der Schrittlänge (Playtest: 2-s-Schritte = 37 % weniger).
 */
export const MAX_TICK_STEP = 0.25;
export function tickSteps(state, dt, rng = Math.random, maxStep = MAX_TICK_STEP) {
  if (dt <= maxStep) return tick(state, dt, rng);
  const n = Math.ceil(dt / maxStep);
  const step = dt / n;
  let r = tick(state, step, rng);
  for (let i = 1; i < n; i++) {
    const next = tick(r.state, step, rng);
    r = { state: next.state, events: mergeEvents(r.events, next.events) };
  }
  return r;
}

function mergeEvents(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (typeof v === 'number') out[k] = (out[k] ?? 0) + v;
    else if (v === true) out[k] = true;
    else if (out[k] === undefined) out[k] = v;
  }
  return out;
}

function tickCore(state, dt, rdt, rng) {
  const s = { ...state, battle: { ...state.battle, enemy: { ...state.battle.enemy } }, zones: { ...state.zones }, stats: { ...state.stats } };
  const b = s.battle;
  const zone = currentZone(s);
  const events = { kills: 0, credits: 0, bossKilled: false, defeated: false, marketRefreshed: false };
  const rallyOn = (s.rally?.left ?? 0) > 0 && !s.battle.enemy.boss;
  if (s.rally && rdt > 0) s.rally = advanceRally(s.rally, rdt);
  // Statistik: aktive Spielzeit (ohne Offline-Fortschritt) und Rekord-Credits
  if (!s.offline && rdt > 0) s.stats.seconds = (s.stats.seconds ?? 0) + rdt;
  if (s.credits > (s.stats.maxCredits ?? 0)) s.stats.maxCredits = s.credits;
  if (!s.offline && rdt > 0) s.drop = advanceDrop(s.drop, rdt);


  // Galaxiekrieg läuft nebenher (Operationen, KI-Angriffe). Vor teamStats, damit gewonnene
  // oder verlorene Herrschaftsboni sofort in Leben/Schaden zählen (sonst kurz HP über Maximum).
  if (s.war?.joined && rdt > 0) {
    const w = advanceWar(s, rdt, rng);
    s.war = w.state.war;
    s.credits = w.state.credits;
    events.war = w.events;
  }
  // Planetenbasis: Überfälle (echte Zeit, auch offline)
  if (rdt > 0) {
    const r = advanceBase(s, rdt, rng);
    if (r.state !== s) {
      s.base = r.state.base;
      s.credits = r.state.credits;
      s.expeditions = r.state.expeditions;
      s.stats = r.state.stats;
    }
    if (r.raid) {
      events.raid = r.raid;
      addLog(b, r.raid.won ? '🛡️ Überfall auf die Basis abgewehrt' : '🔥 Basis überfallen');
    }
  }
  // Eroberte, schwach besetzte Kampagnenplaneten: Ereignisse greifen an (echte Zeit, auch offline)
  if (rdt > 0) {
    const oe = {};
    const o = advanceOccRaids(s, rdt, rng, oe);
    if (o !== s) { s.occRaid = o.occRaid; s.credits = o.credits; }
    if (oe.occIncoming) events.occIncoming = oe.occIncoming;
    if (oe.occResult) {
      events.occResult = oe.occResult;
      addLog(b, oe.occResult.line);
      // Kriegschronik („Während du weg warst“): Angriffe auf eroberte Planeten gehören dazu
      if (s.war) {
        const war = { ...s.war };
        recordChronicle(war, { kind: oe.occResult.held ? 'occ-held' : 'occ-hit', pid: oe.occResult.pid, name: oe.occResult.name, line: oe.occResult.line });
        s.war = war;
      }
    }
  }
  const ts = teamStats(s);

  // Rekrutierungsmarkt erneuert sich mit der Zeit (auch offline)
  if (s.market) {
    const refreshIn = s.market.refreshIn - rdt;
    if (refreshIn <= 0) {
      s.market = rollMarket(s, rng);
      events.marketRefreshed = true;
    } else {
      s.market = { ...s.market, refreshIn };
    }
  }

  if (ts.atk <= 0) return { state: s, events };
  b.teamHp = Math.min(b.teamHp, ts.hp);
  b.time = (b.time ?? 0) + dt;
  if (b.fx?.length) b.fx = b.fx.filter((f) => b.time - f.t < FX_TTL);
  // Barriere-Kuppel (Schildgenerator): Pool wächst mit, lädt nach einer Pause ohne Treffer nach
  if (ts.barrier > 0) {
    const bar = b.barrier ? { ...b.barrier } : { hp: ts.barrier, max: ts.barrier, idle: 0 };
    bar.max = ts.barrier;
    bar.idle += dt;
    if (bar.idle >= BARRIER.delay) bar.hp = Math.min(bar.max, bar.hp + bar.max * BARRIER.rate * dt);
    bar.hp = Math.min(bar.hp, bar.max);
    b.barrier = bar;
  } else if (b.barrier) {
    b.barrier = null;
  }

  if (b.recoverIn > 0) {
    b.recoverIn = Math.max(0, b.recoverIn - dt);
    b.teamHp = Math.min(ts.hp, b.teamHp + (ts.hp / (RECOVER_TIME * ts.recoverMult)) * dt);
    if (b.recoverIn === 0) {
      b.teamHp = ts.hp;
      b.enemy = spawnEnemy(zone, false);
      b.stimUsed = false;
      if (b.barrier) b.barrier = { ...b.barrier, hp: b.barrier.max };
      if (ts.rush) { b.rush = RUSH.time; pushFx(b, 'rush'); }
    }
    return { state: s, events };
  }

  if (b.spawnIn > 0) {
    b.spawnIn = Math.max(0, b.spawnIn - dt);
    // Zwischen zwei Gegnern verschnauft das Team etwas
    b.teamHp = Math.min(ts.hp, b.teamHp + (ts.heal + ts.hp * BREATHER_REGEN) * dt);
    return { state: s, events };
  }

  const e = b.enemy;
  const rush = b.rush > 0 ? RUSH.mult : 1;
  if (b.rush > 0) b.rush = Math.max(0, b.rush - dt);
  e.age = (e.age ?? 0) + dt;
  // Beim Auftauchen: Minenfeld (Minenraupe) und Landungswelle (Landungsschiff, nur Bosse)
  if (!e.opened) {
    e.opened = true;
    if (ts.mines > 0) {
      const cut = e.maxHp * ts.mines * (e.boss ? MINES.boss : 1);
      e.hp -= cut;
      pushFx(b, 'mine', cut);
      events.mines = (events.mines ?? 0) + cut;
    }
    if (ts.drop > 0 && e.boss) {
      const hit = ts.bossAtk * ts.drop * damageFactor(e, ts);
      e.hp -= hit;
      pushFx(b, 'drop', hit);
      events.drop = (events.drop ?? 0) + hit;
    }
  }
  const ambush = ts.ambush > 0 && e.age < AMBUSH.time ? 1 + ts.ambush : 1;
  const focus = ts.focus > 0 ? 1 + ts.focus * Math.min(FOCUS.cap, e.age) : 1; // Prisma-Panzer: Strahl bündelt sich
  const dividend = ts.dividend > 0 ? 1 + ts.dividend * Math.min(DIVIDEND.max, b.dividend ?? 0) : 1; // Freihändler: Abschüsse zahlen sich aus
  // Grenzsiedler: graben sich im Gefecht ein, schießen aus der Stellung stärker
  if (ts.entrench > 0) {
    const was = b.entrenchT ?? 0;
    b.entrenchT = Math.min(ENTRENCH.time, was + dt);
    if (was < ENTRENCH.time && b.entrenchT >= ENTRENCH.time) pushFx(b, 'entrench', ts.entrench);
  }
  const dug = ts.entrench > 0 ? 1 + ts.entrench * ENTRENCH.fire * Math.min(1, (b.entrenchT ?? 0) / ENTRENCH.time) : 1;
  const dmgF = damageFactor(e, ts) * rush * ambush * focus * dividend * dug;
  // Nervengift (Schattensyndikat): fester Anteil des Lebens, an Panzerung vorbei
  if (ts.venom > 0) {
    const tox = e.maxHp * ts.venom * (e.boss ? VENOM.boss : 1) * dt;
    e.hp -= tox;
    events.venom = (events.venom ?? 0) + tox;
    b.venomIn = (b.venomIn ?? VENOM.fxEvery) - dt;
    if (b.venomIn <= 0) { b.venomIn += VENOM.fxEvery; pushFx(b, 'venom', e.maxHp * ts.venom * (e.boss ? VENOM.boss : 1) * VENOM.fxEvery); }
  }
  // Köderdrohnen laden nach (Drohnenträger)
  if (ts.decoy > 0 && (b.decoys ?? ts.decoy) < ts.decoy) {
    b.decoyIn = (b.decoyIn ?? DECOY.every) - dt;
    if (b.decoyIn <= 0) { b.decoys = (b.decoys ?? 0) + 1; b.decoyIn = DECOY.every; }
  } else b.decoyIn = DECOY.every;
  // Stampfschlag (Stampfer): lässt den Gegner taumeln
  if (ts.stomp > 0) {
    b.stompIn = (b.stompIn ?? STOMP.every) - dt;
    if (b.stompIn <= 0) {
      b.stompIn += STOMP.every;
      e.stagger = Math.max(e.stagger ?? 0, ts.stomp);
      pushFx(b, 'stomp', ts.stomp);
      events.stomp = (events.stomp ?? 0) + 1;
    }
  }
  e.hp -= (e.boss ? ts.bossAtk : ts.atk * (rallyOn ? 1 + RALLY.atk : 1)) * dmgF * dt;
  // Mörserschuss (Belagerungsläufer): schwerer Schlag in festem Takt
  if (ts.shell > 0) {
    b.shellIn = (b.shellIn ?? SHELL.every) - dt;
    if (b.shellIn <= 0) {
      const shot = (e.boss ? ts.bossAtk : ts.atk) * ts.shell * dmgF;
      e.hp -= shot;
      b.shellIn += SHELL.every;
      pushFx(b, 'burst', shot);
      events.shell = (events.shell ?? 0) + shot;
    }
  }
  // Überladung: regelmäßiger Einzelschuss
  if (ts.burst > 0) {
    b.burstIn = (b.burstIn ?? BURST.every) - dt;
    if (b.burstIn <= 0) {
      const shot = ts.burst * dmgF;
      e.hp -= shot;
      b.burstIn += BURST.every;
      pushFx(b, 'burst', shot);
      events.burst = (events.burst ?? 0) + shot;
    }
  }
  e.plating = Math.max(0, (e.plating ?? 0) - dt);
  e.stagger = Math.max(0, (e.stagger ?? 0) - dt);
  // Nachschaden (Gift/Säure)
  let hpLoss = 0;
  if (b.dot?.left > 0) {
    const t = Math.min(dt, b.dot.left);
    hpLoss += b.dot.dps * t;
    b.dot = { ...b.dot, left: b.dot.left - t };
  }
  // Gegner greift nur über sichtbare Angriffe an: ausholen, dann Treffer
  if (e.hp > 0) {
    const attacks = e.attacks ?? ['claw'];
    let cast = e.cast ? { ...e.cast } : newCast(attacks, e.pattern ?? 0);
    // Sabotage: Gegner holen langsamer aus
    cast.t += dt * (1 - ts.slow);
    while (cast.t >= cast.wind) {
      const over = cast.t - cast.wind;
      const hit = resolveAttack(cast.id, e.atk, ts);
      let dmg = hit.dmg;
      // Klingentanz (Aschenorden): fester Takt, jeder n-te Treffer geht ins Leere
      if (ts.dodge > 0 && dmg > 0) {
        b.dodgeAcc = (b.dodgeAcc ?? 0) + ts.dodge;
        if (b.dodgeAcc >= 1) {
          b.dodgeAcc -= 1;
          pushFx(b, 'dodge', dmg);
          events.dodged = (events.dodged ?? 0) + 1;
          // Gegenschlag mit der Glutklinge
          if (ts.riposte > 0) e.hp -= (e.boss ? ts.bossAtk : ts.atk) * ts.riposte * dmgF;
          dmg = 0;
        }
      }
      if (hit.intercepted) pushFx(b, 'intercept', hit.intercepted);
      // Reaktivpanzer (Androiden): Teil des Treffers geht an den Gegner zurück
      if (ts.reflect > 0 && dmg > 0) {
        const back = dmg * ts.reflect;
        e.hp -= back;
        pushFx(b, 'reflect', back);
        events.reflected = (events.reflected ?? 0) + back;
      }
      // Köderdrohne (Drohnenträger): fängt einen ganzen Treffer ab
      if (ts.decoy > 0 && dmg > 0 && (b.decoys ?? ts.decoy) > 0) {
        b.decoys = (b.decoys ?? ts.decoy) - 1;
        pushFx(b, 'decoy', dmg);
        events.decoyed = (events.decoyed ?? 0) + 1;
        dmg = 0;
      }
      // Eingraben (Grenzsiedler): Schutz wächst mit der Zeit im Gefecht
      if (ts.entrench > 0 && dmg > 0) dmg *= 1 - ts.entrench * Math.min(1, (b.entrenchT ?? 0) / ENTRENCH.time);
      // Deckungsfeuer (Schwebe-Artillerie): unter halbem Teamleben weniger Schaden
      if (ts.cover > 0 && dmg > 0 && b.teamHp < ts.hp * COVER.below) {
        pushFx(b, 'cover', dmg * ts.cover);
        events.covered = (events.covered ?? 0) + dmg * ts.cover;
        dmg *= 1 - ts.cover;
      }
      // Barriere schluckt zuerst
      if (b.barrier && dmg > 0) {
        b.barrier.idle = 0;
        const soak = Math.min(b.barrier.hp, dmg);
        if (soak > 0) {
          b.barrier.hp -= soak;
          dmg -= soak;
          pushFx(b, b.barrier.hp <= 0 ? 'barrierBreak' : 'barrier', soak);
        }
      }
      hpLoss += dmg;
      if (hit.dot) b.dot = { dps: Math.max(hit.dot.dps, b.dot?.left > 0 ? b.dot.dps : 0), left: hit.dot.dur };
      if (hit.plating) e.plating = hit.plating;
      if (hit.interrupted) e.stagger = STAGGER.time * ts.staggerMult;
      e.hitSeq = (e.hitSeq ?? 0) + 1;
      e.lastHit = { id: hit.id, kind: hit.kind, dmg: hit.dmg, raw: hit.raw, blocked: hit.blocked, interrupted: hit.interrupted, evaded: hit.evaded };
      events.hits = (events.hits ?? 0) + 1;
      if (e.boss && hit.interrupted) addLog(b, `🎯 ${ATTACKS[hit.id].name} unterbrochen! ${e.name} taumelt.`);
      e.pattern = (e.pattern ?? 0) + 1;
      cast = newCast(attacks, e.pattern);
      cast.t = over;
    }
    e.cast = cast;
  }
  b.teamHp = Math.min(ts.hp, b.teamHp - hpLoss + ts.heal * dt);
  // Jäger-Synergie: angeschlagene Gegner werden exekutiert
  if (ts.execute && e.hp > 0 && e.hp <= e.maxHp * (e.boss ? EXECUTE.boss : EXECUTE.trash)) {
    e.hp = 0;
    pushFx(b, 'execute');
    events.executed = true;
  }
  // Notfall-Stim (Sanitäter-Synergie): einmal pro Gegner den tödlichen Treffer überleben
  if (b.teamHp <= 0 && e.hp > 0 && ts.stim > 0 && !b.stimUsed) {
    b.stimUsed = true;
    b.teamHp = ts.hp * ts.stim;
    pushFx(b, 'stim');
    events.stim = true;
    addLog(b, '💉 Notfall-Stim! Das Team rappelt sich auf.');
  }

  if (b.enemy.hp <= 0) {
    const prog = { ...zoneProgress(s, zone.id) };
    if (b.enemy.boss) {
      const reward = Math.round(zone.bossReward * ts.bossCreditMult);
      prog.cleared = true;
      s.credits += reward;
      events.credits += reward;
      events.bossKilled = true;
      s.stats.bossKills += 1;
      {
        const ord = regionOrdinal(zone.planet.id, zone.region.id);
        const rr = rollRelic(s, relicRng(s.stats.bossKills, ord), ord);
        if (rr.found) {
          const { relics, research } = rr.state;
          s.relics = relics;
          if (research) s.research = research;
          events.relic = rr.found;
          addLog(b, `🏺 Fund: ${rr.found.relic.name}${rr.found.dup ? ` (Stufe ${Math.min(3, rr.found.count)})` : ''}`);
        } else s.relics = rr.state.relics;
      }
      addLog(b, `💀 Gebietsboss besiegt: ${b.enemy.name}! +${reward} Credits`);
      events.regionCleared = true;
    } else {
      let reward = zone.reward * ts.creditMult * (rallyOn ? 1 + RALLY.credits : 1) * (s.offline ? OFFLINE_RATE + offlineBonus(s) : 1);
      // Fangprämie (Jagdbike): jeder 5. Abschuss bringt mehr
      if (ts.hunt > 0) {
        b.huntKills = (b.huntKills ?? 0) + 1;
        if (b.huntKills % HUNT.every === 0) { reward *= 1 + ts.hunt; pushFx(b, 'hunt', reward); events.hunted = (events.hunted ?? 0) + 1; }
      }
      // Dividende (Freihändler): jeder Abschuss stapelt Schaden
      if (ts.dividend > 0 && (b.dividend ?? 0) < DIVIDEND.max) { b.dividend = (b.dividend ?? 0) + 1; pushFx(b, 'dividend', b.dividend); }
      prog.kills += 1;
      b.lossStreak = 0;
      if (b.retreatFrom || b.retreatRegion) b.farmKills = (b.farmKills ?? 0) + 1;
      s.credits += reward;
      events.credits += reward;
      events.kills += 1;
      s.stats.kills += 1;
      // Normale Zonen sind nach allen Wellen erobert
      if (!zone.boss && !prog.cleared && prog.kills >= zone.waves) {
        prog.cleared = true;
        events.zoneCleared = true;
        s.stats.zones = (s.stats.zones ?? 0) + 1;
        addLog(b, `✅ ${zone.name} (Zone ${zone.index}) erobert!`);
      }
    }
    s.zones[zone.key] = prog;
    b.dot = null;
    b.stimUsed = false;
    b.enemy = spawnEnemy(zone, false);
    b.spawnIn = SPAWN_DELAY * ts.spawnMult;
    // Automatisch weiter in die nächste Zone
    if (events.zoneCleared && s.autoAdvance !== false && zone.index < ZONES_PER_REGION) {
      const { planet, region } = s.location;
      const next = zone.index + 1;
      s.location = { planet, region, zone: `z${next}`, zoneIndex: next };
      b.enemy = spawnEnemy(currentZone(s), false);
      events.advanced = true;
    }
    // Nach dem Gebietsboss automatisch ins nächste Gebiet, falls ein Bodenfahrzeug bereitsteht
    if (events.regionCleared && s.autoAdvance !== false) {
      const { planet, region } = s.location;
      const next = nextRegionOf(planet, region);
      if (next && !regionLock(s, planet, next.id)) {
        s.location = { planet, region: next.id, zone: 'z1', zoneIndex: 1 };
        b.enemy = spawnEnemy(currentZone(s), false);
        events.advanced = true;
        addLog(b, `🚙 Weiter nach ${next.name}!`);
      }
      // Planetenwechsel nie automatisch: Flug zum nächsten Planeten startet der Spieler selbst (Weiter-Knopf)
    }
    // Rückzug ins vorige Gebiet: genug gefarmt, neuer Versuch in Zone 1 des schweren Gebiets
    if (!events.advanced && b.retreatRegion && s.autoAdvance !== false && (b.farmKills ?? 0) >= RETREAT.retryKills) {
      const { planet, region } = b.retreatRegion;
      b.retreatRegion = null;
      b.farmKills = 0;
      if (zoneUnlocked(s, planet, region, 1)) {
        s.location = { planet, region, zone: 'z1', zoneIndex: 1 };
        b.enemy = spawnEnemy(currentZone(s), false);
        events.advanced = true;
        addLog(b, '↪️ Neuer Versuch im nächsten Gebiet');
      }
    }
    // Nach einem Rückzug: genug gefarmt, neuer Versuch in der schwereren Zone
    if (!events.advanced && b.retreatFrom && s.autoAdvance !== false && (b.farmKills ?? 0) >= RETREAT.retryKills) {
      const { planet, region } = s.location;
      const target = Math.min(b.retreatFrom, s.location.zoneIndex + 1);
      b.retreatFrom = target < b.retreatFrom ? b.retreatFrom : 0;
      b.farmKills = 0;
      if (zoneUnlocked(s, planet, region, target)) {
        s.location = { planet, region, zone: `z${target}`, zoneIndex: target };
        b.enemy = spawnEnemy(currentZone(s), false);
        events.advanced = true;
        addLog(b, `↪️ Neuer Versuch in Zone ${target}`);
      }
    }
  } else if (b.teamHp <= 0) {
    events.defeated = true;
    addLog(b, b.enemy.boss ? `💥 Gegen ${b.enemy.name} verloren. Rückzug!` : '💥 Team besiegt. Rückzug!');
    if (b.enemy.boss) {
      const prog = { ...zoneProgress(s, zone.key) };
      prog.bossWear = Math.min(BOSS_WEAR.max, (prog.bossWear ?? 0) + BOSS_WEAR.step);
      s.zones[zone.key] = prog;
      events.bossWorn = prog.bossWear;
      addLog(b, `🩸 ${b.enemy.name} ist zermürbt: nächstes Mal −${Math.round(prog.bossWear * 100)} % Leben`);
    }
    b.teamHp = 0;
    b.dot = null;
    b.dividend = 0; // Dividende verfällt
    b.entrenchT = 0; // Stellung aufgegeben
    b.recoverIn = RECOVER_TIME * ts.recoverMult;
    // Artillerie deckt den Rückzug (Mission Feuerleitung): einmal keine Rückzugszeit
    if ((s.base?.retreat ?? 0) > 0) {
      b.recoverIn = 0.4;
      s.base = { ...s.base, retreat: 0 };
      addLog(b, '☄️ Artillerie deckt den Rückzug');
    }
    // Auto-Weiter darf das Team nicht in eine Zone schieben, in der es nichts mehr verdient:
    // nach mehreren Niederlagen ohne Abschuss eine Zone zurück zum Farmen (Softlock-Schutz).
    if (!b.enemy.boss) {
      b.lossStreak = (b.lossStreak ?? 0) + 1;
      const { planet, region, zoneIndex } = s.location;
      if (s.autoAdvance !== false && b.lossStreak >= RETREAT.afterDefeats && zoneIndex > 1) {
        const back = zoneIndex - 1;
        s.location = { planet, region, zone: `z${back}`, zoneIndex: back };
        b.retreatFrom = b.retreatFrom && b.retreatFrom > zoneIndex ? b.retreatFrom : zoneIndex;
        b.lossStreak = 0;
        b.farmKills = 0;
        b.enemy = spawnEnemy(currentZone(s), false);
        events.retreated = true;
        addLog(b, `↩️ Zu stark: Rückzug nach Zone ${back} zum Farmen`);
      } else if (s.autoAdvance !== false && b.lossStreak >= RETREAT.afterDefeats && zoneIndex === 1) {
        // Zone 1 eines Gebiets: zurück ins vorige Gebiet (auch auf den vorigen Planeten), sonst verdient das Team nie wieder etwas
        const prev = prevRegionOf(planet, region);
        if (prev) {
          const back = ZONES_PER_REGION - 1;
          s.location = { planet: prev.planet, region: prev.region, zone: `z${back}`, zoneIndex: back };
          b.retreatRegion = { planet, region };
          b.retreatFrom = 0;
          b.lossStreak = 0;
          b.farmKills = 0;
          b.enemy = spawnEnemy(currentZone(s), false);
          events.retreated = true;
          addLog(b, `↩️ Zu stark: Rückzug ins vorige Gebiet zum Farmen`);
        }
      }
    }
  }
  return { state: s, events };
}

/** Offline-Fortschritt: Simulation in 1-Sekunden-Schritten (nur normale Gegner, OFFLINE_RATE Credits). */
export function simulateOffline(state, seconds, rng = Math.random) {
  const cap = OFFLINE_CAP + offlineBonusHours(state) * 3600;
  const total = Math.min(Math.max(0, Math.floor(seconds)), cap);
  // Ein laufender Sturmbefehl endet beim Verlassen der App
  let s = { ...state, offline: true, rally: state.rally ? { left: 0, cooldown: 0 } : state.rally };
  if (s.battle.enemy.boss) s = resetBattle(s, false);
  const before = { credits: s.credits, kills: s.stats.kills };
  // Gleiche Schrittweite wie online (MAX_TICK_STEP): mit 1-s-Schritten ging pro Schritt höchstens ein
  // Abschuss, das Einkommen lag bei nur ~60 % statt OFFLINE_RATE (Playtest Runde 5).
  const steps = Math.round(total / OFFLINE_STEP);
  let earned = 0; // Einnahmen brutto (Auto-Upgrade gibt offline gleichzeitig aus)
  for (let i = 0; i < steps; i++) {
    const r = tick(s, OFFLINE_STEP, rng);
    s = r.state;
    earned += r.events.credits ?? 0;
    // Offline wird nie ein Boss gekämpft
  }
  delete s.offline;
  return {
    state: s,
    summary: { seconds: total, capped: seconds > cap, credits: s.credits - before.credits, earned, kills: s.stats.kills - before.kills },
  };
}

// ---------- Sturmbefehl (aktive Fähigkeit) ----------

function advanceRally(r, dt) {
  if (r.left > 0) {
    const left = r.left - dt;
    return left > 0 ? { left, cooldown: 0 } : { left: 0, cooldown: Math.max(0, RALLY.cooldown + left) };
  }
  return { left: 0, cooldown: Math.max(0, (r.cooldown ?? 0) - dt) };
}

/** Zustand des Sturmbefehls: ready, active (left Sekunden) oder cooldown (left Sekunden). */
export function rallyStatus(state) {
  const r = state.rally ?? { left: 0, cooldown: 0 };
  if (r.left > 0) return { phase: 'active', left: r.left };
  if (r.cooldown > 0) return { phase: 'cooldown', left: r.cooldown };
  return { phase: 'ready', left: 0 };
}

export function startRally(state) {
  if (rallyStatus(state).phase !== 'ready') return state;
  const s = { ...state, rally: { left: RALLY.duration, cooldown: 0 }, stats: { ...state.stats, rallies: (state.stats?.rallies ?? 0) + 1 } };
  addLog(s.battle = { ...s.battle }, `⚡ Sturmbefehl! +${Math.round(RALLY.atk * 100)} % Schaden, +${Math.round(RALLY.credits * 100)} % Credits`);
  return s;
}

// ---------- Versorgungsabwurf (antippen, nur bei aktivem Spiel) ----------

export const DROP = { every: 240, window: 25, kills: 30 };

function advanceDrop(d, dt) {
  const cur = d ?? { in: DROP.every, left: 0 };
  if (cur.left > 0) {
    const left = cur.left - dt;
    return left > 0 ? { in: 0, left } : { in: DROP.every, left: 0 }; // verpasst: nächster in 4 Min.
  }
  const rest = cur.in - dt;
  return rest > 0 ? { in: rest, left: 0 } : { in: 0, left: DROP.window };
}

export const dropReward = (state) => Math.ceil(DROP.kills * frontierReward(state));
export const dropAvailable = (state) => (state.drop?.left ?? 0) > 0;

export function claimDrop(state) {
  if (!dropAvailable(state)) return state;
  const reward = dropReward(state);
  const s = { ...state, credits: state.credits + reward, drop: { in: DROP.every, left: 0 }, stats: { ...state.stats, drops: (state.stats?.drops ?? 0) + 1 } };
  addLog(s.battle = { ...s.battle }, `📦 Versorgungsabwurf geborgen: +${fmtNum(reward)} Credits`);
  return s;
}
const fmtNum = (n) => Math.round(n).toLocaleString('de-DE');

export function canChallengeBoss(state) {
  const zone = currentZone(state);
  return !!zone.boss && zoneProgress(state, zone.key).kills >= zone.waves && !state.battle.enemy.boss;
}

export function challengeBoss(state) {
  if (!canChallengeBoss(state)) return state;
  const s = resetBattle(state, true);
  addLog(s.battle, `⚔️ Boss-Kampf gegen ${s.battle.enemy.name}!`);
  return s;
}

// ---------- Rekrutierungsmarkt ----------
// Kein Zufallskauf: Der Markt zeigt eine wechselnde Auswahl fertiger Kandidaten
// mit sichtbarer Klasse, Herkunft, Seltenheit und Eigenschaften. Man kauft gezielt.

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length) % arr.length];

function rollRarity(rng) {
  const total = Object.values(RARITIES).reduce((a, r) => a + r.weight, 0);
  let roll = rng() * total;
  for (const [key, r] of Object.entries(RARITIES)) {
    if (roll < r.weight) return key;
    roll -= r.weight;
  }
  return 'common';
}

/** Erzeugt einen Kandidaten. opts.origin / opts.classId erzwingen eine Achse. */
export function generateCandidate(rng = Math.random, opts = {}) {
  const classId = opts.classId ?? pick(Object.keys(CLASSES), rng);
  const origin = opts.origin ?? pick(Object.keys(ORIGINS), rng);
  const rarity = opts.rarity ?? rollRarity(rng);
  const subclassId = opts.subclassId ?? pick(subclassesOf(classId), rng);
  const sub = SUBCLASSES[subclassId];
  // Zufällige Eigenschaften ohne Dopplung mit der Unterklasse (perk / Fliegen)
  const pool = Object.keys(TRAITS).filter((t) => t !== sub.perk && !(sub.flying && TRAITS[t].flying));
  const traits = [];
  while (traits.length < RARITIES[rarity].traits) {
    const t = pick(pool.filter((x) => !traits.includes(x)), rng);
    traits.push(t);
  }
  return makeCharacter(classId, rarity, factionName(origin, subRng(rng())), { origin, traits, subclassId });
}

/** Häufigste Herkunft im Team (für den "passt zum Team"-Kandidaten). */
function teamFocusOrigin(state) {
  const counts = {};
  for (const c of teamMembers(state)) counts[c.origin] = (counts[c.origin] ?? 0) + 1;
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best?.[0];
}

/** Kaderplätze wachsen mit eroberten Gebieten (später auch über Basis/Station). */
export function rosterCapacity(state) {
  const regions = WORLD.reduce((n, p) => n + p.regions.filter((r) => regionCleared(state, p.id, r.id)).length, 0);
  // Quartiere auf der Raumstation: jeder Kreuzer bringt Platz für seine Crew mit (fleet.js FLEET.crew), auch über dem Deckel
  const quarters = (state.fleet?.cruisers?.length ?? 0) * CRUISER_QUARTERS;
  return Math.min(ROSTER.max, ROSTER.base + ROSTER.perRegion * regions + (state.bonusRosterSlots ?? 0)) + quarters;
}
export const CRUISER_QUARTERS = 3;

export const hiresLeft = (state) => MARKET_HIRES - (state.market?.hires ?? 0);
export const marketRerolls = (state) => MARKET_REROLLS + sumTeam(teamMembers(state), 'rerolls');
export const rerollsLeft = (state) => marketRerolls(state) - (state.market?.rerolls ?? 0);

export function rollMarket(state, rng = Math.random) {
  const focus = state.roster?.length ? teamFocusOrigin(state) : undefined;
  const offers = [];
  for (let i = 0; i < MARKET_SIZE; i++) {
    // Der erste Platz passt immer zur Herkunft deines Teams, damit Synergien planbar sind
    offers.push(generateCandidate(rng, i === 0 && focus ? { origin: focus } : {}));
  }
  return { offers, refreshIn: MARKET_REFRESH };
}

/**
 * Credits pro Kill in der vordersten eroberten Zone. Preise hängen daran, damit Anwerbungen und
 * Fahrzeuge im späten Spiel nicht zu Kleinbeträgen werden (kein Credit-Überfluss).
 */
export function frontierReward(state) {
  let g = 0;
  for (const p of WORLD) for (const r of p.regions) {
    const base = regionOrdinal(p.id, r.id) * ZONES_PER_REGION;
    for (let i = ZONES_PER_REGION; i >= 1; i--) {
      if (state.zones?.[zoneKey(p.id, r.id, i)]?.cleared) { g = Math.max(g, base + i - 1); break; }
    }
  }
  return 5 * Math.pow(SCALE.reward, g);
}

// Anwerbung: wächst mit der Kadergröße (früh) und mit dem Fortschritt (später, ~PRICE.kills Kills)
export const PRICE = { hire: 40, hireGrowth: 1.5, kills: 5, reroll: 15, rerollKills: 2 };

export function offerPrice(state, offer) {
  const bySize = PRICE.hire * Math.pow(PRICE.hireGrowth, state.roster.length - 1);
  const discount = Math.min(0.6, marketDiscount(state) + sumTeam(teamMembers(state), 'discount'));
  return Math.ceil(RARITIES[offer.rarity].price * Math.max(bySize, PRICE.kills * frontierReward(state)) * (1 - discount));
}

export function rerollCost(state) {
  const bySize = PRICE.reroll * Math.pow(PRICE.hireGrowth, state.roster.length - 1);
  return Math.ceil(Math.max(bySize, PRICE.rerollKills * frontierReward(state)));
}

/** Warum ein Kandidat gerade nicht angeheuert werden kann (null = geht). */
export function buyBlock(state, index) {
  const offer = state.market?.offers[index];
  if (!offer) return 'Schon rekrutiert';
  if (state.roster.length >= rosterCapacity(state)) return 'Kader voll';
  if (hiresLeft(state) <= 0) return 'Kontingent leer';
  if (state.credits < offerPrice(state, offer)) return 'Zu wenig Credits';
  return null;
}

export function canBuy(state, index) {
  return !buyBlock(state, index);
}

export function buyOffer(state, index) {
  if (!canBuy(state, index)) return state;
  const c = state.market.offers[index];
  const cost = offerPrice(state, c);
  const offers = state.market.offers.map((o, i) => (i === index ? null : o));
  const team = canJoinTeam(state, c) ? [...state.team, c.id] : state.team;
  return withTeamHpScaled(state, {
    ...state,
    credits: state.credits - cost,
    roster: [...state.roster, c],
    team,
    market: { ...state.market, offers, hires: (state.market.hires ?? 0) + 1 },
    lastRecruit: c.id,
    stats: { ...state.stats, hired: (state.stats?.hired ?? 0) + 1 },
  });
}

export function rerollMarket(state, rng = Math.random) {
  const cost = rerollCost(state);
  if (state.credits < cost || rerollsLeft(state) <= 0) return state;
  // Neue Kandidaten, aber Kontingent und Timer der Runde bleiben
  const fresh = rollMarket(state, rng);
  const m = state.market;
  return {
    ...state,
    credits: state.credits - cost,
    market: { ...fresh, refreshIn: m.refreshIn, hires: m.hires ?? 0, rerolls: (m.rerolls ?? 0) + 1 },
  };
}

/** Abfindung beim Entlassen: ein Teil der Upgrade-Kosten kommt zurück. */
export function dismissRefund(c) {
  return Math.floor(investedCredits(c) * DISMISS_REFUND);
}

/** Entlässt ein Crewmitglied, das nicht im Team ist (schafft Platz im Kader). */
export const isAway = (state, charId) => (state.expeditions ?? []).some((e) => e.charId === charId || e.crew?.includes(charId))
  || (state.fleet?.cruisers ?? []).some((k) => k.crew?.includes(charId)); // Kreuzer-Crew (fleet.js)

export function dismiss(state, charId) {
  if (isAway(state, charId) || state.team.includes(charId) || state.roster.length <= 1 || isGarrisoned(state, charId)) return state;
  const c = state.roster.find((x) => x.id === charId);
  if (!c) return state;
  const stats = { ...state.stats, dismissed: (state.stats?.dismissed ?? 0) + 1 };
  // Der frei gewordene Platz darf in dieser Runde wieder besetzt werden: eine Anwerbung kommt zurück.
  // Gegen endloses Würfeln schützen weiter die begrenzten Kandidaten und Neuauswahlen pro Runde.
  const market = state.market ? { ...state.market, hires: Math.max(0, (state.market.hires ?? 0) - 1) } : state.market;
  return { ...state, credits: state.credits + dismissRefund(c), roster: state.roster.filter((x) => x.id !== charId), stats, market };
}

/**
 * Upgradet um n Level. n = 'max' kauft so viele wie bezahlbar.
 * Bei fester Menge wird nur gekauft, wenn alle n bezahlbar sind.
 */
export function upgrade(state, charId, n = 1) {
  const c = state.roster.find((x) => x.id === charId);
  if (!c) return state;
  const count = n === 'max' ? maxUpgrades(c, state.credits) : n;
  if (count < 1) return state;
  const cost = upgradeCost(c, count);
  if (state.credits < cost) return state;
  const roster = state.roster.map((x) => (x.id === charId ? { ...x, level: x.level + count } : x));
  return withTeamHpScaled(state, { ...state, credits: state.credits - cost, roster, stats: { ...state.stats, levels: (state.stats?.levels ?? 0) + count } });
}

/** Einsatzplätze; später erweitern Fahrzeuge diese Werte. */
export function teamSlots(state) {
  const v = activeVehicle(state);
  const extra = v ? VEHICLES[v.id].slots : {};
  return { ground: TEAM_SLOTS.ground + (extra.ground ?? 0), air: TEAM_SLOTS.air + (extra.air ?? 0) };
}

// ---------- Fahrzeuge ----------

export function garage(state) {
  return state.vehicles ?? { owned: {}, active: null };
}

/** Hangar ist nach dem ersten besiegten Boss offen. */
/** Hangar mit Bodenfahrzeugen nach dem Gebietsboss von Gebiet 1. */
export function hangarUnlocked(state) {
  return regionCleared(state, 'p1', 'r1');
}

/** Luftfahrzeuge erst nach Gebiet 3. */
export function vehicleUnlocked(state, id) {
  const v = VEHICLES[id];
  if (!v || !hangarUnlocked(state)) return false;
  return v.kind === 'ground' || regionCleared(state, 'p1', 'r3');
}

export function activeVehicle(state) {
  const g = garage(state);
  if (!g.active || !g.owned[g.active]) return null;
  return { id: g.active, level: g.owned[g.active] };
}

/** Prozent-Boni des aktiven Fahrzeugs; wachsen um 25 % des Grundwerts pro Level. */
export function vehicleBonus(state, v = activeVehicle(state)) {
  if (!v) return {};
  const scale = 1 + 0.25 * (v.level - 1);
  return Object.fromEntries(Object.entries(VEHICLES[v.id].bonus).map(([k, x]) => [k, x * scale]));
}

// ---------- Fahrzeug-Armee ----------
/** Begleitfahrzeuge im Kampf: Plätze = Kreuzer (max 3), jedes gibt 50 % seines Bonus. Kein Zusatzplatz fürs Team. */
export const ARMY_MAX = 3;
export const ARMY_SHARE = 0.5;
export const armySlots = (state) => Math.min(ARMY_MAX, state.fleet?.cruisers?.length ?? 0);

/** Wirksame Armee: gespeicherte Wahl, gekürzt auf freie Exemplare (nicht aktiv, nicht auf Mission) und Plätze. */
export function armyList(state) {
  const g = garage(state);
  const picks = g.army ?? [];
  const used = {};
  const out = [];
  for (const id of picks) {
    if (out.length >= armySlots(state)) break;
    if (!VEHICLES[id] || !g.owned[id] || VEHICLES[id].kind !== 'ground') continue;
    const free = vehicleCount(state, id) - vehiclesOnMission(state, id) - (g.active === id ? 1 : 0) - (used[id] ?? 0);
    if (free <= 0) continue;
    used[id] = (used[id] ?? 0) + 1;
    out.push(id);
  }
  return out;
}

export function armyBonus(state) {
  const total = {};
  for (const id of armyList(state)) {
    const b = vehicleBonus(state, { id, level: garage(state).owned[id] });
    for (const [k, v] of Object.entries(b)) total[k] = (total[k] ?? 0) + v * ARMY_SHARE;
  }
  return total;
}

/** Nächstes Exemplar als Begleiter einteilen (id) bzw. ein Exemplar abziehen. */
export function addToArmy(state, id) {
  const g = garage(state);
  const cur = armyList(state);
  if (cur.length >= armySlots(state) || !VEHICLES[id] || VEHICLES[id].kind !== 'ground') return state;
  const next = [...cur, id];
  if (armyList({ ...state, vehicles: { ...g, army: next } }).length !== next.length) return state;
  return withTeamHpScaled(state, { ...state, vehicles: { ...g, army: next } });
}

export function removeFromArmy(state, id) {
  const g = garage(state);
  const cur = armyList(state);
  const i = cur.lastIndexOf(id);
  if (i < 0) return state;
  return withTeamHpScaled(state, { ...state, vehicles: { ...g, army: cur.filter((_, j) => j !== i) } });
}

/** Preis eines Fahrzeugs. Mit Bauplan (nach einem Invasion zerstört) kostet der Neubau nur einen Teil. */
export function vehicleCost(id, state = null) {
  const base = VEHICLES[id].cost;
  return state?.account?.blueprints?.includes(id) ? Math.ceil(base * SEASON.rebuildCost) : base;
}

export function vehicleUpgradeCost(id, level, state = null) {
  const disc = Math.min(0.9, state?.base?.discount ?? 0); // Pionierkonvoi der Minenraupe
  return Math.ceil(VEHICLES[id].cost * 0.5 * Math.pow(1.6, level - 1) * (1 - disc));
}

/** Kürzt das Team, falls nach einem Fahrzeugwechsel Plätze fehlen (vorne bleibt). */
export function fitTeam(state) {
  let team = [...state.team];
  const fits = (t) => {
    const u = slotUsage({ ...state, team: t });
    return u.ground <= u.slots.ground && u.air <= u.slots.air;
  };
  while (team.length > 1 && !fits(team)) team = team.slice(0, -1);
  return team;
}

/** Wie viele Exemplare eines Fahrzeugs gehören dir (alle teilen sich die Stufe). */
export const vehicleCount = (state, id) => (garage(state).owned[id] ? garage(state).count?.[id] ?? 1 : 0);

/** Mehrere gleiche Fahrzeuge braucht Kreuzer als Träger: höchstens 1 + Kreuzer, bis 4. */
export const VEHICLE_MAX_COPIES = 4;
export const vehicleCopyCap = (state) => Math.min(VEHICLE_MAX_COPIES, 1 + (state.fleet?.cruisers?.length ?? 0));
export const vehicleCopyCost = (id, state) => Math.ceil(vehicleCost(id, state) * 1.5 * vehicleCount(state, id));
export const canBuyCopy = (state, id) => vehicleCount(state, id) >= 1 && vehicleCount(state, id) < vehicleCopyCap(state);

export function buyVehicleCopy(state, id) {
  if (!canBuyCopy(state, id)) return state;
  const cost = vehicleCopyCost(id, state);
  if (state.credits < cost) return state;
  const g = garage(state);
  return { ...state, credits: state.credits - cost, vehicles: { ...g, count: { ...(g.count ?? {}), [id]: vehicleCount(state, id) + 1 } } };
}

/** Exemplare, die gerade auf Mission sind. */
export const vehiclesOnMission = (state, id) => (state.expeditions ?? []).filter((e) => e.vehicle === id).length;

export function buyVehicle(state, id) {
  const g = garage(state);
  if (!VEHICLES[id] || g.owned[id] || !vehicleUnlocked(state, id)) return state;
  const cost = vehicleCost(id, state);
  if (state.credits < cost) return state;
  const vehicles = { owned: { ...g.owned, [id]: 1 }, active: g.active ?? id };
  return withTeamHpScaled(state, { ...state, credits: state.credits - cost, vehicles });
}

export function upgradeVehicle(state, id) {
  const g = garage(state);
  const level = g.owned[id];
  if (!level || level >= VEHICLE_MAX_LEVEL) return state;
  const cost = vehicleUpgradeCost(id, level, state);
  if (state.credits < cost) return state;
  const base = state.base?.discount ? { ...state.base, discount: 0 } : state.base;
  return withTeamHpScaled(state, { ...state, ...(base ? { base } : {}), credits: state.credits - cost, vehicles: { ...g, owned: { ...g.owned, [id]: level + 1 } } });
}

/** Fahrzeug einsetzen (id) oder abziehen (null). */
export function setVehicle(state, id) {
  const g = garage(state);
  if (id !== null && !g.owned[id]) return state;
  if (g.active === id) return state;
  // Fahrzeug auf einer Basis-Mission ist nicht verfügbar
  if (id !== null && vehiclesOnMission(state, id) >= vehicleCount(state, id)) return state;
  const next = { ...state, vehicles: { ...g, active: id } };
  return withTeamHpScaled(state, { ...next, team: fitTeam(next) });
}

/** Belegung: Flieger füllen zuerst den Luftplatz, alle anderen brauchen Bodenplätze. */
export function slotUsage(state, members = teamMembers(state)) {
  const slots = teamSlots(state);
  const flyers = members.filter(isFlying).length;
  const air = Math.min(flyers, slots.air);
  const ground = members.length - air;
  return { ground, air, slots };
}

export function canJoinTeam(state, c) {
  if (state.team.includes(c.id)) return false;
  const u = slotUsage(state, [...teamMembers(state), c]);
  return u.ground <= u.slots.ground && u.air <= u.slots.air;
}

export function toggleTeam(state, charId) {
  let team;
  if (state.team.includes(charId)) {
    if (state.team.length <= 1) return state; // mindestens ein Mitglied
    team = state.team.filter((id) => id !== charId);
  } else {
    const c = state.roster.find((x) => x.id === charId);
    if (!c || !canJoinTeam(state, c) || isGarrisoned(state, charId) || isAway(state, charId)) return state;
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

const ORIGIN_KEYS = Object.keys(ORIGINS);

/** Was ein Spielstand vor dem Flottenkern (Version 5) behält. Alles andere beginnt neu. */
export const MIGRATE_KEEP = ['account', 'command', 'research', 'relics', 'achievements', 'stats', 'daily', 'guide', 'hintsOff', 'autoAdvance', 'autoUpgrade'];

/** Hebt alte Spielstände auf die aktuelle Version. */
export function migrate(s, upTo = SAVE_VERSION) {
  if (s.version === 1) {
    const roster = s.roster.map((c, i) => ({
      ...c,
      origin: c.origin ?? ORIGIN_KEYS[i % ORIGIN_KEYS.length],
      traits: c.traits ?? [CLASS_DEFAULT_TRAIT[c.classId]],
    }));
    s = { ...s, roster, version: 2 };
  }
  if (s.version === 2) {
    // Fraktionen und Unterklassen
    const roster = s.roster.map((c) => {
      const subclassId = c.subclassId ?? subclassesOf(c.classId)[0];
      const perk = SUBCLASSES[subclassId]?.perk;
      let traits = (c.traits ?? []).map((t) => (t === 'nanoHeal' ? 'healDrone' : t));
      if (perk && !traits.includes(perk)) traits = [perk, ...traits];
      return { ...c, subclassId, traits, origin: c.origin === 'colonist' ? 'pirate' : c.origin };
    });
    s = { ...s, roster, version: 3 };
    s = { ...s, market: rollMarket(s) };
  }
  if (s.version === 3) {
    // Zonen 1-20 pro Gebiet: alte Zonen-IDs ('z1') bekommen den vollen Schlüssel
    const loc = s.location ?? {};
    const index = loc.zoneIndex ?? (parseInt(String(loc.zone ?? 'z1').replace(/\D/g, ''), 10) || 1);
    const planet = loc.planet ?? 'p1';
    const region = loc.region ?? 'r1';
    const zones = {};
    for (const [k, v] of Object.entries(s.zones ?? {})) zones[k.includes('-') ? k : zoneKey(planet, region, parseInt(k.slice(1), 10) || 1)] = v;
    s = { ...s, version: 4, zones, autoAdvance: s.autoAdvance ?? true, location: { planet, region, zone: `z${index}`, zoneIndex: index } };
    if (s.battle) s = resetBattle(s);
  }
  if (s.version === 4) {
    // Saison und Konto: bisheriger Fortschritt gehört zur laufenden Saison, nichts geht verloren
    const roster = s.roster.some((c) => c.commander) ? s.roster : s.roster.map((c, i) => (i === 0 ? { ...c, commander: true } : c));
    s = { ...s, roster, version: 5, season: s.season ?? newSeasonState(seasonIdAt(s.lastTick ?? Date.now())), account: s.account ?? newAccount() };
  }
  if (s.version === 5 && upTo >= 6) {
    // Flottenkern (Owner 2026-12-19: Kern umbauen, neuer Spielstand). Der Lauf beginnt neu mit dem Outlander-Kreuzer;
    // ewiger Fortschritt bleibt: Konto (Saisons, Titel, Startwelt, Galaxie), Kommando, Forschung, Relikte, Erfolge,
    // Statistik, Tagesaufträge und gesehene Einführungen.
    const now = s.lastTick ?? Date.now();
    const fresh = newGame(now, s.account?.start ?? 'k7');
    const keep = {};
    for (const k of MIGRATE_KEEP) if (s[k] !== undefined) keep[k] = s[k];
    s = resetBattle({ ...fresh, ...keep, version: 6, season: s.season ?? fresh.season, migratedFrom: 5 });
  }
  return s;
}

export function deserialize(json) {
  try {
    let s = JSON.parse(json);
    if (!s || !Array.isArray(s.roster)) return null;
    s = migrate(s);
    if (s.version !== SAVE_VERSION) return null;
    return s;
  } catch {
    return null;
  }
}
