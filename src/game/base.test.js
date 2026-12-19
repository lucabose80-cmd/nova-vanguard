import { describe, it, expect } from 'vitest';
import * as G from './engine.js';
import * as B from './base.js';
import { WORLD, VEHICLES } from './data.js';

const T0 = Date.UTC(2026, 11, 10, 12);
const H = 3600e3;

function clearRegions(s, n) {
  const zones = { ...s.zones };
  const p = WORLD[0];
  for (const r of p.regions.slice(0, n)) for (let i = 1; i <= 20; i++) zones[G.zoneKey(p.id, r.id, i)] = { kills: 999, cleared: true };
  return { ...s, zones };
}
function setup({ regions = 1, bench = 4, vehicles = {} } = {}) {
  let s = clearRegions(G.newCrewGame(T0), regions);
  const extra = Array.from({ length: bench }, (_, i) => ({ ...s.roster[0], id: `b${i}`, name: `B${i}`, commander: false, level: 10 + i }));
  s = { ...s, roster: [...s.roster, ...extra], vehicles: { owned: vehicles, active: null }, lastTick: T0 };
  return s;
}

describe('Planetenbasis', () => {
  it('wächst vom Feldlager über den Außenposten zur Festung', () => {
    expect(B.baseTier(setup({ regions: 0 })).id).toBe('camp');
    expect(B.baseTier(setup({ regions: 1 })).id).toBe('outpost');
    expect(B.baseTier(setup({ regions: WORLD[0].regions.length })).id).toBe('fortress');
    expect(B.missionSlots(setup({ regions: WORLD[0].regions.length }))).toBe(4);
  });

  it('Verteidiger sind freie Figuren; wer auf Mission ist, fehlt', () => {
    let s = setup();
    expect(B.defenders(s).map((c) => c.id)).not.toContain(s.team[0]);
    expect(B.defenders(s)).toHaveLength(4);
    const before = B.raidClash(s).chance;
    s = B.sendMission(s, 'recon', ['b3'], 1, T0);
    expect(B.defenders(s).map((c) => c.id)).not.toContain('b3');
    expect(B.raidClash(s).chance).toBeLessThan(before);
  });

  it('Fahrzeug-Missionen brauchen das Fahrzeug, nehmen es aus dem Trupp und bringen es zurück', () => {
    let s = setup({ vehicles: { transport: 1 } });
    expect(B.missionBlock(s, 'assault', ['b0', 'b1'])).toMatch(/fehlt/);
    s = G.setVehicle(s, 'transport');
    s = B.sendMission(s, 'supply', ['b0', 'b1', 'b2'], 4, T0);
    expect(s.expeditions).toHaveLength(1);
    expect(G.garage(s).active).toBe(null);
    expect(B.missionBlock(s, 'supply', ['b3'])).toMatch(/unterwegs/);
    const reward = s.expeditions[0].reward;
    expect(reward).toBeGreaterThan(B.expReward(s, 'b2', 4) * 1.5);
    expect(reward).toBeLessThan(B.expReward(s, 'b2', 4) * 2.2);
    const n = B.claimExpedition(s, 0, T0 + 4 * H);
    expect(n.credits - s.credits).toBe(reward);
    expect(G.garage(n).active).toBe('transport');
  });

  it('Fahrzeug-Level verkürzt die Mission', () => {
    const a = setup({ vehicles: { walker: 1 } });
    const b = setup({ vehicles: { walker: 6 } });
    expect(B.missionHours(b, 'assault', 4)).toBeLessThan(B.missionHours(a, 'assault', 4));
  });

  it('Vorstoß: Bresche schwächt den nächsten Gebietsboss einmalig', () => {
    let s = setup({ vehicles: { walker: 1 } });
    s = B.sendMission(s, 'assault', ['b0', 'b1'], 4, T0);
    s = B.claimExpedition(s, 0, T0 + 4 * H);
    expect(B.breachOf(s)).toBeCloseTo(B.BREACH.base);
    s = { ...s, location: { planet: 'p1', region: 'r2', zone: 'z20', zoneIndex: 20 } };
    const plain = G.resetBattle({ ...s, base: { ...s.base, breach: 0 } }, true).battle.enemy.hp;
    const hit = G.resetBattle(s, true);
    expect(hit.battle.enemy.hp).toBeCloseTo(plain * (1 - B.BREACH.base));
    expect(B.breachOf(hit)).toBe(0);
  });

  it('Rettung: eine seltene oder epische Figur schließt sich kostenlos an', () => {
    let s = setup({ vehicles: { medevac: 1 } });
    s = B.sendMission(s, 'rescue', ['b0'], 6, T0);
    const credits = s.credits;
    const n = B.claimExpedition(s, 0, T0 + 6 * H, () => 0.99);
    expect(n.roster.length).toBe(s.roster.length + 1);
    expect(n.roster.at(-1).rarity).toBe('rare');
    expect(n.credits).toBe(credits);
  });

  it('Stellungsbau: der nächste Überfall ist schwächer und der Vorteil verbraucht sich', () => {
    let s = setup({ regions: 2, vehicles: { stomper: 1 } });
    s = B.sendMission(s, 'fortify', ['b0', 'b1'], 5, T0);
    s = B.claimExpedition(s, 0, T0 + 5 * H);
    expect(B.getBase(s).fort).toBeCloseTo(B.FORT_CUT);
    expect(B.baseSummary(s).fort).toBeCloseTo(B.FORT_CUT);
    const after = B.resolveRaid(s, () => 0.5).state;
    expect(B.getBase(after).fort).toBe(0);
  });

  it('Zielübung: jede Besatzungsfigur steigt eine Stufe auf', () => {
    let s = setup({ vehicles: { prism: 1 } });
    const lv = (id) => s.roster.find((c) => c.id === id).level;
    const [a, b] = [lv('b0'), lv('b1')];
    s = B.sendMission(s, 'calibrate', ['b0', 'b1'], 3, T0);
    s = B.claimExpedition(s, 0, T0 + 3 * H);
    expect(lv('b0')).toBe(a + 1);
    expect(lv('b1')).toBe(b + 1);
    expect(lv('b2')).toBe(12);
  });

  it('Pionierkonvoi: das nächste Fahrzeug-Upgrade ist günstiger, danach wieder normal', () => {
    let s = setup({ vehicles: { miner: 1 } });
    s = B.sendMission(s, 'sapper', ['b0'], 4, T0);
    s = B.claimExpedition(s, 0, T0 + 4 * H);
    const full = G.vehicleUpgradeCost('miner', 1);
    expect(G.vehicleUpgradeCost('miner', 1, s)).toBe(Math.ceil(full * (1 - B.SAPPER_DISCOUNT)));
    s = { ...s, credits: 1e9 };
    s = G.upgradeVehicle(s, 'miner');
    expect(s.credits).toBe(1e9 - Math.ceil(full * (1 - B.SAPPER_DISCOUNT)));
    expect(G.vehicleUpgradeCost('miner', 2, s)).toBe(G.vehicleUpgradeCost('miner', 2));
  });

  it('Anwerbeflug: zusätzliche Markt-Wechsel', () => {
    let s = setup({ vehicles: { dropship: 1 } });
    s = { ...s, market: { ...(s.market ?? {}), rerolls: 2 } };
    const before = G.rerollsLeft(s);
    s = B.sendMission(s, 'airlift', ['b0'], 6, T0);
    s = B.claimExpedition(s, 0, T0 + 6 * H);
    expect(G.rerollsLeft(s)).toBe(before + B.AIRLIFT_REROLLS);
  });

  it('Kopfgeldjagd: zusätzliche Anwerbungen im Markt', () => {
    let s = setup({ vehicles: { bike: 1 } });
    s = { ...s, market: { ...(s.market ?? {}), hires: 2 } };
    const before = G.hiresLeft(s);
    s = B.sendMission(s, 'bounty', ['b0'], 2, T0);
    s = B.claimExpedition(s, 0, T0 + 2 * H);
    expect(G.hiresLeft(s)).toBe(before + B.BOUNTY_HIRES);
  });

  it('Logistikflug: andere laufende Missionen werden schneller fertig', () => {
    let s = setup({ vehicles: { carrier: 1, walker: 1 }, regions: 2 });
    s = B.sendMission(s, 'assault', ['b1', 'b2'], 4, T0);
    s = B.sendMission(s, 'logistics', ['b0'], 3, T0);
    const left = (st) => B.expStatus(st, T0 + 3 * H).find((e) => e.type === 'assault').left;
    const before = left(s);
    s = B.claimExpedition(s, B.expStatus(s, T0 + 3 * H).find((e) => e.type === 'logistics').index, T0 + 3 * H);
    expect(left(s)).toBe(Math.max(0, before - B.LOGISTICS_HOURS * 3600));
  });

  it('Feuerleitung: nächste Niederlage ohne Rückzugszeit, einmalig', () => {
    let s = setup({ vehicles: { artillery: 1 } });
    s = B.sendMission(s, 'firesupport', ['b0'], 4, T0);
    s = B.claimExpedition(s, 0, T0 + 4 * H);
    expect(B.baseSummary(s).retreat).toBe(1);
  });

  it('Luftschlag: keine Überfälle, solange der Schutz hält', () => {
    let s = setup({ vehicles: { gunship: 1 } });
    s = B.sendMission(s, 'strike', ['b0'], 3, T0);
    s = B.claimExpedition(s, 0, T0 + 3 * H);
    const r = B.advanceBase(s, B.RAID.interval + 1, () => 0);
    expect(r.raid).toBe(null);
  });

  it('Überfälle erst ab Außenposten; verloren plündert nur abholbare Missionsbeute', () => {
    expect(B.advanceBase(setup({ regions: 0 }), B.RAID.interval * 3).raid).toBe(null);
    let s = setup();
    s = B.sendMission(s, 'recon', ['b0'], 1, T0);
    s = B.sendMission(s, 'recon', ['b1'], 8, T0);
    s = { ...s, lastTick: T0 + 2 * H };
    const ready = s.expeditions[0].reward;
    const lost = B.resolveRaid(s, () => 0.999).state; // Würfel: verloren
    expect(lost.expeditions[0].reward).toBe(ready - Math.floor(ready * B.RAID.plunder));
    expect(lost.expeditions[1].reward).toBe(s.expeditions[1].reward);
    const won = B.resolveRaid(s, () => 0).state;
    expect(won.credits).toBeGreaterThan(s.credits);
    expect(won.base.log[0]).toMatch(/abgewehrt/);
  });

  it('ohne Verteidiger ist die Basis wehrlos, die Festung verteidigt besser (längerer Anlauf)', () => {
    const s = setup();
    const empty = { ...s, team: s.roster.map((c) => c.id) };
    expect(B.raidClash(empty).chance).toBe(0);
    const fort = setup({ regions: WORLD[0].regions.length });
    expect(B.raidClash(fort, B.raidPower(s)).chance).toBeGreaterThan(B.raidClash(s, B.raidPower(s)).chance);
  });

  it('Tick löst Überfälle aus (auch offline)', () => {
    const s = setup();
    let r = G.tick({ ...s, base: { ...B.newBase(), raidClock: 0.1 } }, 0.25, () => 0);
    expect(r.events.raid).toBeTruthy();
    expect(r.state.base.raidClock).toBeGreaterThan(B.RAID.interval - 1);
  });

  it('höchstens zwei Credit-Missionen, weitere Plätze bleiben für Sondermissionen', () => {
    let s = setup({ regions: 1, vehicles: { walker: 1 } });
    s = B.sendMission(s, 'recon', ['b0'], 1, T0);
    s = B.sendMission(s, 'recon', ['b1'], 1, T0);
    expect(B.missionBlock(s, 'recon', ['b2'])).toMatch(/Credit/);
    expect(B.missionBlock(s, 'assault', ['b2', 'b3'])).toBe(null);
  });

  it('Wachen lassen sich schon im Feldlager einteilen und gehen vor', () => {
    let s = setup({ regions: 0 });
    s = B.toggleGuard(s, 'b0');
    expect(B.defenders(s)[0].id).toBe('b0');
    expect(B.suggestCrew(s, 'recon')).not.toContain('b0');
    expect(B.toggleGuard(s, s.team[0])).toBe(s);
    for (const id of ['b1', 'b2', 'b3']) s = B.toggleGuard(s, id);
    expect(B.guardIds(s)).toHaveLength(3);
    s = B.toggleGuard(s, 'b0');
    expect(B.guardIds(s)).not.toContain('b0');
  });

  it('keine Figur und kein Fahrzeug doppelt unterwegs', () => {
    let s = setup({ vehicles: { transport: 1 } });
    s = B.sendMission(s, 'supply', ['b0'], 1, T0);
    expect(B.sendMission(s, 'recon', ['b0'], 1, T0)).toBe(s);
    expect(B.sendMission(s, 'supply', ['b1'], 1, T0)).toBe(s);
    expect(G.dismiss(s, 'b0')).toBe(s);
    expect(G.setVehicle(s, 'transport')).toBe(s);
  });
});

