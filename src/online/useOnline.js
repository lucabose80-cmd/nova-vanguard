import { useEffect, useRef, useState } from 'react';
import { onlineEnabled } from './firebaseConfig.js';
import { sendAttackAlert } from './alerts.js';
import * as ON from '../game/online.js';
import * as SG from '../game/siege.js';
import { APP_VERSION } from '../version.js';
import { applyPlayerAttack } from '../game/stationRaid.js';
import { getPlayerCount } from '../game/galaxySize.js';
import * as NW from '../game/news.js';
import * as S from '../game/season.js';

// Echte Mitspieler: Schnappschuss veröffentlichen, Mitspieler laden, Angriffe melden und empfangen, Startwelt beanspruchen.
// Alles im kostenlosen Firestore-Kontingent: wenige Lese-/Schreibzugriffe je Spieler und Stunde, nur bei sichtbarem Spiel.
const ROSTER_MS = 10 * 60e3; // Mitspieler neu laden
const INBOX_MS = 3 * 60e3; // Angriffe auf dich abholen (Rückfall; live kommen sie über den Listener)
const VERDICT_MS = 3 * 60e3; // Urteile des Verteidigers zu eigenen Angriffen abholen
const PUBLISH_CHECK_MS = 2 * 60e3; // prüfen, ob sich der eigene Schnappschuss merklich geändert hat
const PUBLISH_MAX_MS = 30 * 60e3; // spätestens so oft veröffentlichen (Lebenszeichen)
const OUTBOX_MS = 20e3; // eigene Angriffe melden

const LS_NEWS_SEQ = 'nova-vanguard-news-seq'; // { s: Saison, q: letzte gemeldete Kriegsereignis-Nr. }
const LS_NEWS_SEEN = 'nova-vanguard-news-seen'; // ms: bis hierhin als Banner gezeigt
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

let api = null;
const fb = () => (api ??= import('./firebase.js'));
const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

/**
 * @param gameRef  Ref auf den aktuellen Spielstand
 * @param cloud    Ergebnis von useCloudSync (user, status)
 * @param apply    (fn) => void, ändert den Spielstand (fn: state -> state)
 * @param notify   (text) => void, kurze Meldung (optional)
 * @param onLive   (report) => void, ein eben eingetroffener Angriff zum sofortigen Abspielen (optional)
 */
