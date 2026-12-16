import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_VERSION } from '../version.js';
import { onlineEnabled } from './firebaseConfig.js';
import { FLUSH_MS, MIN_FLUSH_GAP_MS, SESSION_GAP_MS, createCollector, dismissNotice, initTelemetryMeta, loadTelemetryMeta, needsNotice, setConsent, shouldSend } from './telemetry.js';

const OBSERVE_MS = 5000;
let api = null;
const fb = () => (api ??= import('./firebase.js'));

/**
 * Anonyme Telemetrie (Opt-out: standardmäßig an, abschaltbar in den Optionen): sammelt lokal, sendet gebündelt
 * (alle 10 Min. und beim Verlassen) nur mit online-Konfiguration und angemeldetem Konto (die Firestore-Regeln
 * verlangen eine Anmeldung, es wird aber keine Konto-ID gespeichert). Ohne Firebase-Konfiguration passiert nichts.
 */
export function useTelemetry(gameRef, user, wide) {
  const [meta0] = useState(() => (onlineEnabled ? initTelemetryMeta() : { consent: 'no' }));
  const [consent, setConsentState] = useState(meta0.consent);
  const [notice, setNotice] = useState(() => needsNotice(meta0));
  const metaRef = useRef(null);
  const colRef = useRef(null);
  const userRef = useRef(user);
  userRef.current = user;
  const lastSent = useRef(0);
  const hiddenAt = useRef(0);

  const start = useCallback(() => {
    metaRef.current = loadTelemetryMeta();
    colRef.current = metaRef.current.consent === 'yes' ? createCollector({ meta: metaRef.current, appVersion: APP_VERSION, wide }) : null;
  }, [wide]);

  const flush = useCallback(async (force = false) => {
    const col = colRef.current;
    const meta = metaRef.current;
    if (!col || !shouldSend(meta, userRef.current, col)) return;
    const now = Date.now();
    if (!force && now - lastSent.current < MIN_FLUSH_GAP_MS) return;
    lastSent.current = now;
    try {
      const doc = JSON.parse(JSON.stringify(col.doc));
      await (await fb()).sendTelemetry(doc);
      col.markSent();
      localStorage.setItem('nova-vanguard-telemetry-v1', JSON.stringify(meta));
    } catch (e) {
      console.warn('[telemetry]', e?.code ?? e);
    }
  }, []);

  useEffect(() => {
    if (!onlineEnabled || consent !== 'yes') return;
    start();
    const persist = () => { try { localStorage.setItem('nova-vanguard-telemetry-v1', JSON.stringify(metaRef.current)); } catch { /* ignore */ } };
    const obs = setInterval(() => {
      const visible = document.visibilityState === 'visible';
      colRef.current?.observe(gameRef.current, { visible });
    }, OBSERVE_MS);
    const send = setInterval(() => document.visibilityState === 'visible' && flush(), FLUSH_MS);
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now();
        colRef.current?.observe(gameRef.current, { visible: true });
        persist();
        flush();
      } else if (hiddenAt.current && Date.now() - hiddenAt.current > SESSION_GAP_MS) {
        start(); // lange Pause: neue Sitzung
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onVis);
    return () => {
      clearInterval(obs);
      clearInterval(send);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onVis);
    };
  }, [consent, gameRef, start, flush]);

  const choose = useCallback((value) => {
    setConsent(value);
    if (value !== 'yes') colRef.current = null;
    setConsentState(value);
  }, []);

  /** Einmaligen Hinweis schließen; die Sammlung bleibt an. */
  const acknowledge = useCallback(() => {
    dismissNotice();
    setNotice(false);
  }, []);

  return {
    /** Telemetrie gibt es nur, wenn Online-Funktionen konfiguriert sind. */
    available: onlineEnabled,
    consent, // 'yes' | 'no' | null
    choose,
    showNotice: notice, // einmaliger Hinweis beim ersten Start
    acknowledge,
  };
}
