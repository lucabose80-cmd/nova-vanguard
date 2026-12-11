// Push-Meldungen (FCM) in der APK. Im Browser tut dieses Modul nichts.
// Token wird pro Konto in Firestore (pushTokens/{uid}) abgelegt; gesendet wird über /api/push (Vercel, gratis).
import { Capacitor } from '@capacitor/core';
import { notifyEnabled } from './notify.js';

const supported = () => { try { return Capacitor.isNativePlatform(); } catch { return false; } };
let started = null;

/** Nach dem Anmelden aufrufen. Fragt Erlaubnis, registriert FCM und speichert das Token. */
export async function startPush(uid, saveToken, onPush) {
  if (!supported() || !uid || !notifyEnabled() || started === uid) return false;
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    let p = await PushNotifications.checkPermissions();
    if (p.receive !== 'granted') p = await PushNotifications.requestPermissions();
    if (p.receive !== 'granted') return false;
    await PushNotifications.removeAllListeners();
    await PushNotifications.addListener('registration', (t) => saveToken(uid, t.value).catch(() => {}));
    await PushNotifications.addListener('registrationError', (e) => console.warn('[push]', e));
    await PushNotifications.addListener('pushNotificationReceived', (n) => onPush?.(n));
    await PushNotifications.register();
    started = uid;
    return true;
  } catch (e) {
    console.warn('[push]', e);
    return false;
  }
}

export async function stopPush() {
  started = null;
  if (!supported()) return;
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    await PushNotifications.unregister();
  } catch { /* ignore */ }
}
