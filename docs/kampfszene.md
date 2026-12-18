# Regelwerk Kampfszene (ab 0.9.165)

Gilt für die neue handgezeichnete Grafik und die alte Pixelgrafik gleich. Code: `src/pixel/formation.js` (Aufstellung, Maßstäbe), `src/pixel/PixelBattle.jsx` (Szene), `src/pixel/hd/classFx.js` (Effekte), `src/pixel/bonusScene.js` (Bonus-Effekte). Test: `src/pixel/formation.test.js`.

## 1. Maßeinheit
- **S** = Figurenhöhe: 40 Szenenpixel (neue Grafik), 32 (Pixelgrafik). Alle Abstände und Größen werden in S angegeben, nie in festen Pixeln.

## 2. Formation (von vorne nach hinten)
| Reihe | Unterklassen | Platz |
|---|---|---|
| 0 Front | Bollwerk (shieldbearer), Koloss | ganz vorne, getragenes Schild vor sich |
| 1 Sturm | Frontkämpfer, Grenadier, Saboteur, Fallensteller | hinter der Front |
| 2 Unterstützung | Späher, Geschützbauer, Sanitäter, Drohnenarzt | dahinter |
| 3 Hinten | Scharfschütze | ganz hinten |
| Luft | Jetpack-Jäger | 0,7 S über dem Boden, über Reihe 1/2, nie über der Front |
- Abstand je Figur 0,42 bis 0,6 S, zwischen Reihen zusätzlich 0,12 S. Jede zweite Figur 2 px höher (Tiefe).
- Front höchstens bis W − 1,7 S. Kuppel-Vorderkante bei Front + 1,05 S, Gegner frühestens bei Front + 1,45 S.

## 3. Fahrzeuge
- **Immer größer als ein Soldat.** Höhe in S: Kampfläufer 2,0; Titan 1,6; Artillerie, Bunker 1,5; Transporter 1,45; Bohrer 1,35; Prisma 1,3; Späh-Gleiter und Jagdbike (lang und flach, ohne Fahrer): Länge 3,0 bzw. 2,8 S (`VEH_LEN_S`). Flieger (Kanonenboot, Sanitätsgleiter, Träger, Landungsschiff): Breite 2,5 bis 2,9 S.
- Bodenfahrzeug: hinten links **auf dem Boden** (3 px hinter der Truppenlinie), Vorderkante bei höchstens 0,42 W; lange Fahrzeuge ragen links aus dem Bild. Die Truppe steht vor seiner hinteren Hälfte.
- Flieger: 2,5 S über dem Boden über der hinteren Formation, Schatten am Boden.
- Begleiter der Armee: weiter hinten (höher, 0,72-fach, leicht blass).
- Jedes Fahrzeug greift sichtbar an (Takt `VEH_PERIOD`), auch Begleiter der Armee (langsamer). Keine Fahrer oder Figuren auf Fahrzeugen: sie wirken neben der Truppe falsch skaliert.
- Jeder Fahrzeugschuss startet an der Mündung aus `vehikel.json`; falsche Mündungen stehen in `MUZZLE_FIX` (hdScene.js).

## 4. Ankerpunkte (woher ein Effekt kommt)
- **Mündung** (`muzzle`, in Angriffshaltung): Schüsse, Raketen (auch Jetpack, aus dem Werfer in der Hand, nie vom Rücken), Granaten, Würfe, Blitze, Netze.
- **Geschütz** (`gun`): Geschützbauer-Salven. **Drohne** (`drone`): Drohnenarzt-Heilstrahlen. Beide aus `tools/imagegen/anker_extra.py` (schreibt in `figuren.json`), sonst Mündung.
- **Schild**: Vorderkante des getragenen Generators (`shield` in `figuren.json`, von `figur_build.py` gemessen, mit der gezeichneten Pose). Die Energiewand steht 0,07 S davor und reicht vom Kopf (mindestens 1,08 S hoch) bis zum Boden.
- **Keine Drehung**: Figuren werden mit waagerechter Waffe gezeichnet (ab 0.9.166). Das Spiel dreht den Oberkörper nicht zum Zielen. Eine Figur mit schräger Waffe wird neu generiert, nicht gedreht.
- Der alte Punkt `hand` wird nicht mehr benutzt (lag bei vielen Figuren am Bildrand). Prüftafel: `node tools/hd/anker.mjs <png>`.

## 5. Ebenen (Zeichenreihenfolge)
1. Hintergrund, Wetter
2. Fahrzeug-Armee, Fahrzeug
3. Kuppel-Innenseite (`cfxBack`)
4. **Flache Schüsse hinterer Reihen** (`cfxDraw(..., 'back')`): laufen hinter den Kameraden vorne entlang, nicht durch sie
5. Figuren
6. Kuppel-Vorderseite, getragene Schilde, Düsen (`cfxAmbient`), Bonus-Effekte vorne
7. Alle übrigen Effekte (Mündungsblitze, Einschläge, Raketen, Granaten, Heilung)

## 6. Schilde (eine Formensprache)
- **Kuppel**: großer Viertelkreis vom linken Bildrand bis vor die Front, spannt Truppe, Flieger und Fahrzeug ein. Schildwall (2 Schildträger): mit Aufbau (Bodenring, Strahlen von den Schildoberkanten, Kuppel wächst vom Boden). Barriere (Eigenschaft): dieselbe Kuppel als dünner Film, Stärke = Vorrat. Keine Blasen um einzelne Figuren.
- **Getragenes Schild**: der Träger hält den Generator vor sich, das Spiel projiziert davor eine gewölbte Wabenwand (Lichtfäden vom Generator), bleibt stehen, leuchtet bei Treffern und beim Schildstoß. Kein Aufflackern. Bei mehreren Trägern zeigt nur der vorderste die Wand (sonst schneidet sie durch den Vordermann), die anderen leuchten nur am Generator.
- **Drohnenwand**: Wabenwand 0,85 S vor der Front (vor dem getragenen Schild).
- Keine Energiebögen zwischen Schildträgern (kreuzten Figuren).

## 7. Farben
- Schilde, Kuppel, Barriere, Drohnenwand: Fraktionsfarbe über `T()` (theme.js, Legion rot, Xeno cyan, Orden gold …).
- Heilung immer grün, Explosionen/Feuer immer orange-gelb, Fraktions-Spezialeffekte in ihrer eigenen Farbe.

## 8. Prüfen
- Spiel: `npm run dev -- --port 5199`, dann `node tools/hd/fx-probe.mjs <fraktion> <klassen> <png> [n]`, mit `VEH=<id>` (Fahrzeug) und `LOC=p1:r2 LEVEL=200` (Pixelgrafik). Immer beide Grafiken prüfen.
- Schaukasten: `node tools/hd/galerie-probe.mjs "Mit Truppe" <Fraktion> <Fahrzeug> <png>`.
