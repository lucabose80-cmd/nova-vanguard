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
