import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  useOta,
  applyUpdate,
  dismissUpdate,
  otaSupported,
  formatOtaSize,
  splitOtaVersion,
} from '../native/ota.js';
import {
  useApkUpdate,
  isNativeAndroid,
  formatApkVersionTag,
  openApkUpdateInBrowser,
  dismissApkUpdateSession,
} from '../native/apkUpdate.js';

function DownloadIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

function RefreshIcon({ spinning }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={spinning ? 'spin' : undefined} aria-hidden="true">
      <path d="M3 12a9 9 0 0 1 15.3-6.4L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.3 6.4L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  );
}

/**
 * Einheitlicher, zentrierter Update-Screen (nur in der APK aktiv).
 * Priorität: 1) APK-Update über App-Hub, 2) bereits heruntergeladenes OTA-Update.
 */
export default function OtaUpdate() {
  const ota = useOta();
  const apk = useApkUpdate();
  const dialogRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  const showApk = isNativeAndroid() && Boolean(apk.update) && !apk.dismissedInSession;
  const showOta = !showApk && otaSupported() && ota.status === 'ready' && !ota.dismissed;
  const activeType = showApk ? 'apk' : showOta ? 'ota' : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!activeType || !dialog) return;

    if (!dialog.open) {
      try {
        dialog.showModal();
      } catch {
        dialog.setAttribute('open', '');
      }
    }

    return () => {
      if (dialog.open) {
        try {
          dialog.close();
        } catch {
          // Schließfehler beim Unmount ignorieren
        }
      }
    };
  }, [activeType]);

  if (!activeType || typeof document === 'undefined') return null;

  const isApk = activeType === 'apk';
  const currentApkLabel = isApk ? formatApkVersionTag(apk.update.currentVersion) : '';
  const latestApkLabel = isApk ? formatApkVersionTag(apk.update.latestVersion) : '';
  const otaVersion = !isApk ? splitOtaVersion(ota.version, ota.appVersion) : null;
  const otaSizeLabel = !isApk ? formatOtaSize(ota.size) : null;

  return createPortal(
    <dialog
      ref={dialogRef}
      className="update-dialog"
      data-blocking-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      closedby="none"
      onCancel={(e) => {
        e.preventDefault();
      }}
      onClose={(e) => {
        e.currentTarget.returnValue = '';
      }}
    >
      <div key={activeType} className="update-dialog-inner">
        <div className="update-dialog-icon">
          {isApk ? <DownloadIcon /> : <RefreshIcon spinning={ota.applying} />}
        </div>

        <h1 id={titleId} className="update-dialog-title">
          {isApk ? 'Neues App-Update verfügbar' : 'Neues App-Update bereit'}
        </h1>

        <div className="update-dialog-version">
          {isApk ? (
            <>
              {(currentApkLabel || latestApkLabel) && (
                <div className="update-dialog-ver-line">
                  {currentApkLabel && latestApkLabel ? (
                    <>
                      <span className="update-dialog-ver-old">{currentApkLabel}</span>
                      <span className="update-dialog-ver-arrow" aria-hidden="true">→</span>
                      <span className="update-dialog-ver-new">{latestApkLabel}</span>
                    </>
                  ) : (
                    <span className="update-dialog-ver-new">{latestApkLabel || currentApkLabel}</span>
                  )}
                </div>
              )}
              <div className="update-dialog-ver-sub">
                {apk.update.sizeLabel
                  ? `${apk.update.sizeLabel} · direkt drüberinstallierbar`
                  : 'Direkt drüberinstallierbar · Spielstand & Login bleiben erhalten'}
              </div>
            </>
          ) : (
            <>
              {otaVersion && (
                <div className="update-dialog-ver-line">
                  <span className="update-dialog-ver-new">{otaVersion.primary}</span>
                  {otaVersion.buildTag && (
                    <span className="update-dialog-ver-tag"> · {otaVersion.buildTag}</span>
                  )}
                </div>
              )}
              <div className="update-dialog-ver-sub">
                {otaSizeLabel
                  ? `${otaSizeLabel} · bereits heruntergeladen`
                  : 'Bereits heruntergeladen · sofort einsatzbereit'}
              </div>
            </>
          )}
        </div>

        <p id={descId} className="update-dialog-desc">
          {isApk
            ? 'Die neue APK-Version ist nötig, um einen reibungslosen Ablauf zu gewährleisten. Lade sie im Browser über App-Hub herunter und installiere sie direkt über die bestehende App – dein Spielstand und dein Login bleiben erhalten.'
            : 'Ein neues App-Update wurde bereits im Hintergrund geladen. Lade die App kurz neu, um die neuesten Verbesserungen direkt zu nutzen – dein Spielstand und dein Login bleiben erhalten.'}
        </p>

        <div className="update-dialog-actions">
          {isApk ? (
            <>
              <button
                type="button"
                autoFocus
                className="btn btn-primary update-dialog-primary"
                onClick={() => openApkUpdateInBrowser(apk.update.updateUrl)}
              >
                Update im Browser laden
              </button>
              <button
                type="button"
                className="btn btn-ghost update-dialog-secondary"
                onClick={dismissApkUpdateSession}
              >
                Später erinnern
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                autoFocus
                disabled={ota.applying}
                className="btn btn-primary update-dialog-primary"
                onClick={applyUpdate}
              >
                {ota.applying ? 'Lädt neu…' : 'Jetzt neu laden'}
              </button>
              <button
                type="button"
                disabled={ota.applying}
                className="btn btn-ghost update-dialog-secondary"
                onClick={dismissUpdate}
              >
                Später erinnern
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>,
    document.body
  );
}
