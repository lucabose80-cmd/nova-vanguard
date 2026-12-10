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
