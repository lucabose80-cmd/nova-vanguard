// Zwei-Konten-Test gegen die ECHTE Firestore (nur manuell): Angreifer und Verteidiger sehen dieselbe Schlacht.
// Start: npx vite-node scripts/online-live-test.mjs   (legt zwei anonyme Konten an und löscht sie danach)
// Rest: attacks/* ist per Regel unlöschbar; das Testdokument ist harmlos (Ziel = Testkonto) und kann in der Konsole gelöscht werden.
import * as FF from 'firebase/firestore';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, deleteUser } from 'firebase/auth';
import * as F from 'firebase/firestore/lite';
import { firebaseConfig } from '../src/online/firebaseConfig.js';
import * as G from '../src/game/engine.js';
import * as W from '../src/game/war.js';
import * as FL from '../src/game/fleet.js';
import * as R from '../src/game/stationRaid.js';
import * as SG from '../src/game/siege.js';
import * as S from '../src/game/season.js';
import * as ON from '../src/game/online.js';
import { simulateBattle } from '../src/game/spaceBattle.js';
import { WORLD } from '../src/game/data.js';
import { PLAYER } from '../src/game/warData.js';

function setup() {
  const s0 = G.newGame();
  const zones = {};
  for (const r of WORLD[0].regions) for (let i = 1; i <= 20; i++) zones[G.zoneKey('p1', r.id, i)] = { kills: 15, cleared: true };
  const roster = Array.from({ length: 12 }, (_, i) => ({ ...G.makeCharacter(['soldier', 'guardian', 'medic', 'sniper', 'hunter'][i % 5], 'rare'), level: 200 }));
  let s = { ...s0, zones, roster, team: roster.slice(0, 4).map((c) => c.id), credits: 1e15 };
  s = W.joinWar(FL.buildShip(s));
  const sp = s.war.sector.h1;
  s = { ...s, war: { ...s.war, sector: { ...s.war.sector, h1: { ...sp, owners: sp.owners.map(() => PLAYER), hq: PLAYER, claimed: true } } } };
  s = FL.buildStation(s);
  s = FL.upgradeStation(FL.upgradeStation(s));
  s = { ...s, war: { ...s.war, jumps: { j1: { kind: 'gate', owner: PLAYER } } } };
  for (let i = 0; i < 3; i++) s = FL.buildCruiser(s);
  const cands = FL.crewCandidates(s);
  FL.getFleet(s).cruisers.forEach((k, i) => { cands.slice(i * 3, i * 3 + 3).forEach((c) => { s = FL.toggleCrew(s, k.id, c.id); }); });
  while (!S.pvpOpen(s)) s = S.devNextPhase(s);
  return s;
}
let failed = 0;
const ok = (name, cond, extra = '') => { if (!cond) failed++; console.log(`${cond ? '✓' : '✗'} ${name} ${extra}`); };

