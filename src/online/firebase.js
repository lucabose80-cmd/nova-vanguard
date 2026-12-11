/**
 * Dünne Schicht über dem Firebase-SDK. Wird erst geladen, wenn Online-Funktionen
 * konfiguriert sind (eigener Chunk), damit das Spiel ohne Firebase schlank bleibt.
 */
import { firebaseConfig } from './firebaseConfig.js';

const COLLECTION = 'saves';
let ctx = null;

async function load() {
  if (ctx) return ctx;
  const [{ initializeApp }, authMod, fsMod] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore/lite'),
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = authMod.getAuth(app);
  auth.languageCode = 'de';
  const db = fsMod.getFirestore(app);
  if (import.meta.env?.VITE_FIREBASE_EMULATOR) {
    // Lokale Entwicklung/Tests: firebase emulators:start --only auth,firestore
    authMod.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    fsMod.connectFirestoreEmulator(db, '127.0.0.1', 8080);
    // Für automatische Tests: Google-Anmeldung ohne Popup (Emulator akzeptiert Fake-Tokens)
    window.__nvEmulatorGoogle = (email) =>
      authMod.signInWithCredential(
        auth,
        authMod.GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name: 'Commander Test' })),
      );
  }
  ctx = { auth, db, A: authMod, F: fsMod };
  return ctx;
}

/** Meldet Konto-Änderungen. Liefert eine Funktion zum Abmelden des Listeners. */
export async function watchUser(cb) {
  const { auth, A } = await load();
  // Ergebnis einer Weiterleitungs-Anmeldung (Fallback, wenn Popups blockiert sind) abholen
  A.getRedirectResult(auth).catch(() => {});
  return A.onAuthStateChanged(auth, (u) => cb(u ? describeUser(u) : null));
}

function describeUser(u) {
  const google = u.providerData.find((p) => p.providerId === 'google.com');
  return {
    uid: u.uid,
    anonymous: u.isAnonymous,
    name: google?.displayName ?? u.displayName ?? null,
    email: google?.email ?? u.email ?? null,
  };
}

/** Native Google-Anmeldung in der APK (das Web-Popup funktioniert in der WebView nicht). */
async function nativeGoogleCredential(A) {
  const { Capacitor } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) return null;
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  // skipNativeAuth: nur das Google-Token holen, angemeldet wird mit dem Web-SDK (ein Konto, ein Zustand)
  const res = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
  const idToken = res.credential?.idToken;
  if (!idToken) throw Object.assign(new Error('Kein Google-Token erhalten'), { code: 'native/no-token' });
  return A.GoogleAuthProvider.credential(idToken, res.credential?.accessToken ?? undefined);
}

const POPUP_FALLBACK = new Set(['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment']);

export async function signInWithGoogle() {
  const { auth, A } = await load();
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const current = auth.currentUser;
  const native = await nativeGoogleCredential(A);
  if (native) {
    if (current?.isAnonymous) {
      try {
        await A.linkWithCredential(current, native);
        return;
      } catch (e) {
        if (e.code !== 'auth/credential-already-in-use') throw e;
      }
    }
    await A.signInWithCredential(auth, native);
    return;
  }
  try {
    if (current?.isAnonymous) {
      // Gastkonto in ein Google-Konto umwandeln, Spielstand bleibt erhalten
      try {
        await A.linkWithPopup(current, provider);
        return;
      } catch (e) {
        if (e.code !== 'auth/credential-already-in-use') throw e;
        // Google-Konto existiert schon: dorthin wechseln, der Abgleich fragt dann nach
        const cred = A.GoogleAuthProvider.credentialFromError(e);
        if (cred) {
          await A.signInWithCredential(auth, cred);
          return;
        }
        throw e;
      }
    }
    await A.signInWithPopup(auth, provider);
  } catch (e) {
    if (POPUP_FALLBACK.has(e.code)) return A.signInWithRedirect(auth, provider);
    throw e;
  }
}

