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

// ---------- Echte Mitspieler (src/game/online.js, useOnline.js) ----------

const ATTACK_WINDOW = 6 * 3600e3; // höchstens ein Angriff je Ziel und 6-Stunden-Fenster (Dokument-ID, siehe firestore.rules)
const toMs = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : 0);

/** Eigenen Schnappschuss veröffentlichen (merge: lastAttack bleibt erhalten). */
export async function publishSnapshot(uid, snap) {
  const { db, F } = await load();
  await F.setDoc(F.doc(db, 'players', uid), { ...snap, seen: F.serverTimestamp() }, { merge: true });
}

/** Alle Spieler, die seit sinceMs online waren (höchstens 60). seen in ms. */
export async function fetchRoster(sinceMs) {
  const { db, F } = await load();
  const q = F.query(F.collection(db, 'players'), F.where('seen', '>=', F.Timestamp.fromMillis(sinceMs)), F.limit(60));
  const snap = await F.getDocs(q);
  return snap.docs.map((d) => ({ ...d.data(), uid: d.id, seen: toMs(d.data().seen), lastAttack: toMs(d.data().lastAttack) }));
}

/**
 * Angriff melden: Ereignis für den Verteidiger plus Zeitstempel im eigenen Spielerdokument, in EINEM Schreibvorgang
 * (die Regeln prüfen damit den Mindestabstand zwischen zwei Angriffen). Gibt die Ereignis-ID zurück.
 */
export async function sendAttack(uid, ev) {
  const { db, F } = await load();
  const id = `${ev.target}_${Math.floor(Date.now() / ATTACK_WINDOW)}`;
  const batch = F.writeBatch(db);
  batch.set(F.doc(db, 'players', uid), { lastAttack: F.serverTimestamp() }, { merge: true });
  batch.set(F.doc(db, 'attacks', id), {
    attacker: uid,
    target: ev.target,
    aName: ev.aName,
    aIcon: ev.aIcon,
    won: !!ev.won,
    seed: ev.seed,
    hpB: ev.hpB,
    atkPower: ev.atkPower,
    defPower: ev.defPower,
    battle: JSON.stringify({ a: ev.a, b: ev.b, dg: ev.dg ?? null, ver: ev.ver ?? null, rname: ev.rname ?? null }),
    seen: false,
    at: F.serverTimestamp(),
  });
  await batch.commit();
  return id;
}

/** Ungelesene Angriffe auf dich. */
export async function fetchIncoming(uid) {
  const { db, F } = await load();
  const q = F.query(F.collection(db, 'attacks'), F.where('target', '==', uid), F.where('seen', '==', false), F.limit(10));
  const snap = await F.getDocs(q);
  return snap.docs.map((d) => {
    const x = d.data();
    let battle = {};
    try { battle = JSON.parse(x.battle); } catch { /* beschädigt: Prüfung verwirft es */ }
    return { ...x, ...battle, id: d.id, at: toMs(x.at) };
  });
}

/** Als gelesen markieren und dem Angreifer das Urteil mitgeben: 'ok' (verbucht, gleiche Schlacht) oder 'rejected' + Grund. */
export async function markAttackSeen(id, verdict = null, code = null) {
  const { db, F } = await load();
  const data = { seen: true };
  if (verdict) { data.verdict = verdict; data.vcode = String(code ?? '').slice(0, 60); }
  await F.updateDoc(F.doc(db, 'attacks', id), data);
}

// ---------- Live (Echtzeit-Listener, gratis im Spark-Tarif: zählt nur als normale Lesezugriffe) ----------

let fullDb = null;
async function loadFull() {
  const { db } = await load();
  if (!fullDb) {
    const F = await import('firebase/firestore');
    const d = F.getFirestore(db.app);
    if (import.meta.env?.VITE_FIREBASE_EMULATOR) F.connectFirestoreEmulator(d, '127.0.0.1', 8080);
    fullDb = { db: d, F };
  }
  return fullDb;
}

