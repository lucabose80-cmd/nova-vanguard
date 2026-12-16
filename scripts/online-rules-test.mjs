// Prüft firestore.rules für echte Mitspieler (players, attacks, starts) gegen den Firebase-Emulator.
// Start: firebase emulators:exec --only firestore,auth --project demo-nv "node scripts/online-rules-test.mjs"
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import * as F from 'firebase/firestore/lite';

const WINDOW = 6 * 3600e3;
let failed = 0;
const check = async (name, fn, expectOk) => {
  try {
    await fn();
    if (!expectOk) { failed++; console.log(`✗ ${name}: hätte abgelehnt werden müssen`); } else console.log(`✓ ${name}`);
  } catch (e) {
    if (expectOk) { failed++; console.log(`✗ ${name}: ${e.code ?? e.message}`); } else console.log(`✓ ${name} (abgelehnt: ${e.code})`);
  }
};

async function user(tag) {
  const app = initializeApp({ apiKey: 'demo', projectId: 'demo-nv', appId: 'demo' }, tag);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = F.getFirestore(app);
  F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const { user: u } = await signInAnonymously(auth);
  return { uid: u.uid, db };
}

const snap = (over = {}) => ({
  v: 1, name: 'Stahlwölfe', icon: '🐺', start: 'k7', sid: 2, points: 120, power: 900,
  station: { system: 's1', level: 2, focus: 'standard' }, def: { capital: { level: 3 }, ships: [{ cls: 'fighter', level: 3 }] },
  bonus: 0, shieldUntil: 0, held: ['h1'], hist: {}, ...over,
});
const publish = (u, over) => F.setDoc(F.doc(u.db, 'players', u.uid), { ...snap(over), seen: F.serverTimestamp() }, { merge: true });
const attack = (u, target, over = {}) => {
  const id = `${target}_${Math.floor(Date.now() / WINDOW)}`;
  const b = F.writeBatch(u.db);
  b.set(F.doc(u.db, 'players', u.uid), { lastAttack: F.serverTimestamp() }, { merge: true });
  b.set(F.doc(u.db, 'attacks', over.id ?? id), {
    attacker: u.uid, target, aName: 'Stahlwölfe', aIcon: '🐺', won: true, seed: 12345, hpB: 1, atkPower: 1000, defPower: 900,
    battle: '{}', seen: false, at: F.serverTimestamp(), ...over.data,
  });
  return b.commit();
};

const A = await user('a');
const B = await user('b');
const C = await user('c');
const D = await user('d');

console.log('— Schnappschüsse');
await check('eigenen Schnappschuss veröffentlichen', () => publish(A), true);
await check('fremden Schnappschuss schreiben', () => F.setDoc(F.doc(A.db, 'players', B.uid), { ...snap(), seen: F.serverTimestamp() }), false);
await check('Punkte über dem Deckel', () => publish(A, { points: 99999 }), false);
await check('fremdes Feld', () => publish(A, { admin: true }), false);
await check('seen in der Zukunft', () => F.setDoc(F.doc(A.db, 'players', A.uid), { ...snap(), seen: F.Timestamp.fromMillis(Date.now() + 864e5) }), false);
await check('lastAttack selbst setzen', () => F.setDoc(F.doc(A.db, 'players', A.uid), { lastAttack: F.Timestamp.fromMillis(1) }, { merge: true }), false);
await check('Mitspieler lesen', () => F.getDocs(F.query(F.collection(B.db, 'players'), F.where('seen', '>=', F.Timestamp.fromMillis(Date.now() - 864e5)))), true);
await publish(B);
await publish(C, { shieldUntil: Date.now() + 3600e3 });
await publish(D);

console.log('— Angriffe');
await check('Angriff auf B', () => attack(A, B.uid), true);
await check('zweiter Angriff auf B im selben Fenster (anderer Angreifer)', () => attack(D, B.uid), false);
await check('A sofort wieder (Mindestabstand)', () => attack(A, D.uid), false);
await check('Ziel unter Schutz', () => attack(D, C.uid), false);
await check('falsche Dokument-ID (anderes Fenster)', () => attack(D, B.uid, { id: `${B.uid}_1` }), false);
await check('Angreifer gefälscht', () => attack(D, B.uid, { id: `${D.uid}_x`, data: { attacker: B.uid } }), false);
await check('sich selbst angreifen', () => attack(D, D.uid), false);
await check('Underdog-Faktor manipuliert', () => attack(D, A.uid, { data: { hpB: 0.1 } }), false);
const eid = `${B.uid}_${Math.floor(Date.now() / WINDOW)}`;
await check('Verteidiger liest Angriffe', async () => {
  const q = F.query(F.collection(B.db, 'attacks'), F.where('target', '==', B.uid), F.where('seen', '==', false));
  const s = await F.getDocs(q);
  if (s.size !== 1) throw new Error(`erwartet 1, ${s.size}`);
}, true);
await check('Dritter liest fremde Angriffe', () => F.getDoc(F.doc(D.db, 'attacks', eid)), false);
await check('Verteidiger ändert Ergebnis', () => F.updateDoc(F.doc(B.db, 'attacks', eid), { won: false }), false);
await check('Angreifer markiert gelesen', () => F.updateDoc(F.doc(A.db, 'attacks', eid), { seen: true }), false);
await check('Verteidiger gibt ungültiges Urteil', () => F.updateDoc(F.doc(B.db, 'attacks', eid), { seen: true, verdict: 'gewonnen' }), false);
await check('Verteidiger gibt zu langen Grund', () => F.updateDoc(F.doc(B.db, 'attacks', eid), { seen: true, verdict: 'rejected', vcode: 'x'.repeat(61) }), false);
await check('Angreifer setzt Urteil selbst', () => F.updateDoc(F.doc(A.db, 'attacks', eid), { seen: true, verdict: 'ok' }), false);
await check('Verteidiger markiert gelesen mit Urteil', () => F.updateDoc(F.doc(B.db, 'attacks', eid), { seen: true, verdict: 'rejected', vcode: 'Ergebnis passt nicht zur Schlacht' }), true);
await check('Angreifer liest das Urteil', async () => { const d = await F.getDoc(F.doc(A.db, 'attacks', eid)); if (d.data().verdict !== 'rejected') throw new Error('kein Urteil'); }, true);
await check('Angriff löschen', () => F.deleteDoc(F.doc(B.db, 'attacks', eid)), false);
await check('Schnappschuss nach Angriff weiter veröffentlichen (lastAttack bleibt)', () => publish(A, { points: 130 }), true);

console.log('— Startwelten');
const claim = (u, wid) => F.runTransaction(u.db, async (tx) => {
  const ref = F.doc(u.db, 'starts', wid);
  await tx.get(ref);
  tx.set(ref, { uid: u.uid, seen: F.serverTimestamp() });
});
await check('A beansprucht k7', () => claim(A, 'k7'), true);
await check('B beansprucht k7', () => claim(B, 'k7'), false);
await check('A erneuert k7', () => claim(A, 'k7'), true);
await check('unbekannte Startwelt', () => claim(B, 'mars'), false);
await check('B löscht A-Claim', () => F.deleteDoc(F.doc(B.db, 'starts', 'k7')), false);
await check('A gibt k7 frei', () => F.deleteDoc(F.doc(A.db, 'starts', 'k7')), true);
await check('B beansprucht k7 danach', () => claim(B, 'k7'), true);

console.log(failed ? `\n${failed} Prüfungen fehlgeschlagen` : '\nAlle Regeln verhalten sich wie erwartet');
process.exit(failed ? 1 : 0);
