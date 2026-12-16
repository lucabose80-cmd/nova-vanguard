# Nova Vanguard

Ein Space Idle Game: Crew rekrutieren und upgraden, Teams zusammenstellen und Planeten Zone für Zone erobern.
Läuft im Browser (hochkant am Handy, quer am PC) und später als Android-APK mit OTA-Updates.


## Dokumentation

- `docs/STAND.md`: Gesamtstand des Spiels (Features, Dateien, Offen-Liste). Bei jedem PR fortschreiben.
- `CLAUDE.md`: Arbeitsregeln für Entwicklung und KI-Sitzungen.

## Entwicklung

```bash
npm install
npm run dev     # lokaler Server
npm test        # Spiellogik-Tests inkl. Balancing-Simulation
npm run build   # Build nach dist/
```

## Aufbau

- `src/game/data.js`: Klassen, Seltenheiten, Welt (Planet > Gebiet > Zone)
- `src/game/engine.js`: reine Spiellogik (Kampf, Rekrutieren, Upgrades, Offline-Fortschritt)
- `src/game/save.js`: lokaler Spielstand (localStorage)
- `src/online/`: Online-Spielstand mit Firebase (Login, Firestore-Abgleich, siehe unten)
- `src/components/`: UI
- `src/version.js`: Versionsnummer und Changelog (bei jeder Änderung erhöhen)

## Deployment

Vercel erkennt Vite automatisch (Build `npm run build`, Ausgabe `dist`).

## Online-Spielstand (Firebase)

- Konfiguration in `src/online/firebaseConfig.js` (öffentliche Web-Werte, alternativ `VITE_FIREBASE_*`, siehe `.env.example`). Leer = Spiel läuft rein lokal.
- Firebase-Konsole: Authentication mit **Google** und **Anonym** aktivieren, Vercel-Domain unter *Autorisierte Domains* eintragen, Firestore anlegen.
- Sicherheitsregeln: `firestore.rules` in der Konsole unter Firestore → Regeln einfügen (oder `firebase deploy --only firestore:rules`).
- Ein Dokument pro Konto: `saves/{uid}` mit dem serialisierten Spielstand (`data`), `saveVersion`, `deviceId`, `clientUpdatedAt`.
- Abgleich (`src/online/sync.js`): Das zuletzt aktiv gespielte Gerät gewinnt. Beim ersten Login wird der lokale Stand hochgeladen; gibt es schon einen Online-Stand und lokal echten Fortschritt, darf man wählen. Geschrieben wird per Transaktion nur, wenn seitdem kein anderes Gerät gespeichert hat. Stände aus einer neueren Save-Version werden nie überschrieben.
- Gespeichert wird jede Minute, solange das Spiel sichtbar ist, und beim Verlassen; beim Zurückkehren wird abgeglichen.
- Hinweis für die Android-APK (Schritt 4): Google-Popup funktioniert in der WebView nicht, dort native Anmeldung (z. B. `@capacitor-firebase/authentication`) nutzen.

## Spieler-Auswertung (Telemetrie)

- Nur aktiv mit Firebase-Konfiguration **und** Zustimmung der Spielerin/des Spielers (Hinweisleiste nach den ersten Gegnern, Schalter in den Optionen). Opt-in, keine Namen/E-Mail/Konto-ID; eine zufällige Geräte-Kennung wird beim Ausschalten gelöscht.
- Sammlung statt Firebase Analytics: spielspezifische Fragen (Zonenzeiten, Bossniederlagen, Teams) sind in Analytics ohne BigQuery kaum auswertbar. Eigene Sammlung `telemetry/{sid}`: ein Dokument pro Sitzung, wird höchstens alle 10 Min. und beim Verlassen überschrieben (ca. 5-12 Schreibzugriffe pro Spielstunde, Gratis-Kontingent 20 000/Tag). Regeln: Spieler dürfen schreiben, nie lesen.
- Auswertung: `node scripts/analyze-telemetry.mjs --project ID --token "$(gcloud auth print-access-token)"` (oder `--file`, `--emulator`). Vergleicht mit Zielkurve und `playtest-report/report.json`; zeigt Engstellen, Abbruchpunkte, Boss-Wände, Funktionsnutzung. Testdaten: `scripts/telemetry-seed.mjs`.

## Roadmap

1. ✅ Spielbarer Kern offline (Zone 1 auf Kepler-7)
2. ✅ Online mit Firebase (Login, Cloud-Spielstand)
3. Schiffe, Eroberung von Planeten/Regionen, Space Fights
4. Android-APK (Capacitor) mit eigenen OTA-Updates

## Figuren-Baukasten

Figuren werden in `src/pixel/rig/` aus Teilen zusammengesetzt (Kopf, Torso, Schulterpanzer, Waffe, Schild) und auf einem gemeinsamen Skelett animiert (Idle, Laufen, Angriff, Treffer, Tod).
Neue Figuren entstehen in `CHARACTERS` (rig.js) nur durch Teile und Farbpalette. Neue Teile sind Text-Raster in `parts.js`.
Vorschau aller Figuren und Frames: `npm run dev` und dann `/preview.html` öffnen.

## Automatischer Playtest (Bots)

```bash
npm run playtest                                   # 4 Bots × 2 Seeds × 24 Spielstunden (~30 s)
npm run playtest -- --hours 72 --seeds 3           # länger
npm run playtest -- --bots optimizer,chaos --quick # nur bestimmte Bots, 2 Spielstunden
```

Vier Bot-Spieler spielen headless über die Engine im Zeitraffer (`tools/playtest/`):
**optimizer** (aktiv, Probekämpfe, Synergien, Fahrzeuge, Krieg), **idler** (alle 2 h kurz online, sonst Offline-Fortschritt),
**brute** (nur Soldaten und Level, keine Konter) und **chaos** (zufällige Aktionen inkl. Entlassen, Reisen, Speichern/Laden, Prestige).
Geprüft werden Invarianten (keine NaN/negativen Credits, Team/Kader/Slots gültig, Speichern/Laden verlustfrei),
Hänger (lange keine neue Zone, keine Einnahmen), der Weiter-Knopf nach dem Gebietsboss und Rekrutieren nach dem Entlassen.
Bericht: `playtest-report/report.md` mit Repro-Befehl je Befund. `npm test` enthält einen kurzen Lauf aller Bots.
Neue Spielaktionen bitte im passenden Bot ergänzen (`tools/playtest/bots.js`).
GitHub Actions (`.github/workflows/playtest.yml`) lässt das bei jedem Push/PR auf `develop`/`main` und täglich laufen; der Bericht steht in der Lauf-Zusammenfassung.
