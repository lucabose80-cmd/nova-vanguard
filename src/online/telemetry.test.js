import { describe, it, expect } from 'vitest';
import * as G from '../game/engine.js';
import { createCollector, dismissNotice, frontierOf, initTelemetryMeta, needsNotice, setConsent, loadTelemetryMeta, shouldSend, teamSignature } from './telemetry.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const mk = (now = 0) => createCollector({ meta: { cid: 'c1', first: 0, active: 0, frontier: 0 }, appVersion: 't', now });

describe('Telemetrie-Zustimmung', () => {
  it('speichert nichts ohne Zustimmung und löscht die Kennung beim Widerruf', () => {
    const st = mem();
    expect(loadTelemetryMeta(st).consent).toBe(null);
    const yes = setConsent('yes', 1000, st);
    expect(yes.cid).toBeTruthy();
    expect(setConsent('no', 2000, st)).toEqual({ consent: 'no' });
    expect(loadTelemetryMeta(st).cid).toBeUndefined();
  });
  it('ist standardmäßig an (Opt-out) und zeigt den Hinweis genau einmal', () => {
    const st = mem();
    const m = initTelemetryMeta(1000, st);
    expect(m.consent).toBe('yes');
    expect(m.cid).toBeTruthy();
    expect(needsNotice(m)).toBe(true);
    expect(needsNotice(dismissNotice(st))).toBe(false);
    // zweiter Start: nichts Neues, Kennung bleibt
    const again = initTelemetryMeta(2000, st);
    expect(again.cid).toBe(m.cid);
    expect(needsNotice(again)).toBe(false);
  });
  it('respektiert ein Ausschalten und bestehende Zustimmungen ohne Hinweis', () => {
    const off = mem();
    setConsent('no', 1000, off);
    expect(initTelemetryMeta(2000, off).consent).toBe('no');
    const old = mem();
    old.setItem('nova-vanguard-telemetry-v1', JSON.stringify({ consent: 'yes', cid: 'alt', first: 1 }));
    const m = initTelemetryMeta(3000, old);
    expect(m.cid).toBe('alt');
    expect(needsNotice(m)).toBe(false);
  });
  it('sendet nur mit Zustimmung, Anmeldung und Daten', () => {
    const c = mk();
    c.doc.activeSec = 10;
    expect(shouldSend({ consent: 'yes', cid: 'x' }, { uid: 'u' }, c)).toBe(true);
    expect(shouldSend({ consent: 'no' }, { uid: 'u' }, c)).toBe(false);
    expect(shouldSend({ consent: 'yes', cid: 'x' }, null, c)).toBe(false);
  });
});

describe('Collector', () => {
  it('zählt Zuwächse, Zonen-Meilensteine und Funktionen', () => {
    const c = mk(0);
    let s = G.newGame(0);
    c.observe(s, { now: 1000 });
    const key = G.zoneKey('p1', 'r1', 1);
    s = { ...s, stats: { ...s.stats, kills: 12, rallies: 1 }, zones: { [key]: { kills: 5, cleared: true } }, autoUpgrade: true };
    c.observe(s, { now: 6000 });
    expect(c.doc.counters.kills).toBe(12);
    expect(c.doc.counters.rallies).toBe(1);
    expect(c.doc.features.autoUpgradeOn).toBe(1);
    expect(c.doc.milestones).toEqual([{ n: 1, t: 6, a: 6 }]);
    expect(c.doc.activeSec).toBe(6);
    expect(frontierOf(s)).toBe(1);
  });
  it('zählt verlorene Bosskämpfe über die Zermürbung', () => {
    const c = mk(0);
    const key = G.zoneKey('p1', 'r1', 20);
    let s = G.newGame(0);
    c.observe(s, { now: 1000 });
    s = { ...s, zones: { [key]: { kills: 9, bossWear: 0.1 } } };
    c.observe(s, { now: 6000 });
    s = { ...s, zones: { [key]: { kills: 9, bossWear: 0.2 } } };
    c.observe(s, { now: 11000 });
    expect(c.doc.bossLosses[key]).toBe(2);
  });
  it('ignoriert Sprünge nach langer Pause (Offline-Berechnung)', () => {
    const c = mk(0);
    let s = G.newGame(0);
    c.observe(s, { now: 1000 });
    s = { ...s, stats: { ...s.stats, kills: 5000 } };
    c.observe(s, { now: 1000 + 3600e3 });
    expect(c.doc.counters.kills).toBeUndefined();
  });
  it('enthält keine Namen oder Konto-Daten', () => {
    const c = mk(0);
    c.observe(G.newGame(0), { now: 1000 });
    const json = JSON.stringify(c.doc);
    expect(json).not.toMatch(/Kael|@|uid/);
    expect(teamSignature(G.newGame(0))).toEqual(['terran:soldier:' + G.newGame(0).roster[0].subclassId]);
  });
});

describe('Saison-Telemetrie', () => {
  it('liefert nur Zahlen und beendete Saisons ohne Namen', async () => {
    const { seasonSnapshot } = await import('./telemetry.js');
    const S = await import('../game/season.js');
    let g = G.newGame(Date.now());
    g = S.devPurgeNow(S.devAddPoints(g, 300));
    const snap = seasonSnapshot(g);
    expect(snap.id).toBe(2);
    expect(snap.last).toMatchObject({ id: 1, points: 300, tier: 1 });
    expect(JSON.stringify(snap)).not.toMatch(/Kael/);
    const c = mk(0);
    c.observe(g, { now: 1000 });
    expect(c.doc.end.season.id).toBe(2);
    expect(S.getSeason(g).stats.waves).toBe(0);
  });
});
