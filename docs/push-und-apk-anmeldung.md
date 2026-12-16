# Push-Meldungen und Anmeldung in der APK (alles gratis)

## Was gebaut ist
- **Google-Anmeldung in der APK**: `@capacitor-firebase/authentication` holt nativ das Google-Token (`skipNativeAuth`), angemeldet wird mit dem Web-SDK (`src/online/firebase.js`). Im Browser bleibt das Popup. Gastkonto wird per `linkWithCredential` verknüpft.
- **Push (FCM)**: `@capacitor/push-notifications` registriert das Gerät, Token landet in `pushTokens/{uid}`. Versand ohne Cloud Functions über die Vercel-Funktion `api/push.js` (Vercel Hobby, gratis). Sie braucht nur einen Service-Konto-Schlüssel (kostenlos, Spark genügt).
- **Fallback ohne Server/Push**: Der Verteidiger fragt `alerts/{uid}/items` beim Öffnen, beim Zurückkehren und alle 60 s im Vordergrund ab und zeigt eine lokale Benachrichtigung (`src/online/alerts.js`).
- Echtes Server-Push ohne Server ist nicht möglich (FCM verlangt ein Service-Konto). Cloud Functions bräuchten den Blaze-Tarif, deshalb Vercel-Funktion. Kosten: 0.

## Schema für „Echte Mitspieler" (Angreifer legt an)
`alerts/{zielUid}/items/{id}`: `{ from: uidAngreifer, kind: 'station-raid'|'war-attack'|'siege', text (≤140), arriveAt: ms|null, pushed: false, createdAt: ms }`
Aufruf im Spiel: `cloud.sendAlert(zielUid, { kind, text, arriveAt })` (useCloudSync). Legt den Alarm an und stößt `POST /api/push {targetUid, alertId}` an. Regeln: nur Absender = eigene UID, nicht an sich selbst; Push max. 1× je Alarm und nur innerhalb 10 min.

## Owner-Schritte (einmalig)
1. **Firebase Konsole > Authentication**: Google-Anbieter und Anonym aktivieren; Settings > Autorisierte Domains: `nova-vanguard.vercel.app` (und die verwendete alpha-Domain).
2. **Android-App in Firebase anlegen**: Projekteinstellungen > Eigene Apps > Android, Paketname `de.novavanguard.app`, **SHA-1 und SHA-256 des Release-Keystores** eintragen (`keytool -list -v -keystore <datei> -alias <alias>`; Passwörter wie in den GitHub-Secrets). Auch den Debug-Schlüssel eintragen, wenn Debug-Builds Google-Login testen sollen.
3. `google-services.json` herunterladen und nach `android/app/google-services.json` legen (nicht committen ist ok, sie enthält nur öffentliche Werte; das Gradle-Plugin ist schon verdrahtet).
4. **Service-Konto für Push**: Projekteinstellungen > Dienstkonten > „Neuen privaten Schlüssel generieren". Den JSON-Inhalt in Vercel (Projekt nova-vanguard > Settings > Environment Variables) als `FIREBASE_SERVICE_ACCOUNT` (Production) eintragen. Cloud Messaging API (V1) muss aktiv sein (Standard). Danach develop → main, damit `/api/push` live geht.
5. Firestore-Regeln aus `firestore.rules` neu veröffentlichen (neu: `pushTokens`, `alerts`).
6. **APK lokal bauen** (Actions sind aus): `npm ci && npm run build && npx cap sync android`, dann `android/` in Android Studio öffnen > Build > Generate Signed Bundle/APK (Release, gleicher Keystore wie bisher), oder `cd android && ANDROID_KEYSTORE_FILE=… ANDROID_KEYSTORE_PASSWORD=… ANDROID_KEY_ALIAS=… ANDROID_KEY_PASSWORD=… ./gradlew assembleRelease`. APK in `android/app/build/outputs/apk/release/`, über die alte installieren.
7. Falls Vercel die `vercel.app`-Domain per SSO schützt, muss `/api/push` davon ausgenommen sein (sonst 401 für die App).

## Prüfstand 2026-12-16 (0.9.143)
- Code vollständig: Login nativ, Push-Registrierung mit Kanal `default`, `api/push.js`, Alarm-Abfrage als Rückfall, OTA mit Manifest (`https://nova-vanguard-alpha.vercel.app/`, Produktion nicht SSO-geschützt, Schutz nur für Previews).
- Push-Alarme laufen für Belagerungen (Station) über `useOnline.js`. Angriffe von KI-Banden auf Planeten melden lokale Benachrichtigungen (`native/notify.js`), kein Server-Push nötig.
- **Noch offen beim Owner:** Vercel-Variable `FIREBASE_SERVICE_ACCOUNT` fehlt (nur `SENTRY_AUTH_TOKEN` gesetzt), `google-services.json`, SHA-1/SHA-256 in Firebase, Google-Anbieter und autorisierte Domain `nova-vanguard-alpha.vercel.app` bestätigen, APK neu bauen. In der Cloud-Sitzung lässt sich keine APK bauen (kein Android-SDK, dl.google.com gesperrt).
