# Bildgenerierung mit Nano Banana: Konzept und Pipeline

Stand 2026-12-16 (v0.9.151). **Vorbereitet, noch kein Bild erzeugt, kein Geld ausgegeben.** Der Stil ist noch offen (Owner).
Werkzeuge: `tools/imagegen/` (Bedienung siehe `tools/imagegen/README.md`).

## Grundsätze

- **Nie Generierung zur Laufzeit.** Alle Bilder entstehen vorab am Rechner, werden geprüft, freigegeben und als WebP unter `public/art/` mit dem Spiel ausgeliefert (auch per OTA). Spieler lösen nie einen API-Aufruf aus, das Spiel braucht keinen Schlüssel.
- **Kein Schlüssel im Repo.** `generate.mjs` liest nur `GEMINI_API_KEY` (oder `GOOGLE_API_KEY`) aus der Umgebung. `tools/imagegen/out/` ist in `.gitignore`.
- **Prüfordner mit Freigabe.** Rohbild (`out/raw/`) → zerschneiden/freistellen (`out/review/`) → Owner oder Thread schaut drüber → `approve.mjs` kopiert nach `public/art/` und schreibt `public/art/manifest.json`. Nur Freigegebenes kommt ins Spiel.
- **Integration vor Effekt** (Owner-Regel): ein Stil-Anker (2-3 freigegebene Bilder) geht bei jedem Auftrag als Referenz mit. Festes Licht (oben links, kühles Randlicht rechts), feste Perspektive (Seitenansicht leicht von oben, Crew schaut nach rechts, Gegner nach links), Palette je Gebiet. Bodenschatten, Farbstimmung je Gebiet und Zone (Verdüsterung, roter Bosshimmel) legt weiterhin der Code darüber, damit Figuren und Hintergrund wie aus einem Guss wirken.
- **Freisteller auf Magenta.** Bildmodelle liefern echte Transparenz nicht zuverlässig. Daher wird auf flachem `#FF00FF` erzeugt und in `slice.py` freigestellt (inkl. Farbsaum-Korrektur).
- **Dateigrößen im Blick.** Figurenteile max. 256 px, Hintergründe max. 1280 px, WebP Qualität 82. Ziel unter ~15 MB für alles; später je Gebiet nachladen, damit das OTA-Paket klein bleibt.

## Preise und Budget (geprüft 2026-12-16)

| Größe | Standard | Batch (halber Preis, langsamer) |
|---|---|---|
| 1K | 0,0336 $ | 0,0168 $ |
| 2K | 0,0504 $ | 0,0252 $ |
| 4K | 0,113 $ | 0,0567 $ |