export function useOnline(gameRef, cloud, apply, notify, onLive) {
  const [info, setInfo] = useState({ players: 0, real: 0, at: 0, error: null });
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const liveRef = useRef(onLive);
  liveRef.current = onLive;
  const uid = cloud.user?.uid ?? null;
  // Erst nach dem ersten Abgleich (sonst würde ein alter lokaler Stand veröffentlicht); danach bleibt es an,
  // auch wenn der Abgleich kurz auf "syncing" steht.
  const [syncedUid, setSyncedUid] = useState(null);
  useEffect(() => { if (cloud.status === 'synced' && uid) setSyncedUid(uid); }, [cloud.status, uid]);
  const ready = onlineEnabled && !!uid && syncedUid === uid;

  useEffect(() => {
    if (!ready) {
      if (!uid) ON.setRoster(null);
      return undefined;
    }
    let alive = true;
    let lastKey = null;
    let lastPub = 0;
    let claimed = false;
    const busy = { roster: false, inbox: false, out: false, pub: false, news: false, newsOut: false };
    const once = (k, fn) => async () => {
      if (!alive || busy[k] || !visible()) return;
      busy[k] = true;
      try { await fn(); } catch (e) { console.warn('[online]', k, e); setInfo((i) => ({ ...i, error: e?.code ?? String(e) })); } finally { busy[k] = false; }
    };

    const loadRoster = once('roster', async () => {
      const f = await fb();
      const now = Date.now();
      const list = await f.fetchRoster(now - ON.ONLINE.activeDays * 24 * 3600e3);
      if (!alive) return;
      ON.setRoster(list, { selfUid: uid, now });
      applyRef.current((g) => ON.applyGalaxyTotal(g));
      setInfo({ players: getPlayerCount(), real: SG.RIVALS.filter((r) => r.real).length, at: now, error: null });
      if (!claimed) { claimed = true; await claimHome(f); }
    });

    // Galaxie-Meldungen anderer Kompanien holen (nur neue Einträge, meist 0 Lesezugriffe)
    const loadNews = once('news', async () => {
      const f = await fb();
      const now = Date.now();
      const seen = lsGet(LS_NEWS_SEEN, 0);
      const since = Math.max(NW.getNews()[0]?.at ?? 0, now - NW.NEWS.fetchWindowMs);
      const items = await f.fetchNews(since);
      if (!alive) return;
      NW.mergeNews(items, { selfUid: uid, seenAt: seen, now });
      if (items.length) lsSet(LS_NEWS_SEEN, Math.max(seen, ...items.map((n) => n.at)));
    });

    // Eigene große Ereignisse melden (Planet erobert, Station zerschlagen). Erster Lauf merkt sich nur den Stand.
    const newsOut = once('newsOut', async () => {
      const g = gameRef.current;
      const sid = S.getSeason(g).id;
      const saved = lsGet(LS_NEWS_SEQ, null);
      const cur = g.war?.chronSeq ?? 0;
      if (!saved || saved.s !== sid) { lsSet(LS_NEWS_SEQ, { s: sid, q: saved ? 0 : cur }); if (!saved) return; }
      const since = lsGet(LS_NEWS_SEQ, { q: 0 }).q;
      const { items, seq } = NW.outgoingNews(g, since, sid);
      if (!items.length) { if (seq !== since) lsSet(LS_NEWS_SEQ, { s: sid, q: seq }); return; }
      const f = await fb();
      const comp = ON.ownCompany(g, uid);
      for (const it of items) {
        try { await f.publishNews(uid, it, comp); } catch (e) { if (e?.code === 'unavailable' || e?.code === 'deadline-exceeded') return; /* sonst verwerfen */ }
      }
      lsSet(LS_NEWS_SEQ, { s: sid, q: seq });
    });

    // Startwelt eindeutig machen: beanspruchen; ist sie vergeben und du stehst noch ganz am Anfang, auf eine freie wechseln.
    const claimHome = async (f) => {
      const g = gameRef.current;
      const mine = g.account?.start ?? 'k7';
      const res = await f.claimStart(uid, mine);
      if (res.ok || !ON.startSwappable(g)) return;
      const starts = await f.fetchStarts();
      const taken = new Set(Object.entries(starts).filter(([, v]) => v.uid !== uid && v.seen > Date.now() - ON.ONLINE.startStaleDays * 24 * 3600e3).map(([k]) => k));
      const next = ON.pickFreeStart(taken, getPlayerCount());
      if (next === mine) return;
      const r2 = await f.claimStart(uid, next, mine);
      if (r2.ok && alive) applyRef.current((s) => ON.swapStart(s, next));
    };

    const publish = once('pub', async () => {
      const snap = ON.buildSnapshot(gameRef.current, { uid });
      const key = ON.snapshotKey(snap);
      if (key === lastKey && Date.now() - lastPub < PUBLISH_MAX_MS) return;
      await (await fb()).publishSnapshot(uid, snap);
      lastKey = key;
      lastPub = Date.now();
    });

    // Angriffe verbuchen (aus Abfrage oder Listener). Reihum, damit sich zwei Lieferungen nie überholen.
    let chain = Promise.resolve();
    const processIncoming = (list) => {
      chain = chain.then(async () => {
        const f = await fb();
        for (const ev of [...list].sort((a, b) => a.at - b.at)) {
          if (!alive) return;
          const out = applyPlayerAttack(gameRef.current, ev); // nur für die Meldung; verbucht wird im Updater (doppelt geschützt über seenAttacks)
          applyRef.current((s) => applyPlayerAttack(s, ev).state);
          await f.markAttackSeen(ev.id, out?.ok ? 'ok' : 'rejected', out?.reason);
          if (out?.ok) {
            notifyRef.current?.(out.won ? `🛡️ Angriff von ${ev.aName} abgewehrt` : `💥 ${ev.aName} hat deine Station getroffen`);
            const rep = out.state.war?.spaceLog?.[0];
            if (rep && visible()) liveRef.current?.(rep);
          } else if (out) console.info('[online] Angriff verworfen:', out.reason);
        }
      }).catch((e) => console.warn('[online] Eingang', e));
      return chain;
    };

    const inbox = once('inbox', async () => {
      const f = await fb();
      await processIncoming(await f.fetchIncoming(uid));
    });

    // Live: ein Listener auf die eigenen ungelesenen Angriffe, nur solange das Spiel sichtbar ist
    let unIn = null;
    let wantIn = false;
    const startLive = async () => {
      if (unIn || wantIn || !alive || !visible()) return;
      wantIn = true;
      try {
        const un = await (await fb()).watchIncoming(uid, processIncoming, (e) => { console.warn('[online] live', e?.code); stopLive(); });
        if (alive && wantIn) unIn = un; else un();
      } catch (e) { console.warn('[online] live', e?.code ?? e); } finally { wantIn = false; }
    };
    const stopLive = () => { if (unIn) { unIn(); unIn = null; } };
    // Eigene Angriffe: Urteil live abwarten (ein Listener je gesendetem Angriff, endet mit dem Urteil)
    const unV = new Map();
    const watchSent = async (id) => {
      if (unV.has(id) || !alive) return;
      unV.set(id, null);
      try {
        const un = await (await fb()).watchVerdict(id, (v) => {
          if (!v.verdict) return;
          applyRef.current((s) => ON.applyVerdict(s, id, v.verdict, v.vcode));
          notifyRef.current?.(v.verdict === 'ok' ? '🤝 Gegner hat deinen Angriff bestätigt' : '⚠️ Gegner hat deinen Angriff nicht anerkannt');
          unV.get(id)?.(); unV.delete(id);
        }, () => { unV.get(id)?.(); unV.delete(id); });
        if (unV.has(id)) unV.set(id, un); else un();
      } catch { unV.delete(id); }
    };

    const outbox = once('out', async () => {
      const g = gameRef.current;
      const list = SG.getSiege(g).outbox ?? [];
      if (!list.length) return;
      const f = await fb();
      const comp = ON.ownCompany(g, uid);
      const done = [];
      for (const ev of list) {
        try {
          const docId = await f.sendAttack(uid, { ...ev, aName: comp.name, aIcon: comp.icon, ver: APP_VERSION });
          applyRef.current((s) => ON.noteSent(s, { id: docId, rname: ev.rname, t: Date.now() }));
          watchSent(docId);
          sendAttackAlert(uid, ev.target, { kind: 'siege', text: `${comp.icon} ${comp.name} ${ev.won ? 'hat deine Station gestürmt!' : 'ist an deiner Station gescheitert.'}`.slice(0, 140), arriveAt: null }).catch(() => {});
          done.push(ev.id);
        } catch (e) {
          // Netzfehler: später noch einmal; abgelehnt (Schutz, Mindestabstand): verwerfen, das Ergebnis bleibt bei dir
          if (e?.code !== 'unavailable' && e?.code !== 'deadline-exceeded') { console.warn('[online] Angriff nicht gemeldet', e?.code); done.push(ev.id); }
        }
      }
      if (done.length) applyRef.current((s) => ON.clearOutbox(s, done));
    });

    // Urteil des Verteidigers abholen: hat er dieselbe Schlacht nachgerechnet und verbucht, oder verworfen?
    const verdicts = once('verdict', async () => {
      const sent = (SG.getSiege(gameRef.current).sent ?? []).filter((e) => Date.now() - e.t < 24 * 3600e3);
      if (!sent.length) { if ((SG.getSiege(gameRef.current).sent ?? []).length) applyRef.current((s) => ({ ...s, siege: { ...SG.getSiege(s), sent: [] } })); return; }
      const got = await (await fb()).fetchVerdicts(sent.map((e) => e.id));
      for (const [id, v] of Object.entries(got)) {
        if (!v.verdict) continue;
        applyRef.current((s) => ON.applyVerdict(s, id, v.verdict, v.vcode));
        notifyRef.current?.(v.verdict === 'ok' ? '🤝 Gegner hat deinen Angriff bestätigt' : '⚠️ Gegner hat deinen Angriff nicht anerkannt');
      }
    });

    startLive();
    (SG.getSiege(gameRef.current).sent ?? []).forEach((e) => watchSent(e.id));
    (async () => { await publish(); await loadRoster(); await inbox(); await newsOut(); await loadNews(); })();
    const ids = [
      setInterval(loadRoster, ROSTER_MS),
      setInterval(inbox, INBOX_MS),
      setInterval(publish, PUBLISH_CHECK_MS),
      setInterval(outbox, OUTBOX_MS),
      setInterval(verdicts, VERDICT_MS),
      setInterval(newsOut, OUTBOX_MS),
      setInterval(loadNews, ROSTER_MS),
    ];
    const onVis = () => { if (visible()) { startLive(); inbox(); outbox(); } else { stopLive(); publish(); } };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      stopLive();
      unV.forEach((u) => u?.());
      ids.forEach(clearInterval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [ready, uid]);

  return info;
}
