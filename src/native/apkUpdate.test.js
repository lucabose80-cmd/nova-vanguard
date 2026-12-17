import { describe, it, expect, beforeEach } from 'vitest';
import {
  APP_HUB_BASE,
  APP_ID,
  formatApkVersionTag,
  buildAppHubUpdateUrl,
  buildAppHubPageUrl,
  checkForApkUpdate,
  dismissApkUpdateSession,
  _resetApkUpdateForTest,
} from './apkUpdate.js';
import { formatOtaSize, splitOtaVersion } from './ota.js';

describe('apkUpdate helpers', () => {
  beforeEach(() => {
    _resetApkUpdateForTest();
  });

  it('normalizes version tags cleanly', () => {
    expect(formatApkVersionTag('0.9.158')).toBe('v0.9.158');
    expect(formatApkVersionTag('v0.9.158')).toBe('v0.9.158');
    expect(formatApkVersionTag('V1.2.3')).toBe('v1.2.3');
    expect(formatApkVersionTag('')).toBe('');
    expect(formatApkVersionTag(null)).toBe('');
  });

  it('builds App-Hub update and portal URLs', () => {
    expect(buildAppHubPageUrl()).toBe(`${APP_HUB_BASE}/?app=${APP_ID}`);
    expect(buildAppHubUpdateUrl('0.9.157', 101)).toBe(
      `${APP_HUB_BASE}/update/${APP_ID}?current=0.9.157&currentCode=101`,
    );
    expect(buildAppHubUpdateUrl()).toBe(`${APP_HUB_BASE}/update/${APP_ID}`);
  });

  it('returns update info when App-Hub reports updateAvailable=true', async () => {
    let seenUrl = '';
    const update = await checkForApkUpdate({
      getInfo: async () => ({ version: '0.9.157', build: '101', buildCode: 101 }),
      fetcher: async (url) => {
        seenUrl = url;
        return {
          ok: true,
          json: async () => ({
            latestVersion: 'v0.9.158',
            versionCode: 102,
            sizeLabel: '9,4 MB',
            releaseNotes: 'Neuer Build',
            updateCheck: { updateAvailable: true },
          }),
        };
      },
    });

    expect(seenUrl).toBe(`${APP_HUB_BASE}/api/apps/${APP_ID}?current=0.9.157&currentCode=101`);
    expect(update).toEqual({
      currentVersion: '0.9.157',
      currentCode: 101,
      latestVersion: 'v0.9.158',
      latestCode: 102,
      versionKey: '102',
      sizeLabel: '9,4 MB',
      updateUrl: `${APP_HUB_BASE}/update/${APP_ID}?current=0.9.157&currentCode=101`,
      releaseNotes: 'Neuer Build',
    });
  });

  it('returns null when already on latest APK version', async () => {
    const update = await checkForApkUpdate({
      getInfo: async () => ({ version: '0.9.158', build: '102', buildCode: 102 }),
      fetcher: async () => ({
        ok: true,
        json: async () => ({
          latestVersion: 'v0.9.158',
          versionCode: 102,
          updateCheck: { updateAvailable: false },
        }),
      }),
    });

    expect(update).toBeNull();
  });

  it('handles HTTP errors without throwing', async () => {
    const update = await checkForApkUpdate({
      force: true,
      getInfo: async () => ({ version: '0.9.157', build: '101', buildCode: 101 }),
      fetcher: async () => ({ ok: false, status: 503 }),
    });

    expect(update).toBeNull();
  });

  it('skips automatic network checks after session dismissal, but allows forced check', async () => {
    let calls = 0;
    const mockArgs = {
      getInfo: async () => ({ version: '0.9.157', build: '101', buildCode: 101 }),
      fetcher: async () => {
        calls += 1;
        return {
          ok: true,
          json: async () => ({
            latestVersion: 'v0.9.158',
            versionCode: 102,
            updateCheck: { updateAvailable: true },
          }),
        };
      },
    };

    const first = await checkForApkUpdate(mockArgs);
    expect(first?.latestVersion).toBe('v0.9.158');
    expect(calls).toBe(1);

    dismissApkUpdateSession();
    const cached = await checkForApkUpdate(mockArgs);
    expect(cached?.latestVersion).toBe('v0.9.158');
    expect(calls).toBe(1);

    const forced = await checkForApkUpdate({ ...mockArgs, force: true });
    expect(forced?.latestVersion).toBe('v0.9.158');
    expect(calls).toBe(2);
  });
});

describe('ota formatting helpers', () => {
  it('formats OTA bundle sizes in German units', () => {
    expect(formatOtaSize(0)).toBeNull();
    expect(formatOtaSize(null)).toBeNull();
    expect(formatOtaSize(512 * 1024)).toBe('512 KB');
    expect(formatOtaSize(2.5 * 1024 * 1024)).toBe('2,5 MB');
  });

  it('splits Vite __OTA__ identifiers cleanly', () => {
    expect(splitOtaVersion('0.9.158+abc1234', '0.9.158')).toEqual({
      primary: 'v0.9.158',
      buildTag: 'abc1234',
    });
    expect(splitOtaVersion('0.9.158+abc1234')).toEqual({
      primary: 'v0.9.158',
      buildTag: 'abc1234',
    });
    expect(splitOtaVersion('0.9.158')).toEqual({
      primary: 'v0.9.158',
      buildTag: null,
    });
  });
});
