import { useCallback, useEffect, useRef, useState } from 'react';
import { SAVE_VERSION, serialize, deserialize } from '../game/engine.js';
import { APP_VERSION } from '../version.js';
import { onlineEnabled } from './firebaseConfig.js';
import { pollAlerts, showLocal, sendAttackAlert } from './alerts.js';
import { startPush, stopPush } from '../native/push.js';
import { decideSync, loadMeta, saveMeta, summarize } from './sync.js';

const PUSH_INTERVAL = 60_000; // Cloud-Speicherung, solange das Spiel sichtbar ist

let api = null;
const fb = () => (api ??= import('./firebase.js'));

/**
 * Online-Spielstand: Anmeldung, Abgleich und regelmäßiges Speichern in Firestore.
 * @param {object} gameRef     Ref auf den aktuellen Spielstand
 * @param {(state) => void} applyState  übernimmt einen geladenen Stand ins Spiel
 */
export function useCloudSync(gameRef, applyState) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(onlineEnabled ? 'loading' : 'off');
  const [error, setError] = useState(null);
  const [lastSync, setLastSync] = useState(null);
  const [choice, setChoice] = useState(null); // { cloudState, cloud, local }
  const metaRef = useRef(null);
  const userRef = useRef(null);
  const busyRef = useRef(false);
  const blockedRef = useRef(false); // Auswahl offen oder neuere Spielversion in der Cloud
  const applyRef = useRef(applyState);
  applyRef.current = applyState;

  const meta = () => (metaRef.current ??= loadMeta());
  const remember = (patch) => {
    metaRef.current = { ...meta(), ...patch };
    saveMeta(metaRef.current);
  };

  const fail = (e) => {
    console.warn('[cloud]', e);
    setError(e?.code ?? e?.message ?? String(e));
    setStatus('error');
  };

  const adopt = useCallback((cloud, uid) => {
    const state = deserialize(cloud.data);
    if (!state) throw new Error('Cloud-Spielstand ist beschädigt');
    applyRef.current(state);
    remember({ uid, lastSyncedAt: cloud.clientUpdatedAt ?? Date.now() });
    setLastSync(Date.now());
    setStatus('synced');
  }, []);

  const handleForeign = useCallback(
    (cloud, uid) => {
      if ((cloud.saveVersion ?? 0) > SAVE_VERSION) {
        blockedRef.current = true;
        setStatus('outdated');
        return;
      }
      adopt(cloud, uid);
    },
    [adopt],
  );

  const push = useCallback(async () => {
    const u = userRef.current;
    if (!u || blockedRef.current || busyRef.current) return;
    busyRef.current = true;
    try {
      const state = gameRef.current;
      const m = meta();
      const res = await (await fb()).pushCloud(u.uid, {
        data: serialize(state),
        saveVersion: SAVE_VERSION,
        appVersion: APP_VERSION,
        summary: summarize(state),
        deviceId: m.deviceId,
        lastSyncedAt: m.uid === u.uid ? m.lastSyncedAt : 0,
      });
      if (userRef.current?.uid !== u.uid) return;
      if (res.ok) {
        remember({ uid: u.uid, lastSyncedAt: res.clientUpdatedAt });
        setLastSync(Date.now());
        setError(null);
        setStatus('synced');
      } else {
        handleForeign(res.cloud, u.uid);
      }
    } catch (e) {
      fail(e);
    } finally {
      busyRef.current = false;
    }
  }, [gameRef, handleForeign]);

  const reconcile = useCallback(async () => {
    const u = userRef.current;
    if (!u || busyRef.current || choice) return;
    busyRef.current = true;
    setStatus('syncing');
    let next = null;
    try {
      const cloud = await (await fb()).fetchCloud(u.uid);
      if (userRef.current?.uid !== u.uid) return;
      const local = gameRef.current;
      const decision = decideSync({ uid: u.uid, meta: meta(), cloud, local, saveVersion: SAVE_VERSION });
      if (decision === 'upload') next = push;
      else if (decision === 'download') adopt(cloud, u.uid);
      else if (decision === 'outdated') {
        blockedRef.current = true;
        setStatus('outdated');
      } else {
        const cloudState = deserialize(cloud.data);
        if (!cloudState) next = push; // unlesbarer Cloud-Stand: lokalen sichern
        else {
          blockedRef.current = true;
          setChoice({ cloudState, cloud, local: summarize(local), remote: summarize(cloudState) });
          setStatus('choose');
        }
      }
    } catch (e) {
      fail(e);
    } finally {
      busyRef.current = false;
    }
    if (next) await next();
  }, [adopt, push, gameRef, choice]);

  const reconcileRef = useRef(reconcile);
  reconcileRef.current = reconcile;
  const pushRef = useRef(push);
  pushRef.current = push;

  // Konto beobachten
  useEffect(() => {
    if (!onlineEnabled) return;
    let unsub = () => {};
    let alive = true;
    fb()
      .then((f) => f.watchUser((u) => {
        userRef.current = u;
        setUser(u);
        blockedRef.current = false;
        setChoice(null);
        if (u) reconcileRef.current();
        else setStatus('signed-out');
      }))
      .then((fn) => (alive ? (unsub = fn) : fn()))
      .catch(fail);
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  // Regelmäßig speichern, beim Verlassen sichern, beim Zurückkehren abgleichen
  useEffect(() => {
    if (!onlineEnabled) return;
    const id = setInterval(() => document.visibilityState === 'visible' && pushRef.current(), PUSH_INTERVAL);
    const onVis = () => (document.visibilityState === 'hidden' ? pushRef.current() : reconcileRef.current());
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onVis);
    };
  }, []);

  // Push (FCM, nur APK) registrieren und Alarme von Mitspielern abholen (Fallback ohne Push: beim Öffnen/Zurückkehren/alle 60 s)
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!onlineEnabled || !uid) return;
    startPush(uid, async (id, token) => (await fb()).savePushToken(id, token), () => {});
    const poll = () => document.visibilityState === 'visible' && pollAlerts(uid, showLocal).catch(() => {});
    poll();
    const id = setInterval(poll, 60_000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [uid]);

  const run = (fn) => async () => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      if (e?.code === 'auth/popup-closed-by-user' || e?.code === 'auth/cancelled-popup-request') return;
      fail(e);
    }
  };

  return {
    enabled: onlineEnabled,
    user,
    status,
    error,
    lastSync,
    choice,
    signInGoogle: run(async () => (await fb()).signInWithGoogle()),
    signInGuest: run(async () => (await fb()).signInAsGuest()),
    signOut: run(async () => {
      await push();
      stopPush();
      await (await fb()).signOutUser();
    }),
    /** Angriff auf einen Mitspieler melden (Alarm + Push), siehe alerts.js */
    sendAlert: (targetUid, alert) => (userRef.current ? sendAttackAlert(userRef.current.uid, targetUid, alert) : Promise.resolve(null)),
    syncNow: run(() => reconcile()),
    /** Auflösung des Auswahldialogs: 'cloud' lädt den Online-Stand, 'local' überschreibt ihn. */
    resolveChoice: (pick) => {
      const c = choice;
      const u = userRef.current;
      if (!c || !u) return;
      setChoice(null);
      blockedRef.current = false;
      if (pick === 'cloud') {
        try {
          adopt(c.cloud, u.uid);
        } catch (e) {
          fail(e);
        }
      } else {
        // Lokaler Stand gewinnt: den bekannten Cloud-Stand als gesehen markieren und überschreiben
        remember({ uid: u.uid, lastSyncedAt: c.cloud.clientUpdatedAt ?? 0 });
        push();
      }
    },
  };
}
