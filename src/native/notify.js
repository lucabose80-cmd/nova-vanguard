// Lokale Benachrichtigungen in der APK (Capacitor LocalNotifications): Basis-Mission fertig,
// Überfall auf die Basis. Geplant wird beim Verlassen der App, beim Zurückkehren wird alles gelöscht.
// Im Browser tut dieses Modul nichts. Schalter in den Optionen (Standard: an).
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { incomingLabel } from '../game/war.js';
import { expStatus, MISSIONS, raidsActive, getBase } from '../game/base.js';

const KEY = 'nova-vanguard-notify';
export const notifySupported = () => {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
};
export const notifyEnabled = () => {
  try { return localStorage.getItem(KEY) !== '0'; } catch { return true; }
};
export function setNotifyEnabled(on) {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* ignore */ }
  if (on) askPermission();
  else cancelAll();
}

/** Reine Planung: welche Meldungen zu welchen Zeitpunkten (ms) anstehen. */
export function notifyPlan(state, now = Date.now()) {
  const out = [];
  expStatus(state, now).forEach((e) => {
    if (e.ready) return;
    const m = MISSIONS[e.type] ?? MISSIONS.recon;
    out.push({ id: 100 + e.index, at: now + e.left * 1000, title: `${m.icon} ${m.name} abgeschlossen`, body: 'Deine Crew ist zurück in der Basis. Beute abholen!' });
  });
  if (raidsActive(state)) {
    const base = getBase(state);
    const left = Math.max(60, base.raidClock ?? 0);
    // Luftschlag-Schild: Überfälle fallen aus, solange er hält
    if (!(base.shield > left)) out.push({ id: 1, at: now + left * 1000, title: '🔥 Gegner greifen die Basis an', body: 'Schau nach, ob deine Verteidiger halten.' });
  }
  // Feindliche Flotten im Anflug auf den Krieg: Warnung kurz vor der Ankunft (2 Min. vorher, sonst bei Ankunft)
  const war = state.war;
  (war?.incoming ?? []).forEach((i) => {
    const left = i.arrive - (war.time ?? 0);
    const lead = left > 180 ? left - 120 : left;
    out.push({ id: 300 + (i.id % 50), at: now + lead * 1000, title: '🚨 Feindliche Flotte im Anflug', body: `Ziel: ${incomingLabel(i)}. Garnison prüfen, Alarm geben!` });
  });
  const rd = state.siege?.raid?.inc;
  if (rd) {
    const left = rd.arrive - (war?.time ?? 0);
    const lead = left > 180 ? left - 120 : left;
    out.push({ id: 390, at: now + lead * 1000, title: '🚨 Angriff auf deine Station', body: `${rd.name} greifen an. Kreuzer bereit machen, Alarm geben!` });
  }
  const oi = state.occRaid?.inc;
  if (oi) {
    const left = oi.arrive - (state.occRaid.t ?? 0);
    const lead = left > 180 ? left - 120 : left;
    out.push({ id: 391, at: now + lead * 1000, title: '🚨 Angriff auf einen eroberten Planeten', body: `${oi.name} greifen an. Garnison einteilen, Alarm geben!` });
  }
  if (war?.op && war.op.left > 0) out.push({ id: 2, at: now + war.op.left * 1000, title: '🚀 Operation abgeschlossen', body: 'Dein Einsatzteam hat das Ziel erreicht. Ergebnis ansehen.' });
  return out.filter((n) => n.at > now + 5000).sort((a, b) => a.at - b.at);
}

export async function askPermission() {
  if (!notifySupported()) return false;
  try {
    const p = await LocalNotifications.checkPermissions();
    if (p.display === 'granted') return true;
    return (await LocalNotifications.requestPermissions()).display === 'granted';
  } catch { return false; }
}

export async function cancelAll() {
  if (!notifySupported()) return;
  try {
    const { notifications } = await LocalNotifications.getPending();
    if (notifications.length) await LocalNotifications.cancel({ notifications });
  } catch { /* ignore */ }
}

export async function scheduleFor(state, now = Date.now()) {
  if (!notifySupported() || !notifyEnabled()) return 0;
  const plan = notifyPlan(state, now);
  try {
    await cancelAll();
    if (!plan.length || (await LocalNotifications.checkPermissions()).display !== 'granted') return 0;
    await LocalNotifications.schedule({
      notifications: plan.map((n) => ({ id: n.id, title: n.title, body: n.body, schedule: { at: new Date(n.at), allowWhileIdle: true } })),
    });
    return plan.length;
  } catch { return 0; }
}
