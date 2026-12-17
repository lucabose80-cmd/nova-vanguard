// OTA-Selbstaktualisierung der APK (Capgo CapacitorUpdater, autoUpdate aus).
// Ablauf: Manifest von der Web-Domain holen, bei neuerem Stand das Bundle laden (SHA-256 prüft das Plugin),
// dann Hinweis "Jetzt laden". Neu geladen wird NUR auf Tipp des Nutzers (nie im Hintergrund, das ließ in Android
// früher den Touch hängen). Im Browser tut dieses Modul nichts: dort kommt der neue Stand mit dem Neuladen der Seite.
/* global __OTA__ */
import { useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';

/** Build-Kennung dieses Web-Stands (vite.config.js). Im Test/Dev gibt es sie nicht. */
export const OTA = typeof __OTA__ !== 'undefined' ? __OTA__ : { id: 'dev', version: '', commit: 'dev', time: '' };

/** Basis-URL der Produktion (Vercel, Branch main), per VITE_OTA_BASE überschreibbar. */
const BASE = (import.meta.env?.VITE_OTA_BASE ?? 'https://nova-vanguard-alpha.vercel.app/').replace(/\/?$/, '/');
const RECHECK_MS = 30 * 60 * 1000;

const RESUME_DEBOUNCE_MS = 5000;

export const otaSupported = () => {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
};

export function formatOtaSize(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function splitOtaVersion(versionId, appVersion) {
  const raw = typeof versionId === 'string' ? versionId.trim() : '';
  const appVer = typeof appVersion === 'string' ? appVersion.trim() : '';
  const tag = (v) => (!v ? '' : /^[vV]\d/.test(v) ? `v${v.slice(1)}` : `v${v}`);
  if (appVer) {
    const sep = raw.startsWith(`${appVer}+`) ? '+' : raw.startsWith(`${appVer}-`) ? '-' : null;
    const buildTag = sep ? raw.slice(appVer.length + 1) : null;
    return {
      primary: tag(appVer),
      buildTag: buildTag && buildTag.length <= 16 ? buildTag : null,
    };
  }
  const sepIdx = raw.includes('+') ? raw.indexOf('+') : raw.indexOf('-');
  if (sepIdx > 0) {
    const base = raw.slice(0, sepIdx);
    const buildTag = raw.slice(sepIdx + 1);
    return {
      primary: tag(base),
      buildTag: buildTag && buildTag.length <= 16 ? buildTag : null,
    };
  }
  return { primary: tag(raw) || raw, buildTag: null };
}

// status: idle | checking | current | downloading | ready | error
let state = {
  status: 'idle',
  version: null,
  appVersion: null,
  size: null,
  bundleId: null,
  applying: false,
  error: null,
  dismissed: false,
  checkedAt: 0,
};
const listeners = new Set();
const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useOta = () => useSyncExternalStore(subscribe, () => state);

const updater = async () => (await import('@capgo/capacitor-updater')).CapacitorUpdater;

/** Neuer, wenn die Kennung abweicht und der Build nicht älter ist (kein Zurückfallen auf alte Stände). */
export function isNewer(manifest, current = OTA) {
  if (!manifest?.id || manifest.id === current.id) return false;
  if (manifest.time && current.time) return Date.parse(manifest.time) > Date.parse(current.time);
  return true;
}

/** Muss beim Start laufen, sonst rollt das Plugin den neuen Stand als fehlerhaft zurück. */
export async function markAppReady() {
  if (!otaSupported()) return;
  try { await (await updater()).notifyAppReady(); } catch { /* Plugin fehlt: ignorieren */ }
}

/** Prüft auf ein Update und lädt es herunter (ohne es zu aktivieren). manual=true zeigt auch "aktuell"/Fehler. */
export async function checkForUpdate({ manual = false } = {}) {
  if (!otaSupported() || ['checking', 'downloading'].includes(state.status)) return state;
  if (state.status === 'ready' && !manual) return state;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (manual) set({ error: 'Keine Internetverbindung' });
    return state;
  }
  set({ status: 'checking', error: null, dismissed: false });
  try {
    const res = await fetch(`${BASE}ota-manifest.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Manifest HTTP ${res.status}`);
    const manifest = await res.json();
    if (!isNewer(manifest)) return set({ status: 'current', checkedAt: Date.now() }), state;
    if (!manifest.bundle || !manifest.sha256) throw new Error('Manifest unvollständig');
    const appVersion = typeof manifest.version === 'string' && manifest.version.trim() ? manifest.version.trim() : null;
    const size = typeof manifest.size === 'number' && Number.isFinite(manifest.size) && manifest.size > 0 ? manifest.size : null;
    set({ status: 'downloading', version: manifest.id, appVersion, size });
    const u = await updater();
    const bundle = await u.download({
      url: new URL(manifest.bundle, BASE).href,
      version: manifest.id,
      checksum: manifest.sha256,
    });
    if (bundle?.id) {
      // Für den nächsten Kaltstart vormerken (kein Reload im Hintergrund, schützt vor hängendem Touch).
      try { await u.next?.({ id: bundle.id }); } catch { /* ignorieren */ }
      try { await u.setMultiDelay?.({ delayConditions: [{ kind: 'kill' }] }); } catch { /* ignorieren */ }
    }
    set({
      status: 'ready',
      bundleId: bundle.id,
      version: manifest.id,
      appVersion,
      size,
      applying: false,
      checkedAt: Date.now(),
    });
  } catch (e) {
    set({ status: 'error', applying: false, error: String(e?.message ?? e), checkedAt: Date.now() });
  }
  return state;
}

/** Nur auf Tipp des Nutzers: aktiviert den geladenen Stand und lädt die App neu. */
export async function applyUpdate() {
  if (state.status !== 'ready' || !state.bundleId || state.applying) return;
  set({ applying: true, error: null });
  try {
    await (await updater()).set({ id: state.bundleId });
  } catch (e) {
    set({ status: 'error', applying: false, error: String(e?.message ?? e) });
  }
}

export const dismissUpdate = () => set({ dismissed: true });

let timer = null;
/** Einmal beim App-Start: bereit melden, prüfen, danach bei Resume/Online und alle 30 Minuten. */
export function startOta() {
  if (!otaSupported() || timer) return () => {};
  let disposed = false;
  let lastResumeCheck = Date.now();
  const handles = [];

  markAppReady();
  checkForUpdate();
  timer = setInterval(() => { if (document.visibilityState === 'visible') checkForUpdate(); }, RECHECK_MS);

  const onOnline = () => {
    if (!disposed) checkForUpdate();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
  }

  import('@capacitor/app')
    .then(({ App }) => {
      if (disposed) return null;
      return App.addListener('resume', () => {
        if (disposed) return;
        const now = Date.now();
        if (now - lastResumeCheck < RESUME_DEBOUNCE_MS) return;
        lastResumeCheck = now;
        markAppReady();
        checkForUpdate();
      });
    })
    .then((handle) => {
      if (!handle) return;
      if (disposed) handle.remove?.().catch(() => {});
      else handles.push(handle);
    })
    .catch(() => {});

  return () => {
    disposed = true;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', onOnline);
    }
    handles.forEach((h) => h?.remove?.().catch(() => {}));
  };
}
