# CLAUDE.md: Arbeitsregeln für Nova Vanguard

Diese Datei gilt für jede KI-Sitzung und jeden Entwickler, der an diesem Repo arbeitet. Sprache der Spieltexte und der Antworten an den Owner: **Deutsch**.

## Zuerst lesen

1. `docs/STAND.md`: Gesamtstand, Features, Dateien, Offen-Liste. Dort steht, was schon gebaut ist und wo es liegt.
2. `README.md`: Einrichtung, Befehle, Aufbau.
3. `src/version.js`: aktuelle Version und Changelog.
4. Für Detailthemen die passenden Dateien unter `docs/` lesen.

## Pflicht bei jeder Änderung

- **Version und Changelog:** `APP_VERSION` und `CHANGELOG` in `src/version.js` hochzählen und einen Eintrag oben anlegen. `package.json` auf dieselbe Version setzen.
- **`docs/STAND.md` fortschreiben:** Jeder PR, der etwas Neues baut, ändert oder abschließt, trägt das im selben PR in `docs/STAND.md` ein (Features, betroffene Dateien, Regeln, Offen-Liste). Erledigte Punkte aus der Offen-Liste streichen oder als erledigt markieren. Im Änderungsverlauf am Ende eine Zeile ergänzen.
- **Tests:** `npm test` muss grün sein. Bei Änderungen an der Spiellogik zusätzlich den Bot-Playtest lokal laufen lassen (`npm run playtest`, siehe unten).

## Branches und Merges

- Jedes Thema auf einem eigenen Branch. PR **gegen `develop`**, nicht gegen `main`.
- Nach grünen Tests darf der PR selbst gemergt werden.
- `main` wird nur gebündelt aus `develop` übernommen, wenn getestet und stabil (Vercel-Limit von 100 Deploys am Tag, gebaut wird nur `main`).
- Parallele Threads ändern oft `src/version.js` und `package.json`. Vor dem Merge `develop` einmischen, Konflikte dort von Hand auflösen und die nächste freie Versionsnummer nehmen.
- Keine Force-Pushes auf fremde oder bereits gemergte Branches.

## Tests und Playtests

- Tests und Bot-Playtests laufen **lokal** (im Thread oder auf dem Rechner), **nicht** über GitHub Actions. Die Workflows `android.yml` und `playtest.yml` sind nur noch manuell startbar; Actions soll keine Kosten und kein Kontingent verbrauchen.
- Ein voller Playtest dauert rund 30 Minuten. Nicht im Hintergrund starten und den Turn beenden: Der Prozess wird dabei gestoppt. Entweder vollständig im Vordergrund laufen lassen oder in Gruppen aufteilen (`--bots <gruppe>`, siehe `tools/playtest/`).
- Neue Spielaktionen im passenden Bot in `tools/playtest/bots.js` ergänzen, sonst testet sie niemand.

## Spielregeln, die der Owner festgelegt hat

- **Handy zuerst:** Jede neue Funktion muss am Handy übersichtlich und einfach bedienbar sein. Neue Panels als Chip plus Bottom-Sheet, keine langen Textblöcke im Tab, Tippflächen mindestens etwa 40 px hoch.
- **Jeder Bonus braucht eine eigene, sichtbare Mechanik.** Keine zwei Boni dürfen dasselbe tun (Test in `engine.test.js` prüft doppelte Schlüssel).
- **Fairness:** Aktives Spielen darf mehr bringen, schwächere oder inaktive Spieler dürfen nie aus dem Spiel gedrängt werden. Schutzregeln (70-%-Regel, Underdog-Bonus, Späteinsteiger-Schutz) nicht ohne Rücksprache aufheben.
- **Keine Lootboxen.** Gezielte Anwerbung über den Markt.
- **Das Wort „Purge“ gehört nicht in Spielertexte.** Intern im Code ist es erlaubt, im Spiel heißt das Ereignis per Story-Name (z. B. „Die Verheerung“ als Platzhalter, pro Saison in `SEASON_PLAN` änderbar).
- **Grafik:** Integration vor Effekt. Elemente sollen in Szene und Planet eingebettet sein, mit passendem Licht, Palette und Perspektive. Der Owner bewertet die Grafik später selbst.
- **Große Entscheidungen** (Spieldesign-Richtung, Kosten, Konten, Firebase-Einstellungen) nicht selbst treffen. Alles andere darf selbstständig gebaut und gemerkt werden.

## Entscheidungen, die noch beim Owner liegen

- Firebase: autorisierte Domain, Google- und Anonym-Anbieter, neue `firestore.rules` veröffentlichen.
- Push/APK: Schritte in `docs/push-und-apk-anmeldung.md`.
- Telemetrie: Opt-in bleibt; anonyme Zähler ohne Abfrage sind möglich, Entscheidung offen.

## Zum Schluss

Am Ende jeder Aufgabe: `docs/STAND.md` aktualisiert, `npm test` grün, Version und Changelog hochgezählt, PR mit kurzer Beschreibung gegen `develop`.
