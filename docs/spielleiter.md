# Spielleiter: Auftrag für einen KI-Lauf

Diese Datei ist der vollständige Auftrag. Ein Lauf braucht nichts anderes: Sie funktioniert als geplante Aufgabe (Claude), in Antigravity oder von Hand („Lies docs/spielleiter.md und führe den Spielleiter-Lauf aus“).

## Wann

- **Von Hand, jederzeit.** Am besten in der **Funkstille** (die ersten 2 Tage jeder Saison, Phase `calm`). Dann ist das Ergebnis der letzten Saison fest, und die Story darf es erst danach erzählen. Ein zweiter guter Zeitpunkt ist kurz vor dem Ende der Saison, um die übernächste Art vorzubereiten.
- Mehrmals laufen schadet nicht: Bereits Eingetragenes wird nur ergänzt, nicht verdoppelt.
- Saisonplan: `src/game/season.js` (`SEASON.epoch`, `phases`). Eine Saison dauert 30 Tage: 2 Funkstille, 21 Rückeroberung, 4 Vorboten, 3 Invasion. Jede Saison ist ein Jahr der Spielwelt (Saison 1 = 412 NZ).

## Was du tust (in dieser Reihenfolge)

1. **Repo vorbereiten:** `git fetch origin develop`, neuer Branch `claude/spielleiter-<saison>-<zeitstempel>` von `origin/develop`, `npm ci`.
2. **Welt lesen.**
   - Telemetrie: `node scripts/analyze-telemetry.mjs --project <FIREBASE-ID> --token "$(gcloud auth print-access-token)" --out /tmp/welt.md` (ohne Zugang: `--file`, falls ein Export vorliegt). Wichtig sind die Saisonfelder je Spieler: `season.galaxy` (0 bis 2), `season.points`, `season.last` (Ergebnis der Vorsaison), `season.kind`, `season.joined`.
   - Gibt es keine Online-Daten: Schreib nur `STORY_EXTRA` mit allgemeinen Zeilen oder brich ab und melde es. Erfinde keine Spielerzahlen.
   - Lies `src/game/chronicleData.js` (bisherige Weltgeschichte) und `src/game/purgeKinds.js` (Arten, Ton, Längen).
3. **Ergebnis der letzten Saison eintragen** in `WORLD_CHRONICLE[<id>]`:
   - `outcome`: das gemeinsame Galaxie-Ergebnis (0 Überrannt, 1 Gehalten, 2 Zurückgeschlagen). Regel: Median von `season.last.galaxy` aller Spieler, die in der Saison Punkte hatten. Bei weniger als 3 aktiven Spielern das Maximum.
   - `note`: ein Satz, was wirklich geschah. Gute Quellen sind Rekorde (meiste Wellen, längste Bastion), Wendepunkte (Galaxie-Stufe in den letzten Stunden erreicht) und auffällige Zahlen (Neuzugänge, Verluste). **Keine echten Namen oder Konten-IDs**, nur Kompanie-Spitznamen, die du erfindest, oder Rollen („eine Kompanie aus Neuankömmlingen“).
4. **Story fortschreiben** in `STORY_EXTRA[<id>]` (laufende oder nächste Saison), Schlüssel `calm`, `reconquest`, `omens` oder `purge`, je ein bis zwei Sätze. Sie werden an das Kapitel angehängt. Darin auf den Stand der Welt eingehen: wer hat aufgeholt, welche Planeten umkämpft sind, ob viele Neue dazukamen.
5. **Nächste Arten wählen (Zufall mit Richtung).** Ohne Eintrag wählt das Spiel selbst eine zufällige Art (für alle gleich, nie zweimal hintereinander). Du darfst die **übernächste** Saison (nie die laufende) in `SEASON_PLAN` in `season.js` festlegen: `<id>: { kind: '<art>' }`. Würfle, aber gewichtet:
   - Nach **Zurückgeschlagen**: eher härter (`hunt` oder eine neue, härtere Art). Der Gegner lernt.
   - Nach **Überrannt**: eher eine Art mit Idle-Weg (`ashstorm` = Bastion, `silence` = Funk), damit sich alle erholen.
   - Nach **Gehalten**: frei würfeln.
   - Wenn eine Art in der Telemetrie auffällig leicht oder schwer war, passe mit Werten im Plan-Eintrag nach (wie ein Balancing-Patch), z. B. `defense: { waveChance: 0.65 }`.
