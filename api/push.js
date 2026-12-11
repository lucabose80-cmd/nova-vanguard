// Vercel-Funktion (Hobby, gratis): sendet eine FCM-Push-Nachricht an den Verteidiger eines Angriffs.
// Kein Cloud-Functions-/Blaze-Tarif nötig. Benötigt die Umgebungsvariable FIREBASE_SERVICE_ACCOUNT
// (JSON-Schlüssel eines Firebase-Service-Kontos), siehe docs/push-und-apk-anmeldung.md.
// Missbrauchsschutz: Der Aufrufer muss einen gültigen Firebase-ID-Token haben, und es muss ein frischer,
// noch nicht gepushter Alarm von genau diesem Aufrufer an das Ziel in Firestore existieren (max. 1 Push je Alarm).
import { createSign } from 'node:crypto';

const PROJECT = process.env.FIREBASE_PROJECT_ID || 'nova-vanguard-ddaa6';
const WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY || 'AIzaSyAS_EckRk9QCdQ9mrUnQOTOEiT1xdI-xmE'; // öffentlich
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const MAX_AGE_MS = 10 * 60 * 1000;

const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3300,
  })}`;
  const sig = createSign('RSA-SHA256').update(unsigned).sign(sa.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  if (!r.ok) throw new Error(`token ${r.status}`);
  return (await r.json()).access_token;
}

const val = (f) => (f ? f.stringValue ?? f.integerValue ?? f.booleanValue ?? null : null);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) return res.status(503).json({ error: 'push-not-configured' });
    const sa = JSON.parse(raw);
    const idToken = (req.headers.authorization || '').replace(/^Bearer /, '');
    const { targetUid, alertId } = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    if (!idToken || typeof targetUid !== 'string' || typeof alertId !== 'string' || /[/\s]/.test(targetUid + alertId)) return res.status(400).json({ error: 'bad-request' });

    // Aufrufer prüfen (Google bestätigt das Token)
    const who = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${WEB_API_KEY}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken }),
    });
    if (!who.ok) return res.status(401).json({ error: 'auth' });
    const callerUid = (await who.json()).users?.[0]?.localId;
    if (!callerUid || callerUid === targetUid) return res.status(401).json({ error: 'auth' });

    const at = await accessToken(sa);
    const H = { authorization: `Bearer ${at}`, 'content-type': 'application/json' };
    const alertUrl = `${FS}/alerts/${targetUid}/items/${alertId}`;
    const a = await fetch(alertUrl, { headers: H });
    if (!a.ok) return res.status(404).json({ error: 'no-alert' });
    const f = (await a.json()).fields ?? {};
    if (val(f.from) !== callerUid || val(f.pushed) === true || Date.now() - Number(val(f.createdAt)) > MAX_AGE_MS) return res.status(403).json({ error: 'not-allowed' });

    // Doppelversand verhindern, bevor gesendet wird
    await fetch(`${alertUrl}?updateMask.fieldPaths=pushed`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { pushed: { booleanValue: true } } }) });

    const t = await fetch(`${FS}/pushTokens/${targetUid}`, { headers: H });
    if (!t.ok) return res.status(200).json({ sent: false, reason: 'no-token' });
    const token = val((await t.json()).fields?.token);
    if (!token) return res.status(200).json({ sent: false, reason: 'no-token' });

    const kind = val(f.kind);
    const title = kind === 'siege' ? '🚨 Belagerung deiner Station' : kind === 'war-attack' ? '🚨 Angriff auf deinen Planeten' : '🚨 Angriff auf deine Station';
    const m = await fetch(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, {
      method: 'POST',
      headers: H,
      body: JSON.stringify({ message: { token, notification: { title, body: val(f.text) || 'Ein Mitspieler greift an. Alarm geben!' }, android: { priority: 'HIGH', notification: { channel_id: 'default' } } } }),
    });
    return res.status(200).json({ sent: m.ok });
  } catch (e) {
    return res.status(500).json({ error: 'server' });
  }
}
