import { describe, it, expect } from 'vitest';
import { decideSync, hasProgress, loadMeta, summarize } from './sync.js';
import * as G from '../game/engine.js';

const fresh = G.newGame(1000);
const played = { ...fresh, stats: { kills: 50, bossKills: 0 } };
const base = { uid: 'u1', saveVersion: G.SAVE_VERSION };

describe('decideSync', () => {
  it('lädt beim ersten Login ohne Cloud-Stand den lokalen Stand hoch', () => {
    expect(decideSync({ ...base, meta: { deviceId: 'a' }, cloud: null, local: played })).toBe('upload');
  });

  it('fragt bei lokalem Fortschritt, wenn das Konto schon einen Cloud-Stand hat', () => {
    const cloud = { deviceId: 'b', clientUpdatedAt: 5, saveVersion: G.SAVE_VERSION };
    expect(decideSync({ ...base, meta: { deviceId: 'a' }, cloud, local: played })).toBe('ask');
  });

  it('lädt auf einem frischen Gerät einfach den Cloud-Stand', () => {
    const cloud = { deviceId: 'b', clientUpdatedAt: 5, saveVersion: G.SAVE_VERSION };
    expect(decideSync({ ...base, meta: { deviceId: 'a' }, cloud, local: fresh })).toBe('download');
  });

  it('übernimmt den Stand eines anderen Geräts, das seitdem gespielt hat', () => {
    const meta = { deviceId: 'a', uid: 'u1', lastSyncedAt: 100 };
    const cloud = { deviceId: 'b', clientUpdatedAt: 200, saveVersion: G.SAVE_VERSION };
    expect(decideSync({ ...base, meta, cloud, local: played })).toBe('download');
  });

  it('lädt hoch, wenn der Cloud-Stand von diesem Gerät stammt oder schon bekannt ist', () => {
    const meta = { deviceId: 'a', uid: 'u1', lastSyncedAt: 200 };
    expect(decideSync({ ...base, meta, cloud: { deviceId: 'a', clientUpdatedAt: 300, saveVersion: 3 }, local: played })).toBe('upload');
    expect(decideSync({ ...base, meta, cloud: { deviceId: 'b', clientUpdatedAt: 200, saveVersion: 3 }, local: played })).toBe('upload');
  });

  it('überschreibt nie einen Stand aus einer neueren Spielversion', () => {
    const meta = { deviceId: 'a', uid: 'u1', lastSyncedAt: 200 };
    const cloud = { deviceId: 'a', clientUpdatedAt: 300, saveVersion: G.SAVE_VERSION + 1 };
    expect(decideSync({ ...base, meta, cloud, local: played })).toBe('outdated');
  });
});

describe('Hilfen', () => {
  it('erkennt Fortschritt und fasst zusammen', () => {
    expect(hasProgress(fresh)).toBe(false);
    expect(hasProgress(played)).toBe(true);
    expect(summarize(played)).toMatchObject({ kills: 50, roster: 1 });
  });

  it('vergibt eine feste Geräte-ID', () => {
    const store = new Map();
    const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
    const a = loadMeta(storage);
    expect(a.deviceId).toMatch(/^d-/);
    expect(loadMeta(storage).deviceId).toBe(a.deviceId);
  });
});
