// Galaxie-Meldungen: "Kompanie X hat Planet Y erobert". Jede Kompanie meldet große Ereignisse (Planet erobert,
// Station zerschlagen) an Firestore (Sammlung news, nur anlegen), alle anderen lesen die jüngsten Einträge.
// Dieses Modul ist rein (keine Netzwerkaufrufe): Ereignisse erkennen, Text bauen, Liste und Abonnenten halten.
// Anzeige: Banner (MomentToasts) und Liste in den Annalen. Kontingent: ein Lesezugriff nur auf neue Einträge.
import { planetDef } from './war.js';
import { cleanName } from './online.js';

export const NEWS = { max: 20, toastMaxAgeMs: 2 * 3600e3, fetchWindowMs: 24 * 3600e3 };
const HQ = -1;

/**
 * Meldungen, die dieser Spieler aus neuen Kriegsereignissen (id > sinceSeq) veröffentlichen soll.
 * Gibt { items, seq } zurück; seq = höchste geprüfte Ereignis-Nr. (zum Merken).
 */
export function outgoingNews(state, sinceSeq, seasonId) {
  const list = state.war?.chronicle ?? [];
  const items = [];
  let seq = sinceSeq;
  for (const e of [...list].reverse()) {
    if (e.id <= sinceSeq) continue;
    seq = Math.max(seq, e.id);
    if (e.kind === 'captured' && e.idx === HQ) {
      const p = planetDef(e.pid);
      if (p) items.push({ key: `${seasonId}_${e.id}`, kind: 'conquest', pid: String(e.pid).slice(0, 12), planet: p.name.slice(0, 40) });
    } else if (e.kind === 'siege-won' && e.name) {
      items.push({ key: `${seasonId}_${e.id}`, kind: 'siege', pid: '-', planet: '-', target: cleanName(e.name) });
    }
  }
  return { items, seq };
}

/** Satz zu einer Meldung (Kompanie schon im Text, damit er überall gleich lautet). */
export function newsText(n) {
  const who = `Kompanie ${n.name || 'Unbekannt'}`;
  if (n.kind === 'siege') return `${who} hat die Station von ${n.target || 'einem Rivalen'} zerschlagen.`;
  return `${who} hat ${n.planet || 'einen Planeten'} erobert.`;
}
export const newsIcon = (n) => (n.kind === 'siege' ? '💥' : '🏴');

// ---------- Zustand und Abonnenten ----------
let list = [];
const subs = new Set();
const sublist = new Set();
export const getNews = () => list;
/** Banner-Abonnent: wird mit neuen Meldungen anderer Kompanien aufgerufen. */
export const onNewsToast = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const onNewsList = (fn) => { sublist.add(fn); return () => sublist.delete(fn); };

/**
 * Gelesene Einträge einarbeiten (neueste zuerst, ohne Doppelte). seenAt = bis hierhin schon als Banner gezeigt.
 * Gibt die neu zu zeigenden Meldungen anderer Kompanien zurück (jünger als toastMaxAgeMs).
 */
export function mergeNews(incoming, { selfUid = null, seenAt = 0, now = Date.now() } = {}) {
  const known = new Set(list.map((n) => n.id));
  const fresh = incoming.filter((n) => n && n.id && !known.has(n.id));
  if (!fresh.length) return [];
  list = [...fresh, ...list].sort((a, b) => b.at - a.at).slice(0, NEWS.max);
  const toast = fresh.filter((n) => n.uid !== selfUid && n.at > seenAt && now - n.at < NEWS.toastMaxAgeMs).sort((a, b) => a.at - b.at);
  sublist.forEach((f) => f(list));
  if (toast.length) subs.forEach((f) => f(toast));
  return toast;
}
export const resetNews = () => { list = []; };
