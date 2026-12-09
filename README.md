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

## Roadmap

1. ✅ Spielbarer Kern offline (Zone 1 auf Kepler-7)
2. ✅ Online mit Firebase (Login, Cloud-Spielstand)
3. Schiffe, Eroberung von Planeten/Regionen, Space Fights
4. Android-APK (Capacitor) mit eigenen OTA-Updates

## Figuren-Baukasten

Figuren werden in `src/pixel/rig/` aus Teilen zusammengesetzt (Kopf, Torso, Schulterpanzer, Waffe, Schild) und auf einem gemeinsamen Skelett animiert (Idle, Laufen, Angriff, Treffer, Tod).
Neue Figuren entstehen in `CHARACTERS` (rig.js) nur durch Teile und Farbpalette. Neue Teile sind Text-Raster in `parts.js`.
Vorschau aller Figuren und Frames: `npm run dev` und dann `/preview.html` öffnen.