Quelle: [ai.google.dev/pricing](https://ai.google.dev/pricing), [techjacksolutions: Nano Banana 3](https://techjacksolutions.com/ai-tools/google-gemini/nano-banana-3-pricing-and-api/). Referenzbilder kosten zusätzlich Eingabe-Tokens (~1120 je Bild, in der Schätzung vorsichtig mit 2 $/Mio. Tokens angesetzt). Ein Gratis-Kontingent für die Bildmodelle gibt es laut Preisseite nicht. Modell-ID laut Quellen `gemini-nano-banana-3`, vor dem ersten Lauf in AI Studio bestätigen (`IMAGEGEN_MODEL`).

**Zugang in der Claude-Umgebung (geprüft 2026-12-16):** Der Schlüssel ist in der Umgebung hinterlegt und wird unterwegs eingesetzt, es gibt keine Variable. Aufruf mit `--proxy-key` statt `GEMINI_API_KEY`. Modelle sichtbar, u. a. `gemini-nano-banana-3`. Der erste Testauftrag wurde mit 429 abgelehnt: Die Ausgabenobergrenze des AI-Studio-Projekts ist erreicht bzw. steht auf 0. Es wurde nichts berechnet. Danach hat der Owner die Obergrenze erhöht.

**Erster echter Lauf (2026-12-16):** 1 Testbild (1K) und 6 Fraktions-Stilblätter (2K, Stil `konzept`), Listenpreis zusammen ca. 0,34 $. Ergebnisse im Projektordner `nova-vanguard/stilblaetter/`. Wichtig: Das Modell „denkt“ vor dem Bild (rund 700 Denk-Tokens je Bild, als Text-Ausgabe berechnet), die tatsächlichen Kosten liegen daher etwas über den Bildpreisen; vor großen Läufen in AI Studio die echte Abrechnung ansehen und `RETRY_FACTOR` bzw. Preise anpassen. Node braucht in der Claude-Umgebung `NODE_USE_ENV_PROXY=1`.

**Vor dem ersten Lauf prüfen (Owner):** Gilt das Guthaben von ~40 € (Antigravity/Google) für die Gemini API (AI-Studio-Abrechnung)? Falls es nur in der Antigravity-Oberfläche nutzbar ist, funktioniert die Pipeline trotzdem: Bilder dort erzeugen, als `out/raw/<job-id>.png` ablegen, ab `slice.py` geht alles gleich.

**Ausgabenlimit (Empfehlung):**
1. Eigenes Google-Cloud-Projekt nur für Bilder, eigener API-Schlüssel, nach Gebrauch löschbar.
2. **Ausgabenobergrenze in AI Studio** (https://aistudio.google.com/spend): AI Studio hat eine harte Obergrenze je Projekt und Monat, die Anfragen darüber ablehnt (Fehler 429 „exceeded its monthly spending cap“). Empfehlung: 10 € pro Monat, bei Bedarf schrittweise erhöhen. Ein zusätzlicher Budget-Alarm in Google Cloud Billing warnt nur.
3. Deshalb harte Bremse im Skript: höchstens 3 $ je Lauf, 35 $ gesamt (`IMAGEGEN_MAX_RUN_USD`, `IMAGEGEN_MAX_TOTAL_USD`), jeder Aufruf steht in `out/ledger.json`. `generate.mjs` ist ohne `--live` immer ein Probelauf, und ohne freigegebenen Stil erzeugt es nur die Stilproben.

## Mengenschätzung (aus den Spieldaten gezählt)

`node tools/imagegen/plan.mjs` zählt direkt aus `data.js`, `planetData.js`, `shipData.js` und `cutscenes.js`. Stand 0.9.147:

| Gruppe | Bilder | Teile | Inhalt |
|---|---|---|---|
| Stilproben | 12 | 12 | 3 Stile × 4 gleiche Motive (Figur, Gegner, Hintergrund, Planet) |
| Crew | 72 | 576 | 12 Unterklassen × 6 Herkünfte, je Bogen 4×2: ganz, Kopf, Torso, 2 Arme, Beine, Waffe, Porträt |
| Gegner | 29 | 232 | jede Gegnerart als Teile-Bogen |
| Bosse | 10 | 80 | 10 Gebietsbosse in 2K |
| Fahrzeuge | 15 | 60 | Rumpf, Turm, Fahrwerk; Fraktions-Skins per Palette im Code |
| Schiffe/Stationen | 17 | 68 | Schiffsklassen, Kreuzertypen, Stations-Ausrichtungen, Fraktionsflotten |
| Hintergründe | 50 | 50 | je Gebiet ein Himmel + je Abschnitt eine Bodenebene (Parallaxe) |
| Lager/Basis | 6 | 6 | Ausbaustufen |
| Planeten | 51 | 60 | 12 Typen × 4 Grundtexturen + Ebenen für Wolken, Ringe, Krater |
| Szenen/Events | 76 | 76 | 38 Zwischensequenz-Themen × (Bildtafel + freigestelltes Motiv) |
| Fraktions-Stilblätter | 6 | 24 | Einheit, Fahrzeug, Raumschiff, Station je Fraktion |
| UI-Symbole | 4 | 64 | 4 Bögen à 16 (optional, die Pixel-Schrift gibt es schon) |
| **Summe** | **348** | **~1300** | |

**Kosten:** einmal alles 14,74 $ (Standard) bzw. 7,37 $ (Batch). Mit der Annahme, dass jedes Bild im Schnitt zweimal erzeugt wird, bis es passt: **~29,50 $ Standard, ~15 $ Batch.** Das Budget von ~40 € (~45 $) reicht also für das ganze Spiel einmal komplett, mit Luft für einen zweiten Anlauf bei einzelnen Gruppen. Neue Inhalte später (neue Klasse, neues Gebiet) kosten jeweils Cent-Beträge.

Batch ist im Skript noch nicht eingebaut (nur Einzelaufrufe). Wird erst ergänzt, wenn der Stil steht und Massenläufe anstehen.

## 1) Wie gehen Animationen?

Drei Wege, im Vergleich:

| Weg | Wie | Gut für | Problem |
|---|---|---|---|
| **A: Einzelbilder (Frames)** | KI malt 4-8 Bilder einer Bewegung als Bogen | Explosionen, Mündungsfeuer, Einschläge, Portal | Figuren „flackern“: jedes Bild weicht leicht ab (Gesicht, Rüstung). Teuer je Bewegung × Figur |
| **B: Bestehendes Skelett (Teile-Animation)** | KI malt die Figur in Teilen (Kopf, Torso, Arme, Beine, Waffe). Das vorhandene Rig in `src/pixel/rig/` bewegt sie wie heute: Idle, Laufen, Angriff, Treffer, Tod | alle Figuren, Gegner, Bosse, Fahrzeuge | Teile müssen an Gelenken sauber passen, daher feste Bogen-Vorlage |
| **C: Code-Effekte** | Wippen, Rückstoß, Aufblitzen, Wackeln, Partikel, Licht, Parallaxe, Kamerafahrt | alles, was „lebt“: Schilde, Funken, Rauch, Wetter | keins, kostet kein Geld |

**Empfehlung: B + C für alles, A nur für Effekte**, bei denen kleine Abweichungen nicht stören. So bleibt jede Figur in jeder Bewegung dieselbe, und neue Bewegungen kosten keine neuen Bilder.

## 2) Konsistente Zwischensequenzen und Event-Bilder

Ja, das geht, mit drei Regeln:

1. **Figuren-Bibel:** Für wiederkehrende Figuren (Kommandant, Fraktionsführer, Kernmutter, Invasionsgegner) wird einmal ein Referenzbogen erzeugt und freigegeben. Er geht bei jeder Szene als Referenzbild mit, so bleiben Gesicht, Rüstung und Farben gleich.
2. **Szenen als Ebenen statt Komplettbild:** Jede Szene = Bildtafel (Hintergrund, 2K) + freigestelltes Motiv (Figur/Schiff/Objekt). Der Code setzt sie zusammen, legt Licht und Farbstimmung drüber und bewegt sie (langsamer Zoom, Schwenk, Parallaxe, Partikel, Aufblitzen). Das wirkt wie ein animierter Comic und passt zum heutigen `Cutscene.jsx` (Tippen = weiter, Überblenden).
3. **Ort passt automatisch:** Event-Szenen (Station angegriffen, Planet erobert, Invasion) nehmen den Hintergrund des **echten Orts** aus dem Vorrat (Planetentyp, Gebiet), passend zu `place.js`. So braucht nicht jedes Ereignis × jeder Ort ein eigenes Bild.

Echte Videos (z. B. Veo) sind teuer, schwer konsistent zu halten und machen das OTA-Paket groß; dafür keine Empfehlung.

## 3) Neue Planeten und Systeme, wenn die Galaxie wächst

Die Galaxie wächst mit der Spielerzahl (`galaxySize.js`, `galaxyGen.js`, Planeten deterministisch aus Seeds). Bilder dafür:

- **Vorab-Vorrat:** 12 Planetentypen × 4 Grundtexturen (Rundum-Projektion 2:1). Die passen direkt in `renderSphere` in `src/pixel/planetSurface.js`, der Globus dreht sie wie heute.
- **Varianten aus Ebenen und Paletten:** Aus dem Seed des Planeten wählt der Code Grundtextur, Farbton-Drehung (gibt es schon: `world.lookOf`), Wolkenebene, Ringe, Krater, Achsneigung, Lichtfarbe des Sterns. 48 Texturen × 6 Farbtöne × 3 Wolken × Ringe ja/nein ergibt mehrere tausend unterscheidbare Planeten. Die Galaxie hat heute höchstens rund 60 Planeten, auch mit 12 Spielern.
- **Gebietsszenen** (Bodenebene je Planetentyp) kommen ebenfalls aus dem Vorrat und werden per Palette an den Planeten angepasst.
- **Nachschub:** Reicht der Vorrat irgendwann nicht mehr (z. B. ein neuer Planetentyp), wird er offline mit derselben Pipeline aufgefüllt und per OTA ausgeliefert. Nie zur Laufzeit.

## 4) Überarbeitung aller Ebenen (Owner 2026-12-16)

Nach dem Stilentscheid wird das ganze Spiel überarbeitet, **zuerst an einem Beispiel**. Drei Ebenen:

1. **Vollbild-Karte** statt kleinem Raster: Galaxie → System → Planet im Vollbild, mit Zoom, Filtern (eigene, Rivalen, Garnisonen, Flotten) und Optionen als Chips plus Bottom-Sheet (Handy zuerst).
2. **Gebiets- und Zonenszenen:** Gebiet und Zone als begehbare Szene mit Hintergrund je Planetentyp und Gebiet, statt Liste.
3. **Kampf-Gegenüberstellung überall:** Angreifer links, Verteidiger rechts, mit echten Figuren. Gilt für Garnisonen, Planeten- und Stationsangriffe, PvP-Wiedergaben und Berichte („Während du weg warst“ zeigt die Szene statt nur Text).

### Sichtbare Klasseneffekte, die von den Figuren ausgehen

Owner-Wunsch: Effekte dürfen nicht einfach erscheinen, man muss sehen, wer sie erzeugt. Umsetzung mit Weg B + C (Teile-Animation + Code-Effekte), Bilder nur für Effekt-Texturen:

Owner (2026-12-16): **für alle Klassen**, nicht nur die Beispiele. Jeder Effekt soll Sinn ergeben, sichtbar sein und sich nach Wucht anfühlen (wie in klassischen Klick-Idle-Spielen, aber mit Gebieten und Trupp).

**Alle 12 Unterklassen:**

| Unterklasse | Spielregel (data.js) | Was man sieht |
|---|---|---|
| Frontkämpfer | +Leben, +Schaden (nur Werte) | Rückt beim Angriff einen Schritt vor, Sturmgewehr-Salve mit Mündungsfeuer und Hülsen; **hat noch keine eigene Mechanik**, siehe „Klassen schärfen“ |
| Grenadier | +30 % Schaden, stört Ladeangriffe etwas | Wirft Granate im Bogen, Einschlag mit Druckwelle, Gegner werden kurz zurückgestoßen; beim Ladeangriff lässt der Treffer den Ladebalken zucken |
| Schildträger | Schildgenerator (Barriere), blockt Nahkampf | Rammt Generator in den Boden, Kuppel wächst aus dem Gerät; Treffer zeichnen Wellen auf die Kuppel; Nahkampf prallt am Schild ab (Funken) |
| Koloss | +40 % Leben, blockt Nahkampf am stärksten | Stellt sich breit vor den Trupp, Nahkampf-Schläge stoppen an ihm (Stoß-Effekt, er rutscht leicht zurück) |
| **Schildwall** (2 Bollwerke) | Barriere bis 20 %, halbiert Ladeangriff | Ein Bollwerk allein: nur sein Schild. Mit dem zweiten setzen beide die Schilde auf, Energiebögen laufen von Schild zu Schild und spannen die Kuppel über den Trupp; fällt einer, reißt die Kuppel sichtbar ab |
| Sanitäter | +30 % Heilung, reinigt Gift | Läuft kurz zum Verletzten, grüne Heilwolke, Gift-Blasen platzen weg |
| Drohnenarzt | Heildrohne, reinigt Gift | Drohne startet vom Rücken, fliegt zum Verletzten, grüner Strahl, kehrt zurück |
| Präzisionsschütze | +15 % Schaden, unterbricht Ladeangriffe | Liegt an, Laserpunkt wandert zum Boss, Schuss mit Leuchtspur, Kopftreffer-Blitz; beim Ladeangriff bricht der Ladebalken mit Glassplitter-Effekt |
| Späher | schwebt, unterbricht Ladeangriffe | Schwebt mit Rückstoßdüsen, markiert das Ziel (Zielkreis), schießt von oben |
| Jetpack-Jäger | fliegt, +10 % Schaden | Steigt auf, Sturzangriff mit Flammenstrahl der Düsen, landet zurück |
| Fallensteller | Kopfgeld bei Bossen, Fallen unterbrechen | Holt aus, wirft die Falle im Bogen vor den Boss, sie klappt auf; beim Ladeangriff schnappt sie zu, Boss stolpert, Ladebalken bricht ab; beim Bosssieg fliegen Kopfgeld-Münzen zu ihm |
| Geschützbauer | Geschütz schießt mit | Kniet, baut das Geschütz Teil für Teil auf (Funken), danach schießt es selbst; wird es zerstört, fällt es auseinander |
| Saboteur | schwächt Gegner, unterbricht stark | Wirft Störsender an den Gegner, blaue Blitze laufen über ihn, Gegner werden langsamer (sichtbar matter); beim Ladeangriff Kurzschluss, Boss sackt zusammen |

**Gegner und Bosse:** Jede Angriffsart (Salve, Nahkampf, Ladeangriff, Gift …) mit Ausholen, sichtbarem Geschoss oder Schlag und Einschlag am Ziel. Konter sind sichtbar die Antwort darauf: Abfangdrohne schießt Geschosse ab, Bollwerk blockt, Sanitäter reinigt Gift, Unterbrecher brechen den Ladebalken.

**Eigenschaften und Synergien** (Schild, Extraschaden usw.) bekommen ebenfalls ein kleines, eigenes Zeichen an der Figur (Leuchten, Aura, Funken), damit man sieht, wer welchen Bonus bringt.

**Wucht („Impact“)** kommt vor allem aus Code, kostet also keine Bilder: kurzes Einfrieren beim Treffer (Hit-Stop, 40-80 ms), Bildschirm-Wackeln bei schweren Treffern, Rückstoß der Gegner, weißes Aufblitzen des Getroffenen, Schadenszahlen, die aufspringen (kritisch größer und farbig), Funken/Splitter, Hülsen, Staub beim Aufprall, Leuchtspuren. Stärke über die Optionen abschwächbar (Ruhe-Modus), und die Leistung am Handy wird gemessen (`tools/perf`).

### Klassen schärfen (vor den Crew-Bögen)

Regel „jeder Bonus braucht eine eigene, sichtbare Mechanik“: Der **Frontkämpfer** hat heute nur Werte, sein Effekt wäre nicht unterscheidbar. Vorschlag zur Entscheidung durch den Owner (Spieldesign): z. B. „Vorstoß“, er zieht das Feuer der ersten Salve einer Welle auf sich, oder „Sturmangriff“, jede 5. Salve trifft eine ganze Gegnerreihe. Auch beim **Koloss** (fast nur Leben) prüfen, ob „Gegner stoßen ihn nicht zurück, er drängt sie zurück“ als eigene Mechanik sinnvoll ist. Erst danach werden die 72 Crew-Bögen erzeugt, damit die Teile (z. B. Wurfarm, Geschütz-Teile, Falle) zur Mechanik passen.

Dafür braucht jede Figur zusätzliche Teile (Wurfarm-Pose, Falle, Störsender, Geschütz, Drohne als eigene Objekte) und rund 8 Effekt-Bögen (Energiebogen, Explosion, Funken, Heilwolke, Blitze). Das erhöht die Mengenschätzung um etwa 20 Bilder, rund 1 $.

### Pilot-Beispiel (Vorschlag)

**Kepler-7, Gebiet Rostwüste, Abschnitt „Absturzstelle“ bis Boss Kriegsherr Varok**, in einem Durchgang:

- 1 Himmel + 1 Bodenebene, 1 Gegnerart (Schrottbot) und Boss Varok.
- Trupp aus **Schildträger + Koloss (Schildwall) + Fallensteller + Drohnenarzt + Präzisionsschütze** (5 Bögen), damit Schildwall, Falle, Heilung, Unterbrechen, Wucht-Effekte und Varoks Ladeangriff zu sehen sind.
- Dieselbe Szene als Garnisons-Verteidigung (Angreifer links, Verteidiger rechts) und eine Zwischensequenz („erster Boss“).
- Der Kepler-7-Planet im Vollbild aus dem Texturvorrat.

Umfang ~20 Bilder, mit Nachbessern rund **1-2 $**. Läuft parallel zum alten Look hinter einem Schalter in den Optionen, damit der Owner direkt vergleichen kann. Erst nach seinem Okay folgen die restlichen Gruppen.

## Grafik-Pilot (v0.9.153)

Owner 2026-12-16: Stilblätter gefallen, Pilot animiert testen, einmal mit Einzelteilen und einmal mit Sprites. Umsetzung als **Vergleichsseite `pilot.html`** (läuft auch als Claude-Artifact), noch nicht im Spiel.

- **Szene:** Rostwüste, Absturzstelle. Trupp: Bollwerk (Schildträger) + Koloss bilden den Schildwall, Fallensteller wirft die Falle; Boss Kriegsherr Varok mit Gatling; Landungsschiff der Legion. Ablauf 18 s in Schleife: Landung, Schildwall (Schilde rammen in den Boden, Energiebögen von Kern zu Kern, Kuppel), Salve auf die Kuppel (Wellenringe), Kanonentreffer (Hit-Stop, Wackeln, Aufblitzen, Zahl), Falle im Bogen, Ladeangriff, Falle schnappt zu (Balken zerbricht, „Unterbrochen!“), Pistolenschüsse.
- **Drei Ansichten:** alt (heutiges Pixel-Rig), **A** (KI-Bild in Einzelteilen: Kopf, Torso, 2 Arme, 2 Beine, Waffe, Schild/Falle/Banner; Gelenke in `src/pilot/rigs.js`, bewegt per Code: Atmen, Rückstoß, Ausholen, Taumeln), **B** (KI malt 8 Einzelbilder je Figur: 4 Stand, 4 Angriff). Effekte sind in allen Ansichten gleich (Code).
- **Bilder:** `tools/imagegen/pilot.mjs` (16 Bilder: Hintergrund, 4 ganze Figuren + Schiff mit Fraktions-Stilblatt als Referenz; danach je Figur Teile-Bogen und Frame-Bogen mit der ganzen Figur als Referenz). `pilot_build.py` stellt frei (Magenta-Saum wird entfernt), zerlegt die Teile-Bögen automatisch nach Flächen und richtet Frames auf eine Fußlinie aus. Ergebnis `public/pilot/art/` (~2 MB WebP, nicht im OTA-Paket). Kosten ca. 1 $ (Listenpreis 0,85 $ plus Denk-Tokens).
- **Integration:** Szenenlicht (warm von oben links, Sand-Rückstrahlung unten) wird auf alle Figuren gelegt, weiche Kontaktschatten, Staub, Treffer mit Licht.
- **Erkenntnisse:** Die KI liefert Teile-Bögen erstaunlich sauber (8 getrennte Teile, gleiche Rüstung und Farben wie die ganze Figur). Automatisches Einpassen der Teile in die ganze Figur klappt nicht (Teile sind in anderer Pose gezeichnet); die Gelenkpunkte werden je Figur einmal von Hand gesetzt (rund 10 Minuten je Figur). Die Kugelgelenke der hinteren Arme müssen hinter den Torso. Sprite-Frames (B) sind schnell, aber Bewegungen sind auf die 8 gemalten Bilder begrenzt und wirken ruckeliger.
- **Empfehlung:** A für Figuren, Gegner, Bosse und Fahrzeuge; B höchstens für Effekte. Owner (2026-12-16): **A gefällt besser**, wirkt aber noch zu sehr nach KI.

### Stilvergleich (0.9.154)

Owner wollte Varianten, die weniger nach KI aussehen, und hochwertige Pixel-Art. Stufe 3 in `pilot.mjs`: die fertigen Teile-Bögen, Hintergrund und Schiff werden per Bild-zu-Bild **umgezeichnet**, Lage und Größe der Teile bleiben gleich. `pilot_build.py` ordnet die Teile über ihre Lage im Original-Bogen zu, dadurch passen dieselben Gelenke ohne neue Handarbeit. 12 Bilder, ca. 0,65 $.

- **Handgezeichnet** (`hand-*`): Tusche-Comic, Linienstärke wechselt, flache Farben mit harten Schatten, weniger Kleinkram, kein Glanz.
- **Pixel-Art** (`pixel-*`): KI-„Pixel-Art“ liegt nicht auf einem echten Raster. Daher nachschärfen, auf Figurenhöhe ca. 160 Pixel verkleinern, feste Palette (28 Farben, kein Dithering), harte Alphakante, dunkle Innenkontur. Die ganze Szene wird auf einem kleinen Raster gezeichnet und hart vergrößert, damit gedrehte Teile und Effekte auf demselben Pixelraster bleiben. Kein Farbverlauf über den Figuren (Palette bleibt).
- Vergleichsvideo `nova-vanguard/grafik-pilot/vergleich-stile.mp4`.
- Kosten: Ein neuer Stil für eine Figur kostet ein Bild (~0,05 $), solange die Teile-Bögen stehen.

### Neu gezeichnet, Raumschiff-Ansicht (0.9.155)

Owner: handgezeichnet gefällt besser als der KI-Look, will aber **komplett neue** Bilder statt umgezeichneter KI-Figuren und eine Pixel-Art, die kein Filter ist, dazu die Raumschiff-Ansicht.

- Stufe 4 in `pilot.mjs`: zwei neue Sets **ohne Bildvorlage**, nur aus Text: `h2` (handgezeichnet, Tusche, flache Farben) und `p2` (echte Pixel-Art, Figuren ca. 100 Pixel hoch, 16 Farben). Je Set: Wüste, Weltraum, 4 ganze Figuren und ein Schiffsbogen (Eskorte, Kreuzer, Piraten-Raider, Piraten-Station). Stufe 5: Teile-Bögen je Figur mit der eigenen ganzen Figur als Vorlage. 22 Bilder, ca. 1,15 $.
- Pixel-Art `p2`: `pilot_build.py` sucht das echte Raster im KI-Bild (`grid_of`, Periode 8 bis 23) und tastet je Rasterzelle ab (`grid_sample`). Ergebnis sind echte Pixelbilder (Torso ca. 33×48, Kreuzer 70×25, Hintergrund 160×90), die im Spiel 1:1 auf dem Pixelraster laufen.
- Gelenke: `buildFreshRig` in `src/pilot/rigs.js` leitet die Gelenke aus Teilegröße und Lage ab (Schultern, Hüfte, Hals), Korrekturen in `FRESH_FIX`. Keine Handarbeit je Figur nötig.
- Raumschiff-Ansicht (`?scene=raum`, Knopf „Raumschiffe“): Kreuzer mit Schild und zwei Eskorten gegen zwei Raider und eine Station, Laser, Breitseite, Explosion, Nachrücken. Alt (heutige Schiffe), h2 und p2.
- Videos: `nova-vanguard/grafik-pilot/neu-hand-oben-pixel-unten.mp4` (Boden + Raum), `neu-bodenkampf.mp4`, `neu-raumschiffe.mp4`.

## Etappe 1: Pilot-Gebiet im Spiel (0.9.156)

Owner-Entscheid (2026-12-16): Stil „Handgezeichnet neu“ (`h2`) mit Teile-Animation, für Boden und Weltraum. Rückmeldung zum Pilot: Falle sah schlecht aus, Gelenke sichtbar, Köpfe verschoben. Darum sitzen die Teile jetzt automatisch nach dem ganzen Bild.

- **Bilder** (`tools/imagegen/spielgrafik.mjs`, Ausgabe `out/raw/spiel/`): je Figur ein ganzes Bild (Stil-Vorlage `pilot:h2/...`) und ein Teile-Bogen mit dem ganzen Bild als Vorlage. Passt der Bogen nicht zum ganzen Bild, wird `<id>-ganz2` aus dem Bogen zusammengesetzt (Bild-zu-Bild) und dient als Vorlage für die Gelenke. Dazu die Falle in drei Zuständen (zu, offen, zugeschnappt). 33 Bilder, ca. 1,75 $ (gesamt bisher ca. 4,35 $).
- **Teile und Gerüst** (`tools/imagegen/spiel_build.py` → `public/art/h2/`, 134 Dateien, ca. 690 KB): Magenta-Freistellung, Teile per Zusammenhangskomponenten, Namen über die feste Reihenfolge in `FIGS`. `rig.json` enthält je Figur Bildmaße und `_rig`.
- **Gelenke aus dem ganzen Bild** (`tools/imagegen/rig_fit.py`): Torso, Kopf und starre Teile per Schablonensuche (Viertelauflösung, Maske, Farbe plus wahlweise Kanten) im ganzen Bild. Arme und Beine an beiden Enden (oberes und unteres Drittel) mit Drehung −60 bis 60°, Suchfenster relativ zum Torso. Gehaltene Teile (Waffe, Falle, Granate, Medkit, Sender, Pistole) zuletzt, −90 bis 90°. Reihenfolge aus Farbvergleich der Überlappungen (Kopf vor Torso, Beine hinter Torso, Zyklen an der schwächsten Kante gebrochen). Danach: gehaltene Teile direkt hinter die Hand, Schild davor; verdeckte Waffen nach vorn; misslungene Gliedmaßen spiegeln den Partner; Beine an die Torso-Unterkante. Beide Merkmalsarten werden gerechnet, das Ergebnis mit dem kleineren Bildfehler gewinnt.
- **Spiel** (`src/pixel/hd/`): `rig.js` (Gerüst, Posen idle/walk/attack/throw/hurt/death, Zeichnen per Matrixkette), `hdScene.js` (Schalter, Gebiete `HD_REGIONS` = nur `p1/r1`, Laden auf Abruf, Hintergrund, Schatten, Falle). `PixelBattle.jsx` nutzt die neue Grafik, wenn Schalter an, Gebiet freigegeben und Bilder geladen; sonst die alte Pixelgrafik. Effekte, Geschosse und Zahlen bleiben Code.
- **Falle:** Bei einem unterbrochenen Ladeangriff wirft der Fallensteller die Falle im Bogen, sie schnappt vor dem Gegner zu (Funken, leichtes Wackeln).
- **Prüfen:** `tools/hd/vorschau.html` (alle Figuren neben ihrem ganzen Bild, `?state=&a=&t=&ganz=&only=`), Test `src/pixel/hd/rig.test.js`.
- **Offen für die nächsten Etappen:** Basis-Gebäude im Kampf sind noch Pixelgrafik; weitere Gebiete und Fraktions-Varianten der Crew; Gegner anderer Gebiete; Schiffe; Karten; Zwischensequenzen. Kleinigkeiten: Pistolen von Drohnenarzt und Saboteur in der Ruhepose verdeckt, Gewehr des Spähers liegt quer.

### Ganzfiguren statt Einzelteile (0.9.157)

Owner 2026-12-17 nach dem Test auf dem Handy: Kopf schwebt, Arm liegt hinter dem Körper (z. B. Plünderer). Ursache: Die Teile-Bögen sind eigene KI-Bilder und passen nie genau zum ganzen Bild; die automatische Ausrichtung (`rig_fit.py`) trifft nicht bei jeder Figur.

- **Neu:** `tools/imagegen/figur_build.py` baut jede Figur aus ihrem **ganzen** Bild (`<quelle>-ganz.png`). Es wird nur an der Hüfte geschnitten: `fig-<id>-oben.webp` (Oberkörper mit Kopf, Armen, Waffe; unten weich ausgeblendet) und `fig-<id>-beinL/beinR.webp`. Die Beine werden von den Füßen nach oben verfolgt; Schild, Waffen und Hände, die ein Bein berühren, bleiben am Oberkörper. Ruhepose = exakt das ganze Bild. Kennpunkte (Mündung, Hand, Kopf) aus dem Umriss, Ausnahmen in `MUZZLE`/`TOP`. Ausgabe `figuren.json`.
- **Spiel:** `src/pixel/hd/figur.js` (Posen: Atmen, Laufen mit schwingenden Beinen, Rückstoß, Wurf, Treffer, Fallen), `hdScene.js` lädt `figuren.json`. `rig.js` entfällt. Test `src/pixel/hd/figur.test.js`.
- Arme bewegen sich nicht mehr einzeln; Wucht kommt aus Rückstoß, Effekten und Treffern. Einzelteile bleiben als Material in `out/teile/` (`spiel_build.py`), falls später einzelne Arme animiert werden sollen.
- In der neuen Grafik kein Zeilenraster über der Szene (`.arena-hd`) und keine Pixel-Basis außer während eines Überfalls.

## Etappe 2: Fraktionen und Klasseneffekte (0.9.158)

- `tools/imagegen/fraktionen.mjs --fac <herkunft> --live --proxy-key`: je Klasse ein ganzes Bild (2K, Magenta) mit Referenzen Stil-Anker (Legion-Frontkämpfer) und Fraktions-Stilblatt, Prompt aus `factions/<id>.json` plus Klassenausrüstung. 12 Bilder je Fraktion, ca. 0,6 $. Danach `python3 tools/imagegen/figur_build.py` (nimmt `out/raw/fraktionen/<herkunft>-<klasse>-ganz.png` automatisch auf). Anker neu erzeugen, falls `out/` fehlt: Legion-Frontkämpfer aus `fig-vanguard-*.webp` auf Magenta zusammensetzen.
- Erfahrungen: Teile-Bögen werden nicht mehr gebraucht. Die Ganzfigur-Qualität ist stabil (Fraktion und Klasse gut erkennbar). Beinerkennung braucht Zusammenfassen naher Strecken (Krallen, Zehen). Google-Obergrenze (429) betrifft das ganze Projekt: bei Fehler Owner bitten, unter aistudio.google.com/spend zu erhöhen.
- Effekte: `src/pixel/hd/classFx.js`, siehe docs/STAND.md 3.18.

## Fraktions-Stilblätter (v0.9.149)

Owner 2026-12-16: erst je Fraktion ein Stilblatt, dann Stil anpassen und erweitern. **Sci-Fi statt Realwelt-Vorbilder**, keine Kopien bekannter Filme oder Spiele.

Vorgaben liegen in `tools/imagegen/factions/` (eine JSON-Datei je Fraktion, Palette aus dem heutigen Spiel). Jedes Stilblatt ist ein 2K-Bild im Raster 2×2: **Einheit, Bodenfahrzeug, Raumschiff, Station.** Alle 6 Fraktionen sind angelegt, Kosten zusammen ca. 0,30 $.

Archetypen vom Owner, zugeordnet zu den 6 Fraktionen im Spiel (Namen und Werte bleiben, nur der Look wird geschärft):

| Archetyp (Owner) | Fraktion im Spiel | Grundform | Farben | Erkennungsmerkmal |
|---|---|---|---|---|
| Diktatorische Macht | Terranische Legion | monumental, blockig, spitze Helme, strenge Symmetrie | Schwarz, Gunmetal, Blutrot | rote Visierschlitze, eigenes Machtsymbol (Dreizack im Kreis) |
| Gefährliche Maschinen | Kriegsandroiden | Klingen, Facetten, Raubtierhaltung, Spinnenläufer | Graphit, kaltes Cyan | greller Sensorschlitz statt Gesicht, Armklingen |
| Kopfgeldjäger | Helix-Konzern | schlank, glatte Schalen, Einzelstücke | Knochenweiß, Gunmetal, Türkis | Zielrechner-Visier, Kopfgeld-Plaketten, Fangnetz |
| Scavenger | Randwelt-Piraten | zusammengestückelt, schief, angeschweißt | Rost, Ocker, Warngelb | Warnstreifen, Wimpel, aufgemaltes Grinsen |
| Spirituell | Aschenorden | Kutten, Spitzbögen, Ringe, ruhig | Aschestein, Goldweiß, Dunkelrot | Glutmaske, gebändigtes Feuer in Laternen und Klingen |
| Alien | Xeno-Söldner | hoch, elegant, kristallin, schwebende Teile | Saphirblau, Perlmutt, Gold | Kristallkrone, goldene Lichtadern |
| Händler | Freihändler-Gilde | Container, Frachtgestelle, modular, gepflegt | Händlergrün, Creme, Messing | Gildenzeichen (Ringe mit Waagebalken), Leuchtschilder, Frachtkiste |
| Underdog | Grenzsiedler-Miliz | breit, niedrig, Bergbaugerät, Sandsäcke | Oliv, Leder, Signalrot | Stirnlampen, rotes Halstuch, Siedlungswappen |
| Spionage | Schattensyndikat | schlank, lange Mäntel, glatte Masken | Anthrazit, Magenta | Maske mit magentafarbenem Sehschlitz, Leuchtzeichen, Giftphiolen |

**Abgrenzung zu den Invasionen** (geprüft gegen `src/game/purgeKinds.js`, `src/pixel/rig/purge.js`, `devourer.js`): Jede Fraktion hat ein „Vermeiden“-Feld, das die Invasions-Merkmale ausschließt.

| Invasion | Look | Mögliche Überschneidung | Lösung |
|---|---|---|---|
| Verheerer (Verheerung) | violettes Chitin, grünes Gift, Schwarm | **Xeno hatte genau diesen Look** | Xeno neu: kristallin, elegant, Blau/Gold, nie Schwarm oder Insekt |
| Glutbrut (Glutsturm), Kernfresser (Sternbruch) | Feuer, Sporen, schwarze Schlacke mit Magmarissen | Aschenorden (Glut, Orange) | Orden: gebändigtes, goldweißes Feuer in geordneten Formen, nie Lava, Risse, Sporen |
| Wiedergänger (Wiederkehr) | gefallene Soldaten, die wieder aufstehen | Legion (Soldaten in Schwarz) | Legion: makellos, poliert, geordnet; nie Verfall oder zerfetzte Rüstung |
| Nestkönige (Treibjagd) | Bestien, die Trophäen jagen | Kopfgeldjäger mit Trophäen | Helix: Technik, Kopfgeld-Plaketten, Fangnetz; keine Zähne, Klauen, Tier-Trophäen |
| Die Stummen (Große Stille) | Funkstille, unsichtbare Angreifer | Androiden (kalte Maschinen) | Androiden: laut leuchtend (Cyan), sichtbar; Stumme bleiben schattenhaft ohne Licht |

Umbenennung (Owner 2026-12-16, v0.9.152): Die Invasionsbrut des Glutsturms heißt jetzt **Glutbrut** statt „Aschenbrut“, damit sie nicht mit dem Aschenorden verwechselt wird.

**Drei neue Fraktionen (Owner 2026-12-16, v0.9.150, angelegt):**
- **Freihändler-Gilde** (`guild`): Stilblatt `factions/gilde.json`; grenzt sich von Piraten (kein Rost, keine Warnstreifen) und Helix (kein Konzern-Weiß) ab.
- **Grenzsiedler-Miliz** (`militia`): Stilblatt `factions/miliz.json`; grenzt sich von den Wiedergängern (kein Verfall) und Piraten ab.
- **Schattensyndikat** (`syndicate`): Stilblatt `factions/syndikat.json`; Abgrenzung zu den **Stummen**: das Syndikat ist nie lichtlos oder unsichtbar, sondern zeigt immer magentafarbene Signale und eine klare Figur; sein Gift ist magenta, nie grün oder organisch (Verheerer).

Bedienung:
- Prompts ohne Kosten ansehen oder in Google AI Studio einfügen: `node tools/imagegen/stilblatt.mjs` (neutraler Konzeptblatt-Look) oder mit `--style stil2`.
- Über die API: `node tools/imagegen/generate.mjs --style stil2 --group stilblatt --live` (geht auch ohne freigegebenen Stil, Bremse gilt).
- Anpassen: Texte in der JSON-Datei ändern (Deutsch ist ok), neu erzeugen. Freigegebene Stilblätter gehen später als Referenzbild bei jedem Bild der Fraktion mit.
- Erweitern: JSON kopieren, `origin` setzen. Eine neue Fraktion im Spiel braucht außerdem einen Eintrag in `ORIGINS` (`src/game/data.js`) und Looks in `factionLooks.js`.
- Die Farben im heutigen Pixel-Spiel (`factionLooks.js`) sind noch die alten. Sie werden erst angepasst, wenn die Stilblätter freigegeben sind.

## Ablauf ab hier

1. Owner bindet Google AI Studio an, bestätigt Modell-ID und Abrechnung, legt Budget-Alarm an.
2. Fraktions-Stilblätter erzeugen (6 Bilder, ~0,30 $), Vorgaben anpassen, bis sie passen.
3. Owner wählt Stilrichtung (siehe unten).
4. Stilproben: 4 Bilder je Stil (~0,40 $ für alle 3), Owner entscheidet.
5. Gewählten Stil in `styles/<stil>/style.json` auf `"freigegeben": true`, Stil-Anker ablegen.
6. Pilot (oben), Owner prüft im Spiel.
7. Danach Gruppe für Gruppe, jeweils mit Prüfordner, Batch-Modus für Massenläufe.

## Stilrichtungen zur Auswahl

| Nr. | Stil | Stärken | Schwächen |
|---|---|---|---|
| 1 | **HD-Pixelkunst** | bleibt nah am heutigen Spiel, aber viel detaillierter; gut lesbar klein | wirkt für manche weiter „retro“ |
| 2 | **Comic / Graphic Novel** (kräftige Konturen, Zellschattierung) | sehr gut lesbar am Handy, Teile-Animation sieht sauber aus, Szenen wie ein Comic | weniger „realistisch“ |
| 3 | **Gemalte Konzeptkunst** (halbrealistisch, Pinselstrich) | stimmungsvoll, filmisch, stark für Zwischensequenzen | klein schlechter lesbar, Teile-Animation sichtbarer, Konsistenz schwerer |

Empfehlung: **Stil 2**, weil er am Handy am besten lesbar ist und die Teile-Animation dort am natürlichsten wirkt. Die Prompts für alle drei liegen in `tools/imagegen/styles/`.

## Fahrzeuge (v0.9.160)
`node tools/imagegen/vehikel.mjs --live --proxy-key [--redo --only id]` erzeugt 15 Fahrzeugbilder (16:9, Magenta-Hintergrund), `python3 tools/imagegen/vehikel_build.py` keyt sie nach `public/art/h2/veh-<id>.webp` + `vehikel.json` (Größe, Mündung, Fuß). Kosten ~0,8 $.