export async function signInAsGuest() {
  const { auth, A } = await load();
  await A.signInAnonymously(auth);
}

export async function signOutUser() {
  const { auth, A } = await load();
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) (await import('@capacitor-firebase/authentication')).FirebaseAuthentication.signOut({}).catch(() => {});
  } catch { /* ignore */ }
  await A.signOut(auth);
}

export async function fetchCloud(uid) {
  const { db, F } = await load();
  const snap = await F.getDoc(F.doc(db, COLLECTION, uid));
  return snap.exists() ? snap.data() : null;
}

/**
 * Schreibt den Spielstand, aber nur, wenn seit dem letzten Abgleich kein anderes
 * Gerät gespeichert hat. Sonst wird nichts geschrieben und der neuere Cloud-Stand
 * zurückgegeben.
 * @returns {Promise<{ok: true, clientUpdatedAt: number} | {ok: false, cloud: object}>}
 */
export async function pushCloud(uid, { data, saveVersion, appVersion, summary, deviceId, lastSyncedAt }) {
  const { db, F } = await load();
  const ref = F.doc(db, COLLECTION, uid);
  const clientUpdatedAt = Date.now();
  return F.runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cloud = snap.exists() ? snap.data() : null;
    if (cloud) {
      const foreign = cloud.deviceId !== deviceId && (cloud.clientUpdatedAt ?? 0) > (lastSyncedAt ?? 0);
      if (foreign || (cloud.saveVersion ?? 0) > saveVersion) return { ok: false, cloud };
    }
    tx.set(ref, {
      data,
      saveVersion,
      appVersion,
      summary,
      deviceId,
      clientUpdatedAt,
      updatedAt: F.serverTimestamp(),
    });
    return { ok: true, clientUpdatedAt };
  });
}

export async function deleteCloud(uid) {
  const { db, F } = await load();
  await F.deleteDoc(F.doc(db, COLLECTION, uid));
}

/** Anonyme Spiel-Telemetrie: ein Dokument pro Sitzung, wird überschrieben (siehe telemetry.js). */
export async function sendTelemetry(doc) {
  const { db, F } = await load();
  await F.setDoc(F.doc(db, 'telemetry', doc.sid), { ...doc, serverAt: F.serverTimestamp() });
}

// ---- Push / Angriffsmeldungen (siehe docs/push-und-apk-anmeldung.md) ----

/** Eigenes Gerät für Push registrieren: ein Token pro Konto (zuletzt genutztes Gerät gewinnt). */
export async function savePushToken(uid, token, platform = 'android') {
  const { db, F } = await load();
  await F.setDoc(F.doc(db, 'pushTokens', uid), { token, platform, updatedAt: F.serverTimestamp() });
}

export async function clearPushToken(uid) {
  const { db, F } = await load();
  await F.deleteDoc(F.doc(db, 'pushTokens', uid));
}

/** Aktuelles Firebase-ID-Token (für den Push-Versand über /api/push). */
export async function getIdToken() {
  const { auth } = await load();
  return auth.currentUser ? auth.currentUser.getIdToken() : null;
}

/** Angreifer legt einen Alarm für den Verteidiger an. Rückgabe: Alarm-ID. */
export async function createAlert(fromUid, targetUid, { kind, text, arriveAt }) {
  const { db, F } = await load();
  const ref = F.doc(F.collection(db, 'alerts', targetUid, 'items'));
  await F.setDoc(ref, { from: fromUid, kind, text: String(text).slice(0, 140), arriveAt: arriveAt ?? null, pushed: false, createdAt: Date.now(), serverAt: F.serverTimestamp() });
  return ref.id;
}

/** Neue Alarme für mich seit `since` (ms). Für Abfrage beim Öffnen/Zurückkehren. */
export async function fetchAlerts(uid, since = 0) {
  const { db, F } = await load();
  const q = F.query(F.collection(db, 'alerts', uid, 'items'), F.where('createdAt', '>', since), F.orderBy('createdAt', 'desc'), F.limit(20));
  const snap = await F.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
