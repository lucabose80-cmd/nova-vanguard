import * as Sentry from '@sentry/react';
import { APP_VERSION } from './version.js';

/**
 * Absturz- und Fehlermeldungen über Sentry (anonym).
 * - Der DSN ist öffentlich (steht in jedem Bundle), per VITE_SENTRY_DSN überschreibbar.
 *   Leerer DSN oder Dev-Modus: nichts wird gesendet.
 * - Keine personenbezogenen Daten: kein Nutzerobjekt, keine Cookies, keine URL-Parameter,
 *   keine Konsolen-/Klick-Breadcrumbs. Release = App-Version (gilt auch für OTA-Updates).
 * - Tracing gedrosselt (5 %), kein Session Replay.
 */
const DSN =
  import.meta.env?.VITE_SENTRY_DSN ??
  'https://4314139bbc55a4562069f7690442298f@o4512571776172032.ingest.de.sentry.io/4512576855277648';

export const monitoringEnabled = Boolean(DSN) && !import.meta.env?.DEV;

/** Entfernt alles Nutzerbezogene aus einem Ereignis. */
export function scrubEvent(event) {
  if (!event) return event;
  delete event.user;
  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
    if (event.request.url) event.request.url = event.request.url.split(/[?#]/)[0];
  }
  return event;
}

export function initMonitoring() {
  if (!monitoringEnabled) return;
  Sentry.init({
    dsn: DSN,
    release: `nova-vanguard@${APP_VERSION}`,
    environment: typeof location !== 'undefined' && location.hostname === 'localhost' ? 'local' : 'production',
    sendDefaultPii: false,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 0.05,
    beforeSend: scrubEvent,
    beforeSendTransaction: scrubEvent,
    beforeBreadcrumb(b) {
      return b.category === 'console' || b.category?.startsWith('ui.') ? null : b;
    },
    ignoreErrors: ['ResizeObserver loop', 'Non-Error promise rejection captured'],
  });
}

export { Sentry };
