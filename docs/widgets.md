# Homescreen-Widgets, OTA und App-Hub Release-APK

## OTA-Nummer (fertig, v0.9.45)
`vite.config.js` setzt beim Build `__OTA__ = { id: "<version>+<commit>", time }` und legt `ota-manifest.json` ins Bundle.
Die Optionen zeigen „OTA 0.9.158+abc1234 · Datum“ sowie bei nativer Android-App die installierte APK-Version samt Build-Nummer. Gleiche OTA-Nummer = gleicher Web-Stand, egal wie alt die APK-Hülle ist.

## Widgets
- Web: `src/game/widgetSnapshot.js` (JSON-Snapshot, Version 1) und `src/native/widgets.js` (ruft `NovaWidget.update({json})`, alle 30 s, nur in der APK).
- Android: `android/` (Capacitor), Java-Plugin `NovaWidgetPlugin` speichert den Snapshot in SharedPreferences `nova_widget` und öffnet externe Download-Links über `openExternalUrl`; zwei Widgets `RunWidget` (Gebiet, Zone x/20, Kader-Icons) und `WarWidget` (Planeten/Gebiete). Tippen öffnet die App.
- Grenze: Widgets zeigen den Stand vom letzten App-Betrieb; im Hintergrund läuft nichts weiter.

## Signierte Release-APK & App-Hub (v0.9.158)
- Workflow: `.github/workflows/build-android-apk.yml` baut bei nativen Änderungen auf `main` oder per `workflow_dispatch` mit den Repo-Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, optional `ANDROID_GOOGLE_SERVICES_JSON_BASE64`) die fest signierte `NovaVanguard.apk` (`versionCode = 100 + github.run_number`, `versionName = package.json version`).
- Auslieferung: Die APK wird als Workflow-Artefakt (`NovaVanguard-APK`) hochgeladen und auf dem GitHub-Release-Tag `android-latest` für App-Hub (`https://app-hub-nu-lemon.vercel.app`) veröffentlicht.
- In-App Update-Screens: `src/native/apkUpdate.js` prüft beim Start, bei App-Resume und bei Netz-Rückkehr gegen `/api/apps/nova-vanguard`. `src/components/OtaUpdate.jsx` zeigt für APK- und OTA-Updates einen einheitlichen, zentrierten `<dialog>`-Update-Screen (APK-Updates öffnen App-Hub im Systembrowser; OTA-Updates laden das vorbereitete Bundle nach Tipp neu).
- Lokal bauen: `OTA_BUNDLE=0 npm run build && npx cap sync android`, dann in `android/` `./gradlew assembleRelease --no-daemon` (braucht Keystore-Env-Vars und Android-SDK).
- Der Signatur-Schlüssel (`nova.keystore`, Alias `nova`) darf niemals wechseln, sonst lässt sich keine neue APK über eine bestehende Installation legen.
- Absturzmeldungen: laufen über das Sentry der Web-App (`src/monitoring.js`, im WebView aktiv). Nativer Sentry-Android-SDK ist nicht eingebaut.
