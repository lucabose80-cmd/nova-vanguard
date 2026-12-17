// APK-Update-Prüfung gegen App-Hub (https://app-hub-nu-lemon.vercel.app).
// Prüft beim App-Start, bei Rückkehr aus dem Hintergrund und bei Netz-Wiederherstellung,
// ob auf GitHub (Release-Tag android-latest) eine neuere signierte APK bereitsteht.
// Im Browser tut dieses Modul nichts.
import { useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';

export const APP_HUB_BASE = 'https://app-hub-nu-lemon.vercel.app';
export const APP_ID = 'nova-vanguard';

// Optional: Nur bei nativen Änderungen (z. B. neues Widget/Plugin) auf eine Mindest-Buildnummer prüfen.
// Auf null setzen, um immer auf die neueste APK auf App-Hub zu prüfen.
const REQUIRED_MIN_APK_CODE = null;
const RESUME_DEBOUNCE_MS = 5000;
const FETCH_TIMEOUT_MS = 6000;

export function isNativeAndroid() {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function formatApkVersionTag(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^[vV]\d/.test(trimmed) ? `v${trimmed.slice(1)}` : `v${trimmed}`;
}

export function buildAppHubUpdateUrl(currentVersion, currentCode) {
  const params = new URLSearchParams();
  if (typeof currentVersion === 'string' && currentVersion.trim()) {
    params.set('current', currentVersion.trim());
  }
  if (typeof currentCode === 'number' && Number.isFinite(currentCode) && currentCode > 0) {
    params.set('currentCode', String(currentCode));
  }
  const query = params.toString();
  return `${APP_HUB_BASE}/update/${APP_ID}${query ? `?${query}` : ''}`;
}

export function buildAppHubPageUrl() {
  return `${APP_HUB_BASE}/?app=${APP_ID}`;
}

export async function getInstalledApkInfo() {
  if (!isNativeAndroid()) return null;
  try {
    const { App } = await import('@capacitor/app');
    const info = await App.getInfo();
    const version = typeof info?.version === 'string' ? info.version.trim() : '';
    if (!version) return null;
    const build = info?.build != null ? String(info.build).trim() : '';
    const parsedCode = Number.parseInt(build, 10);
    const buildCode = Number.isFinite(parsedCode) && parsedCode > 0 ? parsedCode : 0;
    return { version, build, buildCode };
  } catch {
    return null;
  }
}

export async function openApkUpdateInBrowser(url) {
  if (typeof url !== 'string') return false;
  const cleanUrl = url.trim();
  if (!/^https?:\/\//i.test(cleanUrl)) return false;

  if (isNativeAndroid()) {
    const plugin = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.NovaWidget : null;
    if (plugin && typeof plugin.openExternalUrl === 'function') {
      try {
        await plugin.openExternalUrl({ url: cleanUrl });
        return true;
      } catch {
        // Fallback auf Browser-Öffnen unten
      }
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const opened =
        typeof window.open === 'function'
          ? window.open(cleanUrl, '_blank', 'noopener,noreferrer')
          : null;
      if (opened) return true;
    } catch {
      // Fallback auf Standort-Wechsel unten
    }
    try {
      window.location.href = cleanUrl;
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

const INITIAL_STATE = {
  status: 'idle', // idle | checking | current | available | error
  update: null,
  installed: null,
  dismissedInSession: false,
  error: null,
  checkedAt: 0,
};

let state = { ...INITIAL_STATE };
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useApkUpdate = () => useSyncExternalStore(subscribe, () => state);

let activeCheck = null;

export async function checkForApkUpdate({ force = false, fetcher, getInfo } = {}) {
  if (!getInfo && !isNativeAndroid()) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (force) set({ error: 'Keine Internetverbindung' });
    return null;
  }
  if (!force && state.dismissedInSession) {
    return state.update;
  }
  if (activeCheck) return activeCheck;

  const run = (async () => {
    if (force) set({ status: 'checking', error: null });
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;

    try {
      const info = await (getInfo ? getInfo() : getInstalledApkInfo());
      if (!info || !info.version) {
        if (force) set({ status: 'current', checkedAt: Date.now() });
        return null;
      }
      set({ installed: info });

      if (REQUIRED_MIN_APK_CODE !== null && info.buildCode >= REQUIRED_MIN_APK_CODE) {
        set({ status: 'current', update: null, error: null, checkedAt: Date.now() });
        return null;
      }

      const params = new URLSearchParams({
        current: info.version,
        ...(info.buildCode > 0 ? { currentCode: String(info.buildCode) } : {}),
      });
      const doFetch = fetcher || fetch;
      const res = await doFetch(`${APP_HUB_BASE}/api/apps/${APP_ID}?${params}`, {
        cache: 'no-store',
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      const needsUpdate =
        REQUIRED_MIN_APK_CODE !== null
          ? info.buildCode < REQUIRED_MIN_APK_CODE
          : data?.updateCheck?.updateAvailable === true;

      if (!needsUpdate) {
        set({ status: 'current', update: null, error: null, checkedAt: Date.now() });
        return null;
      }

      const latestCode =
        typeof data?.versionCode === 'number' && Number.isFinite(data.versionCode)
          ? data.versionCode
          : null;
      const latestVersion =
        typeof data?.latestVersion === 'string' && data.latestVersion.trim()
          ? data.latestVersion.trim()
          : null;
      const versionKey = latestCode ? String(latestCode) : latestVersion || '';

      const update = {
        currentVersion: info.version,
        currentCode: info.buildCode,
        latestVersion,
        latestCode,
        versionKey,
        sizeLabel: typeof data?.sizeLabel === 'string' ? data.sizeLabel : null,
        updateUrl: buildAppHubUpdateUrl(info.version, info.buildCode),
        releaseNotes: typeof data?.releaseNotes === 'string' ? data.releaseNotes : null,
      };
      set({ status: 'available', update, error: null, checkedAt: Date.now() });
      return update;
    } catch (e) {
      if (force) {
        set({ status: 'error', error: String(e?.message ?? e), checkedAt: Date.now() });
      }
      return null;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  })();

  activeCheck = run;
  try {
    return await run;
  } finally {
    if (activeCheck === run) activeCheck = null;
  }
}

export function dismissApkUpdateSession() {
  set({ dismissedInSession: true });
}

export function _resetApkUpdateForTest() {
  state = { ...INITIAL_STATE };
  activeCheck = null;
}

let started = false;

/** Startet automatische APK-Update-Prüfungen (Start, Resume, Online) sowie Back-Button-Schutz bei blockierendem Dialog. */
export function startApkUpdateChecks() {
  if (!isNativeAndroid() || started) return () => {};
  started = true;
  let disposed = false;
  let lastResumeCheck = Date.now();
  const handles = [];

  getInstalledApkInfo().then((info) => {
    if (!disposed && info) set({ installed: info });
  });
  checkForApkUpdate();

  const onOnline = () => {
    if (!disposed) checkForApkUpdate();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
  }

  import('@capacitor/app')
    .then(({ App }) => {
      if (disposed) return null;
      return Promise.all([
        App.addListener('resume', () => {
          if (disposed) return;
          const now = Date.now();
          if (now - lastResumeCheck < RESUME_DEBOUNCE_MS) return;
          lastResumeCheck = now;
          checkForApkUpdate();
        }),
        App.addListener('backButton', ({ canGoBack }) => {
          if (
            typeof document !== 'undefined' &&
            document.querySelector('dialog[open][data-blocking-modal="true"]')
          ) {
            return;
          }
          if (canGoBack) {
            window.history.back();
          } else {
            App.exitApp().catch(() => {});
          }
        }),
      ]);
    })
    .then((added) => {
      if (!added) return;
      if (disposed) {
        added.forEach((h) => h?.remove?.().catch(() => {}));
      } else {
        handles.push(...added);
      }
    })
    .catch(() => {});

  return () => {
    disposed = true;
    started = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', onOnline);
    }
    handles.forEach((h) => h?.remove?.().catch(() => {}));
  };
}
