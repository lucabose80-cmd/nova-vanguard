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

export const otaSupported = () => {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
};

// status: idle | checking | current | downloading | ready | error
let state = { status: 'idle', version: null, bundleId: null, error: null, dismissed: false, checkedAt: 0 };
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
  set({ status: 'checking', error: null, dismissed: false });
  try {
    const res = await fetch(`${BASE}ota-manifest.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Manifest HTTP ${res.status}`);
    const manifest = await res.json();
    if (!isNewer(manifest)) return set({ status: 'current', checkedAt: Date.now() }), state;
    if (!manifest.bundle || !manifest.sha256) throw new Error('Manifest unvollständig');
    set({ status: 'downloading', version: manifest.id });
    const bundle = await (await updater()).download({
      url: new URL(manifest.bundle, BASE).href,
      version: manifest.id,
      checksum: manifest.sha256,
    });
    set({ status: 'ready', bundleId: bundle.id, version: manifest.id, checkedAt: Date.now() });
  } catch (e) {
    set({ status: 'error', error: String(e?.message ?? e), checkedAt: Date.now() });
  }
  return state;
}

/** Nur auf Tipp des Nutzers: aktiviert den geladenen Stand und lädt die App neu. */
export async function applyUpdate() {
  if (state.status !== 'ready' || !state.bundleId) return;
  try { await (await updater()).set({ id: state.bundleId }); } catch (e) { set({ status: 'error', error: String(e?.message ?? e) }); }
}

export const dismissUpdate = () => set({ dismissed: true });

let timer = null;
/** Einmal beim App-Start: bereit melden, prüfen und danach alle 30 Minuten. */
export function startOta() {
  if (!otaSupported() || timer) return;
  markAppReady();
  checkForUpdate();
  timer = setInterval(() => { if (document.visibilityState === 'visible') checkForUpdate(); }, RECHECK_MS);
}
