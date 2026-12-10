# Homescreen-Widgets und OTA-Nummer

## OTA-Nummer (fertig, v0.9.44)
`vite.config.js` setzt beim Build `__OTA__ = { id: "<version>+<commit>", time }` und legt `ota-manifest.json` ins Bundle.
Die Optionen zeigen "OTA 0.9.44+abc1234 · Datum". Gleiche Nummer = gleicher Web-Stand, egal wie alt die APK-Hülle ist.

## Widgets (Web-Seite fertig, native Seite noch offen)
Es gibt noch kein `android/`-Projekt und kein Capacitor. Fertig ist die Schnittstelle:
- `src/game/widgetSnapshot.js`: kleiner JSON-Snapshot (Lauf: Planet/Gebiet/Zone x/20, Boss, Kader-Icons; Krieg: gehaltene Planeten/Gebiete).
- `src/native/widgets.js`: ruft alle 30 s `window.Capacitor.Plugins.NovaWidget.update({ json })` auf, nur wenn es das Plugin gibt.

### Nächste Schritte (braucht Android-Studio/CI, keine Konten)
1. `npm i @capacitor/core @capacitor/cli @capacitor/android`, `npx cap init`, `webDir: dist`, `npx cap add android`.
2. Kotlin-Plugin `NovaWidgetPlugin` (`@CapacitorPlugin`, Methode `update`): JSON in SharedPreferences `nova_widget` schreiben und `AppWidgetManager` aktualisieren.
3. Zwei `AppWidgetProvider`: "Lauf" (Gebiet, Zonenbalken, Kader-Icons) und "Krieg" (Planeten x/y, Gebiete). Schlicht: ein Balken plus eine Zeile, Tipp öffnet die App.
4. Bekannte Grenze: Widgets zeigen den Stand beim letzten App-Öffnen/-Betrieb; im Hintergrund läuft nichts weiter (Idle-Simulation offline erst beim Öffnen).
5. APK per GitHub Actions bauen; Signierschlüssel als Secret (kein neues Konto nötig).
