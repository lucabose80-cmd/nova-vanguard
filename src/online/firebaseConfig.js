/**
 * Firebase-Web-Konfiguration. Diese Werte sind nicht geheim (sie stehen in jedem
 * ausgelieferten Bundle); geschützt wird der Spielstand durch die Firestore-Regeln
 * in firestore.rules. Bleibt das Objekt leer, läuft das Spiel rein lokal.
 *
 * Optional per Umgebungsvariablen überschreibbar (VITE_FIREBASE_API_KEY usw.).
 */
const committed = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

const env = import.meta.env ?? {};

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || committed.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || committed.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || committed.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || committed.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || committed.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || committed.appId,
};

export const onlineEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
