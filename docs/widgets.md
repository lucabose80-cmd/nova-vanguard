# Homescreen-Widgets und OTA-Nummer

## OTA-Nummer (fertig, v0.9.45)
`vite.config.js` setzt beim Build `__OTA__ = { id: "<version>+<commit>", time }` und legt `ota-manifest.json` ins Bundle.
Die Optionen zeigen "OTA 0.9.45+abc1234 · Datum". Gleiche Nummer = gleicher Web-Stand, egal wie alt die APK-Hülle ist.

## Widgets
- Web: `src/game/widgetSnapshot.js` (JSON-Snapshot, Version 1) und `src/native/widgets.js` (ruft `NovaWidget.update({json})`, alle 30 s, nur in der APK).
- Android: `android/` (Capacitor), Java-Plugin `NovaWidgetPlugin` speichert den Snapshot in SharedPreferences `nova_widget`; zwei Widgets `RunWidget` (Gebiet, Zone x/20, Kader-Icons) und `WarWidget` (Planeten/Gebiete). Tippen öffnet die App.
- Build: `.github/workflows/android.yml` baut eine Debug-APK (Artefakt `nova-vanguard-debug-apk`), ohne Secrets.
- Lokal: `npm run build && npx cap sync android`, dann in `android/` `./gradlew assembleDebug` (braucht Android-SDK).
- Grenze: Widgets zeigen den Stand vom letzten App-Betrieb; im Hintergrund läuft nichts weiter.
- Offen: signierte Release-APK mit festem Schlüssel (Secret, nur nach Rückfrage beim Owner), OTA-Updates der APK.

## Signierte Release-APK (Schlüssel einmalig anlegen)
Der Schlüssel darf nur EINMAL entstehen und nie wechseln, sonst lässt sich keine neue APK über die alte installieren. Er wird lokal erzeugt (nicht im Chat, nicht im Repo) und als Repo-Secrets abgelegt:
```
keytool -genkeypair -v -keystore nova.keystore -alias nova -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 nova.keystore   # Ausgabe = Secret ANDROID_KEYSTORE_BASE64
```
Secrets (GitHub: Settings > Secrets and variables > Actions): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (nova), `ANDROID_KEY_PASSWORD`. Die Datei `nova.keystore` und die Passwörter zusätzlich sicher sichern (Passwortmanager): Secrets sind in GitHub nicht mehr lesbar.
Danach: Actions > Android > Run workflow baut `nova-vanguard-release-apk` (versionCode = Laufnummer).
Absturzmeldungen: laufen über das Sentry der Web-App (src/monitoring.js, im WebView aktiv). Nativer Sentry-Android-SDK ist nicht eingebaut.
