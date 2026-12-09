# Nova Vanguard

Ein Space Idle Game: Crew rekrutieren und upgraden, Teams zusammenstellen und Planeten Zone für Zone erobern.
Läuft im Browser (hochkant am Handy, quer am PC) und später als Android-APK mit OTA-Updates.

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
- `src/components/`: UI
- `src/version.js`: Versionsnummer und Changelog (bei jeder Änderung erhöhen)

## Deployment

Vercel erkennt Vite automatisch (Build `npm run build`, Ausgabe `dist`).

## Roadmap

1. ✅ Spielbarer Kern offline (Zone 1 auf Kepler-7)
2. Online mit Firebase (Login, Cloud-Spielstand)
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