describe('Balancing-Altlasten (0.9.102)', () => {
  it('Missionsertrag ist durch das Kampfeinkommen gedeckelt', () => {
    const s = { ...setup({ bench: 2 }), incomeAvg: 10 };
    const hours = 4;
    const opt = B.EXP_OPTIONS.find((o) => o.hours === hours);
    const cap = B.EXP_INCOME_SHARE * 10 * 3600 * hours * opt.mult;
    expect(B.expReward(s, 'b1', hours)).toBeLessThanOrEqual(Math.ceil(cap));
    const free = { ...s, incomeAvg: 1e12 };
    expect(B.expReward(free, 'b1', hours)).toBeGreaterThan(B.expReward(s, 'b1', hours));
  });

  it('Kreuzer-Besatzung zählt nicht zu den Angreifern des Überfalls', () => {
    const s = setup({ regions: WORLD[0].regions.length, bench: 8 });
    const strong = { ...s, roster: s.roster.map((c) => (c.id === 'b7' ? { ...c, level: 300 } : c)) };
    const withCruiser = { ...strong, fleet: { cruisers: [{ id: 'k1', crew: ['b7'] }] } };
    expect(B.raidPower(withCruiser)).toBeLessThan(B.raidPower(strong));
  });
});

describe('Fahrzeuge: Mehrfachbesitz, Basisverteidigung, Auto-Upgrade', () => {
  const withBase = (extra = {}) => ({ ...setup({ regions: 3, vehicles: { walker: 2, transport: 1 } }), ...extra });

  it('nur EIN Fahrzeug verteidigt: Wahl, sonst das stärkste geparkte; aktives gilt nicht', () => {
    const s = withBase();
    expect(B.defenderVehicle(s)).toBe('walker');
    expect(B.vehicleDefense(s)).toBeCloseTo(0.06 + 0.015 * 2, 5);
    const pick = B.setDefenderVehicle(s, 'transport');
    expect(B.defenderVehicle(pick)).toBe('transport');
    expect(B.vehicleDefense(pick)).toBeCloseTo(0.06 + 0.015, 5);
    expect(B.defenderVehicle(B.setDefenderVehicle(pick, 'transport'))).toBe('walker');
    expect(B.defenderVehicle({ ...pick, vehicles: { ...pick.vehicles, active: 'transport' } })).toBe('walker');
    expect(B.vehicleDefense({ ...s, vehicles: { owned: { walker: 30 }, active: null } })).toBe(B.VEHICLE_DEFENSE.max);
  });

  it('Verteidigung erhöht die Abwehrchance', () => {
    const s = withBase();
    const none = { ...s, vehicles: { owned: {}, active: null } };
    expect(B.raidClash(s, 1e6).chance).toBeGreaterThanOrEqual(B.raidClash(none, 1e6).chance);
  });

  it('zweites Exemplar braucht einen Kreuzer und zählt bei Missionen', () => {
    let s = withBase({ credits: 1e12 });
    expect(G.canBuyCopy(s, 'transport')).toBe(false);
    expect(G.buyVehicleCopy(s, 'transport')).toBe(s);
    s = { ...s, fleet: { ...(s.fleet ?? {}), cruisers: [{ id: 'k1', crew: [] }] } };
    expect(G.vehicleCopyCap(s)).toBe(2);
    const s2 = G.buyVehicleCopy(s, 'transport');
    expect(G.vehicleCount(s2, 'transport')).toBe(2);
    expect(G.canBuyCopy(s2, 'transport')).toBe(false);
    const a = B.sendMission(s2, 'supply', ['b0'], 1, T0);
    expect(a.expeditions).toHaveLength(1);
    expect(B.missionBlock(a, 'supply', ['b1'])).toBeNull();
    const b = B.sendMission(a, 'supply', ['b1'], 1, T0);
    expect(B.missionBlock(b, 'supply', ['b2'])).toBeTruthy();
  });

  it('Fahrzeug-Armee: Plätze durch Kreuzer, 50 % Bonus, Exemplare werden nicht doppelt genutzt', () => {
    let s = withBase({ credits: 1e12 });
    expect(G.armySlots(s)).toBe(0);
    expect(G.addToArmy(s, 'walker')).toBe(s);
    s = { ...s, fleet: { ...(s.fleet ?? {}), cruisers: [{ id: 'k1', crew: [] }, { id: 'k2', crew: [] }] } };
    expect(G.armySlots(s)).toBe(2);
    const ids = Object.keys(s.vehicles.owned);
    const other = ids.find((i) => i !== s.vehicles.active && VEHICLES[i].kind === 'ground');
    if (other) {
      const a = G.addToArmy(s, other);
      expect(G.armyList(a)).toEqual([other]);
      expect(G.addToArmy(a, other)).toBe(a); // kein zweites Exemplar
      const key = Object.keys(VEHICLES[other].bonus)[0];
      expect(G.armyBonus(a)[key]).toBeCloseTo(G.vehicleBonus(a, { id: other, level: a.vehicles.owned[other] })[key] * G.ARMY_SHARE);
      expect(G.armyList(G.removeFromArmy(a, other))).toEqual([]);
    }
    // aktives Fahrzeug zweimal: Exemplar kaufen, dann darf eins als Begleiter mit
    const act = 'walker';
    s = { ...s, vehicles: { ...s.vehicles, active: act } };
    const c = G.buyVehicleCopy(s, act);
    expect(G.armyList(G.addToArmy(c, act))).toEqual([act]);
    expect(G.armyList(G.addToArmy(s, act))).toEqual([]);
  });

  it('Auto-Upgrade wählt Ziel Crew, Fahrzeuge oder beides', () => {
    const base = { ...withBase(), command: { points: 10, skills: { autopilot: 1 } }, autoUpgrade: true, credits: 1e9 };
    const veh = G.autoUpgrade(G.setAutoUpgradeTarget(base, 'vehicles'));
    expect(veh.roster[0].level).toBe(base.roster[0].level);
    expect(veh.vehicles.owned.walker).toBeGreaterThan(2);
    const crew = G.autoUpgrade(G.setAutoUpgradeTarget(base, 'crew'));
    expect(crew.vehicles.owned.walker).toBe(2);
    expect(G.setAutoUpgradeTarget(base, 'x')).toBe(base);
  });
});

describe('Auto-Upgrade: Ausnahmen', () => {
  it('übersprungene Fahrzeuge werden nicht aufgerüstet', () => {
    const s0 = { ...setup({ regions: 3, vehicles: { walker: 2, transport: 2 } }), command: { points: 10, skills: { autopilot: 1 } }, autoUpgrade: true, autoUpgradeTarget: 'vehicles', credits: 1e9 };
    const s = G.toggleAutoUpgradeSkip(s0, 'walker');
    expect(G.autoUpgradeSkipped(s, 'walker')).toBe(true);
    const n = G.autoUpgrade(s);
    expect(n.vehicles.owned.walker).toBe(2);
    expect(n.vehicles.owned.transport).toBeGreaterThan(2);
    expect(G.autoUpgradeSkipped(G.toggleAutoUpgradeSkip(s, 'walker'), 'walker')).toBe(false);
  });
});