6. **Optional: neue Art erschaffen**, wenn es in die Story passt (z. B. als Antwort auf einen Triumph). Eintrag in `CUSTOM_KINDS` in `chronicleData.js`:
   ```js
   rift: {
     base: 'hunt',                 // Werte, Grafik und fehlende Texte kommen von dieser Art
     rotate: true,                 // darf danach auch zufällig vorkommen ...
     since: 7,                     // ... aber erst ab dieser Saison (Pflicht für rotate, nie die laufende: sonst würfeln sich vergangene Saisons um)
     eventName: 'Der Riss', enemyName: 'Die Kinder des Risses',
     tagline: 'Ein Satz für das Banner.',
     rule: 'Der Twist in einem Satz, für das Handy.',
     focus: 'bastion',             // waves | bastion | donate | scout | null
     overrides: { defense: { bastionRate: 1.5 } },
     names: ['Name für den 2. Auftritt', '…'], leaders: ['Anführer 1', 'Anführer 2'],
     effects: [],                  // Welt-Effekte, z. B. { type: 'planetCollapse', planet: 'w3' } (nur, wenn ein System sie umsetzt)
     story: { omens: '…', finale: '…', after: ['Überrannt …', 'Gehalten …', 'Zurückgeschlagen …'], chronicle: 'Ein Satz.' },
   },
   ```
   Werte werden auf die Grenzen in `purgeKinds.js` (`LIMITS`) gedeckelt. Fehlende oder ungültige Felder kommen von `base`. Eine neue Art nur einplanen, wenn sie komplette Texte hat.
7. **Prüfen:** `npx vitest run` muss grün sein. Kurz ansehen: `node -e` oder ein Test, der `chapter()` für die betroffenen Phasen ausgibt.
8. **Abgeben:** In `src/version.js` `APP_VERSION` um eins erhöhen und einen CHANGELOG-Eintrag schreiben („Chronik: …“, ohne Spoiler zur nächsten Art). Commit, Push, PR gegen `develop`. Nach grünen Checks selbst mergen. Die Texte kommen per OTA zu allen Spielern.
9. **Bericht** (in der Aufgabe oder im Chat, 5 bis 10 Zeilen): Ergebnis der Saison mit Begründung, die neuen Story-Zeilen, die gewählte Art und warum, Auffälligkeiten aus der Telemetrie.

## Ton und Regeln für Texte

- Deutsch, militärisch, Söldner-Ton, rau und knapp. Eigene Welt: nichts aus Star Wars, Helldivers oder anderen Spielen übernehmen (keine Namen, Orte, Begriffe).
- Kurz fürs Handy: höchstens 3 Sätze pro Eintrag.
- Namen von Ereignissen und Anführern als Artikel plus Hauptwort („Der Riss“, „Die Große Stille“), keine ganzen Sätze: Das Spiel beugt sie im Text („nach dem Riss“, „gegen die Große Stille“).
- Zeitrechnung: „Jahr 415 NZ“ (NZ = nach dem Zusammenbruch). Monate: Frostmond, Saatmond, Sturmmond, Blütmond, Glutmond, Erntemond, Rostmond, Nebelmond, Aschmond, Schattmond, Eismond, Wendmond.
- Fraktionen: Legion, Androiden, Xeno, Piraten, Aschenorden, Helix-Konzern (siehe `src/game/lore.js`). Heimat aller Spieler ist Kepler-7.
- Die Funkstille verrät den Ausgang der Vorsaison nie, erst die Rückeroberung tut das.
- Neue Spieler sollen sich willkommen fühlen: Die Geschichte erwähnt Neuankömmlinge als Verstärkung, nicht als Nachzügler.
- Nie Spielwerte außerhalb von `SEASON_PLAN` und `CUSTOM_KINDS` ändern. Keine Änderungen an Spielständen, Firebase-Regeln oder Code-Logik. Wenn etwas fehlt, melde es im Bericht.

## Wo was steht

| Datei | Inhalt |
|---|---|
| `src/game/chronicleData.js` | `WORLD_CHRONICLE`, `STORY_EXTRA`, `CUSTOM_KINDS`, `PREHISTORY`: hier schreibst du |
| `src/game/season.js` | `SEASON`, `SEASON_PLAN` (Art und Werte je Saison), Phasen |
| `src/game/purgeKinds.js` | feste Arten mit Texten, `LIMITS`, Zufallsauswahl |
| `src/game/honors.js` | Ehrentitel; in `WORLD_CHRONICLE[id]` darfst du `honors: [{ honor, who, pl?, line? }]` (honor: defense, bastion, supply, scout, raider; who mit Artikel klein, z. B. „die Nachtfalken“) oder `companies: [{ name, pl?, stats: { points, bastionHours, donated, scouts, raids } }]` (echte Werte) eintragen |
| `src/game/annals.js` | Annalen (Story-Archiv) |
| `src/game/story.js` | wie Kapitel, Chronik und Neueinsteiger-Text gebaut werden |
| `scripts/analyze-telemetry.mjs` | Auswertung der Online-Daten |