/** Ungelesene Angriffe auf mich live: cb(liste) bei jeder Änderung (ein Listener, nur eigene Dokumente). Gibt unsubscribe zurück. */
export async function watchIncoming(uid, cb, onError) {
  const { db, F } = await loadFull();
  const q = F.query(F.collection(db, 'attacks'), F.where('target', '==', uid), F.where('seen', '==', false), F.limit(10));
  return F.onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => {
      const x = d.data();
      let battle = {};
      try { battle = JSON.parse(x.battle); } catch { /* beschädigt: Prüfung verwirft es */ }
      return { ...x, ...battle, id: d.id, at: toMs(x.at) };
    }));
  }, (e) => onError?.(e));
}

/** Urteil zu einem eigenen Angriff live abwarten: cb({ seen, verdict, vcode }) bei jeder Änderung. Gibt unsubscribe zurück. */
export async function watchVerdict(id, cb, onError) {
  const { db, F } = await loadFull();
  return F.onSnapshot(F.doc(db, 'attacks', id), (d) => {
    if (d.exists()) cb({ seen: !!d.data().seen, verdict: d.data().verdict ?? null, vcode: d.data().vcode ?? '' });
  }, (e) => onError?.(e));
}

/** Urteile zu meinen gesendeten Angriffen (ids = Dokument-IDs). Gibt { id: { seen, verdict, vcode } } zurück. */
export async function fetchVerdicts(ids) {
  const { db, F } = await load();
  const out = {};
  for (const id of ids) {
    try {
      const d = await F.getDoc(F.doc(db, 'attacks', id));
      if (d.exists()) out[id] = { seen: !!d.data().seen, verdict: d.data().verdict ?? null, vcode: d.data().vcode ?? '' };
    } catch (e) { if (e?.code !== 'permission-denied') throw e; }
  }
  return out;
}

/** Startwelt beanspruchen (Transaktion): frei, eigene oder lange verwaist. Gibt { ok, owner } zurück. */
export async function claimStart(uid, wid, release = null) {
  const { db, F } = await load();
  const ref = F.doc(db, 'starts', wid);
  return F.runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? snap.data() : null;
    const stale = cur && toMs(cur.seen) < Date.now() - 21 * 24 * 3600e3;
    if (cur && cur.uid !== uid && !stale) return { ok: false, owner: cur.uid };
    if (release && release !== wid) {
      const old = F.doc(db, 'starts', release);
      const o = await tx.get(old);
      if (o.exists() && o.data().uid === uid) tx.delete(old);
    }
    tx.set(ref, { uid, seen: F.serverTimestamp() });
    return { ok: true, owner: uid };
  });
}

/** Belegte Startwelten (ID -> { uid, seen }). */
export async function fetchStarts() {
  const { db, F } = await load();
  const snap = await F.getDocs(F.collection(db, 'starts'));
  return Object.fromEntries(snap.docs.map((d) => [d.id, { uid: d.data().uid, seen: toMs(d.data().seen) }]));
}

// ---------- Galaxie-Meldungen (src/game/news.js) ----------

/** Meldung veröffentlichen (nur anlegen; die ID enthält die eigene UID, so wird nichts doppelt gemeldet). */
export async function publishNews(uid, item, company) {
  const { db, F } = await load();
  const doc = { uid, name: company.name, icon: company.icon ?? '', kind: item.kind, pid: item.pid, planet: item.planet, at: F.serverTimestamp() };
  if (item.target) doc.target = item.target;
  await F.setDoc(F.doc(db, 'news', `${uid}_${item.key}`), doc);
}

/** Jüngste Meldungen ab sinceMs (höchstens 15, neueste zuerst). at in ms. */
export async function fetchNews(sinceMs) {
  const { db, F } = await load();
  const q = F.query(F.collection(db, 'news'), F.where('at', '>', F.Timestamp.fromMillis(sinceMs)), F.orderBy('at', 'desc'), F.limit(15));
  const snap = await F.getDocs(q);
  return snap.docs.map((d) => ({ ...d.data(), id: d.id, at: toMs(d.data().at) }));
}
