// Angriffs-Alarme zwischen Mitspielern (gratis, ohne Cloud Functions).
// Ablauf: Angreifer -> alerts/{ziel}/items/{id} in Firestore -> (a) POST /api/push (Vercel-Funktion, FCM)
// weckt das Handy des Verteidigers, (b) Fallback: der Verteidiger fragt beim Öffnen/Zurückkehren selbst ab.
// Schema: docs/push-und-apk-anmeldung.md. Die Spielanbindung (wann ein Alarm entsteht) liefert "Echte Mitspieler".
import { LocalNotifications } from '@capacitor/local-notifications';
import { notifySupported, notifyEnabled } from '../native/notify.js';

const SEEN_KEY = 'nova-vanguard-alerts-seen';
export const ALERT_KINDS = ['station-raid', 'war-attack', 'siege'];
export const PUSH_BASE = import.meta.env?.VITE_PUSH_BASE || 'https://nova-vanguard-alpha.vercel.app';

let api = null;
const fb = () => (api ??= import('./firebase.js'));

export const lastSeen = () => { try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { return 0; } };
const markSeen = (t) => { try { localStorage.setItem(SEEN_KEY, String(t)); } catch { /* ignore */ } };

/** Reine Logik: Titel/Text einer Meldung (auch für lokale Benachrichtigung). */
export function alertMessage(a) {
  const title = a.kind === 'siege' ? '🚨 Belagerung deiner Station' : a.kind === 'war-attack' ? '🚨 Angriff auf deinen Planeten' : '🚨 Angriff auf deine Station';
  return { title, body: a.text || 'Ein Mitspieler greift an. Alarm geben!' };
}

/** Angreifer: Alarm anlegen und Push anstoßen. Fehler beim Push sind unkritisch (Fallback = Abfrage beim Öffnen). */
export async function sendAttackAlert(fromUid, targetUid, alert) {
  if (!fromUid || !targetUid || fromUid === targetUid || !ALERT_KINDS.includes(alert.kind)) return null;
  const f = await fb();
  const id = await f.createAlert(fromUid, targetUid, alert);
  try {
    const token = await f.getIdToken();
    await fetch(`${PUSH_BASE}/api/push`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ targetUid, alertId: id }),
    });
  } catch { /* kein Push möglich */ }
  return id;
}

/**
 * Verteidiger: neue Alarme abholen (beim Öffnen, Zurückkehren, alle 60 s im Vordergrund).
 * In der APK wird dazu eine lokale Benachrichtigung gezeigt, sonst liefert der Aufrufer ein Banner.
 */
export async function pollAlerts(uid, onAlert) {
  if (!uid) return [];
  const f = await fb();
  const since = lastSeen();
  const list = (await f.fetchAlerts(uid, since)).reverse();
  if (!list.length) return [];
  markSeen(Math.max(...list.map((a) => a.createdAt ?? 0)));
  list.forEach((a) => onAlert?.(a));
  return list;
}

export async function showLocal(a) {
  if (!notifySupported() || !notifyEnabled()) return;
  try {
    const m = alertMessage(a);
    await LocalNotifications.schedule({ notifications: [{ id: 5000 + Math.floor(Math.random() * 4000), title: m.title, body: m.body }] });
  } catch { /* ignore */ }
}