const mk = async (tag) => {
  const app = initializeApp(firebaseConfig, tag);
  const auth = getAuth(app);
  const { user } = await signInAnonymously(auth);
  return { uid: user.uid, user, db: F.getFirestore(app) };
};
const A = await mk('a');
const B = await mk('b');
const created = [];
try {
  const sa = setup();
  const sb = setup();
  // B veröffentlicht, A lädt das Roster
  const snapB = ON.buildSnapshot(sb, { uid: B.uid });
  await F.setDoc(F.doc(B.db, 'players', B.uid), { ...snapB, seen: F.serverTimestamp() }, { merge: true });
  ok('B veröffentlicht Schnappschuss', true);
  const snaps = (await F.getDocs(F.query(F.collection(A.db, 'players'), F.where('seen', '>=', F.Timestamp.fromMillis(Date.now() - 600e3)), F.limit(60))))
    .docs.map((d) => ({ ...d.data(), uid: d.id, seen: d.data().seen.toMillis() }));
  ok('A sieht B im Roster', snaps.some((x) => x.uid === B.uid));
  ON.setRoster(snaps.filter((x) => x.uid === B.uid), { selfUid: A.uid, now: Date.now() });
  const r = SG.RIVALS.find((x) => x.real && x.uid === B.uid);
  ok('B ist Rivale bei A', !!r);
  const cids = FL.getFleet(sa).cruisers.map((c) => c.id);
  const res = W.advanceWar(SG.startSiege(sa, r.id, cids), SG.siegeTravel(sa, r.id) + 1, () => 0.5).state;
  const out = SG.getSiege(res).outbox[0];
  ok('Angriff im Postausgang', !!out);
  // B hört live zu (onSnapshot wie firebase.js watchIncoming), bevor A angreift
  const fdb = FF.getFirestore(B.db.app);
  let liveAt = 0; let sentAt = 0; let resolveLive;
  const liveGot = new Promise((r) => { resolveLive = r; });
  const unsub = FF.onSnapshot(FF.query(FF.collection(fdb, 'attacks'), FF.where('target', '==', B.uid), FF.where('seen', '==', false), FF.limit(10)), (sn) => { if (sn.docs.length && !liveAt) { liveAt = Date.now(); resolveLive(sn.docs[0].data()); } });
  await new Promise((r) => setTimeout(r, 1500));
  // A meldet wie firebase.js sendAttack
  const id = `${B.uid}_${Math.floor(Date.now() / (6 * 3600e3))}`;
  const batch = F.writeBatch(A.db);
  batch.set(F.doc(A.db, 'players', A.uid), { ...ON.buildSnapshot(sa, { uid: A.uid }), seen: F.serverTimestamp(), lastAttack: F.serverTimestamp() }, { merge: true });
  batch.set(F.doc(A.db, 'attacks', id), { attacker: A.uid, target: B.uid, aName: 'Testwölfe', aIcon: '🐺', won: !!out.won, seed: out.seed, hpB: out.hpB, atkPower: out.atkPower, defPower: out.defPower, battle: JSON.stringify({ a: out.a, b: out.b, dg: out.dg, ver: 't', rname: out.rname }), seen: false, at: F.serverTimestamp() });
  sentAt = Date.now();
  await batch.commit();
  created.push(id);
  ok('A legt Angriff an (echte Regeln)', true);
  const live = await Promise.race([liveGot, new Promise((r) => setTimeout(() => r(null), 15000))]);
  ok('Live: B bekommt den Angriff per Listener', !!live, live ? `nach ${liveAt - sentAt} ms` : '');
  unsub();
  // B holt ab wie fetchIncoming
  const q = F.query(F.collection(B.db, 'attacks'), F.where('target', '==', B.uid), F.where('seen', '==', false), F.limit(10));
  const inc = (await F.getDocs(q)).docs.map((d) => ({ ...d.data(), ...JSON.parse(d.data().battle), id: d.id, at: d.data().at.toMillis() }));
  ok('B findet den Angriff', inc.length === 1);
  const ev = inc[0];
  const got = R.applyPlayerAttack(sb, ev);
  ok('B prüft und verbucht', got.ok, got.reason ?? '');
  const mine = res.war.spaceLog.find((x) => x.kind === 'siege');
  const theirs = got.state.war.spaceLog[0];
  const same = JSON.stringify(simulateBattle(mine.a, mine.b, mine.seed, mine.opts)) === JSON.stringify(simulateBattle(theirs.a, theirs.b, theirs.seed, theirs.opts));
  ok('Schlacht-Wiederholung auf beiden Seiten identisch', same);
  ok('Sieger passt: Angreifer-Sieg = Verteidiger verliert', mine.won === !got.won);
  await F.updateDoc(F.doc(B.db, 'attacks', ev.id), { seen: true, verdict: 'ok', vcode: '' });
  ok('B markiert gelesen mit Urteil (neue Regeln)', true);
  const vd = (await F.getDoc(F.doc(A.db, 'attacks', ev.id))).data();
  ok('A liest das Urteil', vd.verdict === 'ok');
  const after = (await F.getDocs(q)).docs.length;
  ok('danach keine ungelesenen mehr', after === 0);
} catch (e) {
  failed++;
  console.log('✗ Fehler', e.code ?? e.message);
} finally {
  for (const u of [A, B]) {
    try { await F.deleteDoc(F.doc(u.db, 'players', u.uid)); await deleteUser(u.user); } catch (e) { console.log('Aufräumen:', e.code ?? e.message); }
  }
  console.log('Aufgeräumt: Spielerdokumente und anonyme Konten gelöscht; attacks-Dokumente (nicht löschbar):', created.join(', '));
}
console.log(failed ? `${failed} Fehler` : 'Alles ok');
process.exit(failed ? 1 : 0);
