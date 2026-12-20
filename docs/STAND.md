# Nova Vanguard: Stand des Spiels

Diese Datei ist die zentrale Übersicht über das, was im Spiel steckt, wo es im Code liegt und was noch offen ist.
Sie soll so geschrieben sein, dass jemand (Mensch oder KI, auch in einer neuen Sitzung oder mit einem anderen Modell) ohne Vorwissen weiterarbeiten kann.

**Pflicht bei jedem PR:** Wer etwas Neues baut, ändert oder abschließt, trägt es hier ein (Abschnitt Features, Änderungen an Regeln, Offen-Liste). Siehe auch `CLAUDE.md`.

- Stand dieser Datei: Version **0.9.178** (develop, 2026-12-19)
- Changelog: `src/version.js` (`CHANGELOG`, neueste Version oben)
- Detaildokumente zu einzelnen Systemen: `docs/` (Spielleiter, Fortschrittskurve, Push/APK-Anmeldung, Widgets)

---

## 1. Was das Spiel ist

Ein Space Idle Game auf Deutsch. Spielerinnen und Spieler rekrutieren eine Kompanie aus Söldnern und Kopfgeldjägern, stellen Teams zusammen und erobern Planeten Zone für Zone. Das Spiel läuft im Browser (Handy hochkant, PC quer) und soll später als Android-APK mit eigenen Web-Updates erscheinen.

Grundsätze, die der Owner festgelegt hat:

- **Handy zuerst.** Jede neue Funktion muss am Handy übersichtlich und einfach bedienbar bleiben: Chips und Bottom-Sheets statt langer Textblöcke im Tab, Details erst auf Tippen.
- **Idle-Spiel.** Aktives Spielen wird belohnt, aber schwächere oder weniger aktive Spieler dürfen nie aus dem Spiel gedrängt werden (Fairness, Schutzregeln, Späteinsteiger-Schutz).
- **Keine Lootboxen.** Gezielte Anwerbung über den Markt, Eigenschaften und Teamsynergien.
- **Militärischer Sci-Fi-Ton** (Söldner, Kopfgeldjäger, Gefechte), eigenständig, nichts kopiert.
- **Story-Rahmen:** Zeitrechnung NZ („Nach dem Zusammenbruch“), wiederkehrende Saison-Ereignisse (Invasions-Arten, siehe Abschnitt 5). Im Spiel heißt das Ereignis bisher „Invasion“ bzw. „Die Verheerung“; der Owner will das Wort „Invasion“ aus allen Spielertexten entfernen (Offen-Liste).

---

## 2. Spielschleife in Kürze

| Ebene | Inhalt | Wo im Code |
|---|---|---|
| Kern | Anwerben, Team bilden, Gegner besiegen, Level/Upgrades, Credits | `src/game/engine.js`, `data.js` |
| Welt | Galaxie > System > Planet > Gebiet > Zone (1–20, Gebietsboss in Zone 20) | `src/game/world.js`, `planetData.js`, `galaxyGen.js`, `galaxySize.js` |
| Fahrzeuge | Bodenfahrzeuge (nach Gebiet 1 nötig), Luftfahrzeuge (nach Gebiet 3) | `src/game/data.js` (VEHICLES), `vehicleArt.js` |
| Basis | Lager (Feldlager > Außenposten > Festung), Missionen, Wachen, Überfälle | `base.js`, `camp.js`, `components/CampPanel.jsx` |
| Raumfahrt | Raumschiff (Pflicht für Hyperion/Krieg), Station mit Docks, Kreuzer, Flotten | `fleet.js`, `flotilla.js`, `shipData.js`, `FleetPanel.jsx` |
| Galaxiekrieg | Gemeinsame Galaxiekarte, Planeten/HQ, Gebietsmehrheit, Systembonus, Reisezeit | `war.js`, `warData.js`, `warCombat.js`, `travel`-Logik in `war.js` |
| Raumschlachten | Simulation, Konterring, Replay, Orbitalwachen | `spaceBattle.js`, `SpaceBattleView.jsx` |
| Belagerung | Koordinierte Angriffe auf Rivalen-Stationen | `siege.js`, `SiegePanel.jsx` |
| Saisons/Ereignis | Saison-Phasen, Wellen, Bastion, Spenden, Story-Ereignis | `season.js`, `purgeKinds.js`, `story.js`, `chronicle*.js` |
| Langzeit | Forschung, Relikte, Erfolge, Ehrentitel, Annalen | `meta.js`, `achievements.js`, `honors.js`, `annals.js` |
| Online | Firebase-Login, Cloud-Spielstand, echte Mitspieler, PvP-Angriffe, Alarme | `src/online/`, `online.js`, `stationRaid.js` |

---

## 3. Features nach Bereich (mit Versionen)

Die Versionsnummern stammen aus dem Changelog bzw. den Projektnotizen. Wo etwas erst mit einem späteren Schritt vollständig war, steht das in der Offen-Liste.

### 3.1 Kern: Kämpfe, Team, Anwerben
- Rekrutieren über Markt mit fünf sichtbaren Kandidaten, Auffrischung alle 10 Min. oder gegen Credits (v0.5.0).
- 6 Klassen mit je 2 Unterklassen, Fraktionen (9, siehe 3.7), 12 Eigenschaften (z. B. Schilde, Drohnen, Jetpack), Team: 4 Bodenplätze + 1 Luftplatz, Kader bis 20 (v0.5.0).
- Teamsynergien (v0.7.x/0.9.8). Regel: Jeder Bonus braucht eine eigene, sichtbare Mechanik; ein Test verbietet doppelte Werteschlüssel (`engine.test.js`).
- Gegnerangriffe mit Konter-Logik (Schilde, Bollwerk blockt Nahkampf, Sanitäter gegen Gift, unblockbare Angriffe, unterbrechbare Ladeangriffe). Boss-Aufklärung zeigt Konter vor dem Kampf. (`data.js` ATTACKS/BOSS_ATTACKS, `engine.js` resolveAttack, `BossIntel.jsx`; v0.7.0)
- Rückzug-Softlock-Schutz: 3 Niederlagen ohne Abschuss führen eine Zone zurück (v0.9.1).
- Gebietsboss-Zermürbung: jede verlorene Bossschlacht senkt das Boss-Leben, max. 80 % (`BOSS_WEAR` step 7 %, v0.9.27, nachjustiert v0.9.146, Details `docs/balancing.md`).
- Sturmbefehl (Aktiv-Bonus gegen normale Gegner), Versorgungsabwürfe alle 240 s (v0.9.20).
- Matchup-Konter Fraktion und Klasse (`matchup.js`, ±20 % bzw. ±35 %; v0.9.10/0.9.12).
- Level-Deckel 15 bzw. 50 (v0.9.89), Meilensteine x2 Schaden bei Level 25/50/100.

### 3.2 Gebiete, Zonen, Grafik
- Gebiete mit eigenem Hintergrund, der sich alle 5 Zonen verdüstert; Zone 20 mit rotem Bosshimmel (`src/pixel/biomes.js`, v0.5.2).
- Gegner je Gebiet (`src/pixel/rig/enemies.js`).
- Figuren als modularer Baukasten (`src/pixel/rig/`: Teile wie Kopf, Torso, Schulter, Waffe, Schild; gemeinsames Skelett mit Idle/Laufen/Angriff/Treffer/Tod; `CHARACTERS` in `rig.js`). Vorschau: `/preview.html` (v0.3.0 ff.).
- Steckbriefe mit frontalem Porträt (`portraits.js`, `CharacterSheet.jsx`, v0.4.0).
- Kampfszene als Pixelbild (`PixelBattle.jsx`).
- Planeten als Globus (drehbar, Oberflächen je Planetentyp, Gasriesen mit Ringen; PR 82 und 140, v0.9.54/0.9.104). Offen: Browser bewegt sich beim Drehen (siehe Offen-Liste).

### 3.3 Karten und Navigation
- Galaxiekarte, Sonnensystemkarte, Planetenkarte, Gebietskarte (`components/map/`, `mapLayout.js`, v0.7.3). Galaxiekarte scrollbar, 13 erzeugte Systeme plus Halbstufen (PR 127, v0.9.93).
- Sterne mit Strahlenkranz, Planeten als Kugeln mit Besitzerring, Nebel (v0.9.111).
- Laufende Einsätze (Angriffe, Landungen, Belagerungen, Rückflüge) als Streifen über der Karte mit Restzeit; Flug als Linie mit Schiffspfeil (v0.9.114).
- Reisezeit und Anflugwarnung im Krieg (`travel.md`, PR 98, v0.9.72).
- Karten-Etiketten ohne Überlappung, Lesbarkeitstest unter `tools/readability` (PR 140).
- Karten aufgeräumt (v0.9.126): Galaxiekarte nur mit Systemnamen, Zusatzzeile/Flottenmarker nur im Infofenster (`FleetLine` in `GalaxySystemsMap.jsx`), Warn-/Fertig-Marker 🚨/✔ am System. Gebietskarte (`RegionMap.jsx`) im Stil von Galaxie/System: runde Zonen, Abschnittsetiketten (`.rm-pill`), ohne Raster/Schraffur/Kompass/Scanlinien. Neue Karten-Elemente mit `tools/readability/check.mjs` prüfen. v0.9.129: Systemkarte zeigt Flotten/Freigabering/Zusatzzeile nur beim gewählten Körper; Globus (`PlanetGlobe.jsx`) mit kompakten Marken für nicht gewählte Gebiete und ohne Basis-Tags, `PlanetMap.jsx` Info mit Gegner-Icons statt Abschnittsliste.
- Haupt-Tabs am Handy: Kampf, Crew/Markt, Lager, Karte, Optionen u. a.

### 3.4 Lager, Basis, Fahrzeuge
- Lager-Stufen: Feldlager (keine Überfälle), Außenposten (ab Gebiet 1), Festung (alle Gebiete); Schiff und Station als Lager-Stufen (v0.9.94).
- Fünf antippbare Gebäude: Kommando (Missionen), Wache, Hangar, Labor (Forschung), Aufträge (`CAMP_BUILDINGS`, `campScene.js`, PR 102, v0.9.73).
- Missionen: Aufklärung zu Fuß, Versorgung (Transporter), Sturm (Läufer, Bresche am Boss), Rettung (Sanitätsgleiter), Schlag (Kanonenboot, 12 h Überfallschutz) und weitere (fortify, calibrate, sapper, airlift, bounty, firesupport, logistics). Details: `base.md`, `vehicles.md`.
- Fahrzeugtypen mit eigenen Boni und Sprites (`vehicleArt.js`, Fraktions-Skins), Stampfer, Prisma-Panzer, Minenraupe, Sanitätsgleiter, Kanonenboot, Landungsschiff, Jagdbike, Schwebe-Artillerie, Drohnenträger (PR 84/85, v0.9.57/0.9.59).
- Auto-Upgrade (`engine.js`): Ziel Crew/Fahrzeuge/beides (`autoUpgradeTarget`), Ausnahmen je Figur (Steckbrief) und Fahrzeug (Hangar, `autoUpgradeSkip`). Ein gewähltes Fahrzeug (`base.defender`, 🛡️ im Hangar, sonst das stärkste geparkte) gibt Verteidigern +6 % +1,5 %/Stufe, max +25 % (`vehicleDefense`, `defenderVehicle`, `setDefenderVehicle`). Spielertexte sagen nur „Invasion“ (nie „Purge“/„Finale“). Mehrere Exemplare je Fahrzeug über Kreuzer (`vehicles.count`, `vehicleCopyCap`, max 4, ➕ im Hangar). **Fahrzeug-Armee (v0.9.132):** `vehicles.army` (Liste Fahrzeug-IDs), Plätze = Kreuzer (`armySlots`, max `ARMY_MAX` 3), nur Bodenfahrzeuge. `armyList` kürzt zur Laufzeit auf freie Exemplare (nicht aktiv, nicht auf Mission, nicht doppelt) und Plätze; `armyBonus` gibt jedem Begleiter `ARMY_SHARE` 50 % seines Bonus (additiv in `teamStats`), keine Truppenplätze/Slots. `addToArmy`/`removeFromArmy`, Hangar-Knöpfe 🚙+/🚙−, Zeile „Armee n/m“, Eintrag in der Bonusliste (`bonusFx.js`). Geparkte Verteidiger zählen Begleiter nicht mit (`parkedVehicles`). Bot (`bots.js`) füllt freie Plätze. Test in `base.test.js`. Begleiter-Sprites in der Kampfszene (`PixelBattle.jsx`, kleiner und hinter dem Hauptfahrzeug) erledigt. Offen: Missionen wechseln Begleiter automatisch (Armee wird nur gekürzt).
- Überfälle alle 4 h, auch offline; Angreifer skaliert mit der Basis (`base.js`, `RAID`).
- Wachen fest einteilbar (v0.9.56).
- Wrack-/Neubau-Animationen und Zwischensequenzen (`cutscenes.js`, `cutsceneArt`).

- Besatzung der Kampagnenplaneten (v0.9.130, `src/game/occupation.js`, UI `PlanetMap.jsx`): Ist Kepler-7/Hyperion ganz erobert, zeigt die Planetenkarte die Besatzung statt Zonen-Fortschritt. Garnison nutzt `war.garrisons[pid]` (`toggleGarrison` erlaubt Kampagnenplaneten), Bonus `OCC_BONUS` (nur mit Garnison, ab 40 % bei einem Posten, voll bei voller Garnison, fließt über `warBonus` ein), Haltezeit `state.occ[pid].since`. `sacrificePlanet` (Hyperion, nicht die Heimatwelt): Punkte wie `abandonPoints`, Zonen werden zurückgesetzt, Garnison frei. Bot besetzt die Planeten. 
- Ereignisse bedrohen schwach besetzte Planeten (v0.9.141, `src/game/occupationRaid.js` + Test, UI `OccThreat` in `PlanetMap.jsx`, Tab-Punkt über `badges.js`, APK-Meldung id 391 in `native/notify.js`, Aufruf in `engine.tickCore`, Bot-Alarm in `tools/playtest/bots.js`): Eroberte Kampagnenplaneten (Kepler-7, Hyperion) mit weniger als 2 Garnisonsposten (`OCC_RAID.safePosts`) werden gelegentlich von KI-Banden angegriffen (in den Vorboten der Invasion von Verheerern), leere Planeten bevorzugt. Läuft in echter Zeit, auch offline, Zustand `state.occRaid` {t, clock, inc, day, lastEnd, seen, hurt, history}. Ablauf: alle 3 h Wurf (40 %), Anflug 8-15 Min mit Warnung (Karten-Tab-Punkt, Karte zeigt Countdown, Haltechance, Knopf Alarm = Garnison +30 %), Garnison einteilen wirkt sofort. Fairness: Schonfrist 2 h nach Eroberung, 6 h Pause nach einem Angriff, höchstens 2 am Tag, keine Angriffe in der Ruhephase, Stärke höchstens 0,8 x Teamkraft, Underdog-Schutz, Folgen mild: nie Zonenverlust; Niederlage = 10 % Credits (gedeckelt) und Besatzungsbonus ruht 4 Std.; Sieg = Beute. Opfern bleibt jederzeit möglich. Ab 2 Posten ist der Planet sicher. Offen: Kriegsplaneten haben ihre eigenen KI-Angriffe (war.js) und sind nicht betroffen; Chronik-Eintrag erledigt (0.9.143: `chronicle.js` Arten `occ-held`/`occ-hit`, Aufruf in `engine.tickCore`, Bericht „Während du weg warst“ mit Test in `chronicle.test.js`); ein Replay gibt es dafür nicht.

### 3.5 Raumfahrt: Schiff, Station, Kreuzer, Flotten
- Raumschiff: nach ganz Kepler-7, Pflicht für Hyperion und den Krieg (`fleet.js`, v0.9.78).
- Station mit 1–3 Docks, Ausbau, Verlegen (3x Stationspreis, 8 h), braucht einen ganz besetzten Kriegsplaneten.
- Kreuzer (3/5/8x Bossen), Crew, Kaderplätze je Kreuzer, Crew trainieren. Verteidigungsflotten (Kreuzer stationiert auf einem Planeten, `flotilla.js`, v0.9.83).
- Flaggschiff als Einheit `flag` mit Begleitschiffen (v0.9.98).
- Raumschlachten mit Konterring Jäger > Bomber > Zerstörer > Fregatte > Jäger (`spaceBattle.js`, PR 109, v0.9.79). Orbitalwachen, Abfangen eingehender Angriffe.
- Schiffsoptik modular (`pixel/spaceScene.js`, Looks player/rust/swarm/iron/purge; Rivalen falcon/lance/orion; PR 135, v0.9.99).
- Kreuzer-Typen und Stations-Ausrichtungen mit Teamfarben (PR 139, v0.9.103).
- Station im Lager: Kreuzer liegen in den Docks, Begleitschiffe patrouillieren, bei Angriff Ausflug und Gefecht (v0.9.109).
- Stationsangriffe auf Rivalen (`siege.js`, PR 117, v0.9.86): Buffs (Koordinierter Schlag, Mischverband, Nachschub, Moral), Mali (Stationsabwehr, Alarm, Fernflug, Underdog-Schutz). Sieg: Beute und 12 h Wrack beim Gegner. Rückzug mit Verlusten (Rückzug über Kreuzer nach Niederlage).

### 3.6 Galaxiekrieg (Prestige) und Planeten
- Eine gemeinsame Galaxiekarte, Krieg auf derselben Karte wie PvE (v0.8.0).
- Planeten: HQ plus Gebietsmehrheit nötig, x2 Abwehr am HQ, Systembonus, wenn alle Planeten eines Systems besetzt sind (v0.9.70).
- Planetentypen (Wüste, Lava, Eis, Dschungel, Ozean, Gasriese, Industrie, Kristall, Mond, Trümmergürtel, Kollapskern) mit Faktoren (`planetData.js`, PR 103, v0.9.74).
- Monde (5) mit Orbitalhoheit (`world.js`).
- Fairness: KI höchstens 0,8x Teamstärke, letztes Gebiet bleibt, Angriffe nur auf Ziele mit mindestens 70 % eigener Stärke, Underdog-Bonus bis +100 %. Kampfboni aus Krieg und Kommando gedeckelt +50 %.
- Kriegskampf in `warCombat.js` (Fraktions-Kampfstile, Klassenmatrix).

### 3.7 Fraktionen
9 Fraktionen, mit Looks, Steckbriefen und Konterring. Daten: `ORIGINS`/`SYNERGIES` in `src/game/data.js`, Texte `FACTION_LORE` in `lore.js`, Looks `ORIGIN_LOOKS` in `src/pixel/rig/factionLooks.js`, Fahrzeug-Lack `SKINS` in `vehicleArt.js`, Ring und Kriegsdoktrin in `matchup.js`, Stilblätter `tools/imagegen/factions/*.json`.
- Legion, Androiden, Xeno, Piraten (Grundstock), Aschenorden und Helix-Konzern (PR 47/54, v0.9.34).
- Neu in v0.9.152 (Owner 2026-12-16), jede mit eigener Mechanik und eigenem Bonus-Schlüssel (`engine.js`, Konstanten `DIVIDEND`, `ENTRENCH`, `VENOM`; Effekte in `bonusScene.js`, Chips im Synergie-Panel):
  - **Freihändler-Gilde** (`guild`, Synergie Handelsbund, `dividend`): jeder normale Abschuss +2/3/4,5 % Schaden, bis 10 Stapel, verfällt beim Rückzug.
  - **Grenzsiedler-Miliz** (`militia`, Schanzwerk, `entrench`): baut in 15 s im Gefecht bis −15/25/35 % erlittenen Schaden auf und schießt aus der Stellung mit vier Fünfteln davon mehr Schaden; endet beim Rückzug.
  - **Schattensyndikat** (`syndicate`, Nervengift, `venom`): Gegner verlieren 0,8/1,4/2,1 % ihres Lebens pro Sekunde an der Panzerung vorbei, Bosse gut ein Drittel davon. Abgrenzung zu den Stummen: immer sichtbare Magenta-Signale.
- Ring (jede schlägt genau die nächste): Legion > Xeno > Helix > Androiden > Miliz > Piraten > Gilde > Syndikat > Orden > Legion. `ORIGIN_DOCTRINE` gleicht Rohstärke aus; Matchup-Scan (`tools/playtest/matchup-scan.js`, Test in `matchup.test.js`) hält alle Fraktionen bei 47-53 % Siegquote (Stand 0.9.152: 48,8-51,3 %). Kepler-7-Archetypen (`balance.js`) für die neuen drei: 9-12 h, im Rahmen der übrigen.

### 3.8 Saisons, Invasions-Ereignis und Story
- Saison = 30 Tage. Phasen: Funkstille (2 Tage, kein PvP), Rückeroberung (21 Tage), Vorboten (4 Tage), Invasion (3 Tage). In der Invasion keine Spielerkämpfe (`season.js`, `EVENT_PHASES`, v0.9.44 ff.).
- Ereignis = Invasions-Art, zufällig für alle gleich, feste Rotation, letzte zwei Arten gesperrt (`purgeKinds.js`): swarm (Basis), ashstorm (Bastion x1,5, Gegner „Die Glutbrut“, bis 0.9.151 „Aschenbrut“), silence (Funk x3), return (Spenden x1,5), hunt (härtere Wellen), collapse (Sternbruch, die Karte ändert sich).
- Wellen mit Tageslimit 12/Tag, Bastion, Spenden, Funkdienst, Stufen mit Belohnungen (Titel, Banner, Trophäen, Kommandopunkte) (PR 69, v0.9.47).
- Überlebende: min(halbe Crew, Kontingent); Level-Deckel 40 bzw. 100 im Bunker; Credits-Höchstbetrag (PR 63, v0.9.44). Zusätzlich Schonfrist für Neue (Kontingent 9).
- Chronik, Zeitrechnung NZ (Saison 1 = 412 NZ), Annalen von Kepler als Story-Archiv (PR 125, v0.9.92), Ehrentitel statt Ranglisten.
- Spielleiter-Auftrag für Story-Texte und neue Arten: `docs/spielleiter.md`. Mehr-Saisons-Simulation: `tools/playtest/world/` (`node tools/playtest/world/run.js --seasons 4 --jobs 4 --out <dir>`, ~5,5 h auf 4 Kernen, Fortsetzen mit `--from N`, fertige Spieler-Chunks werden übersprungen; Bericht mit `report.js`). Lauf 2 (0.9.128, 7 Kompanien, 4 Saisons): keine harten Funde, Ergebnis jede Saison "Gehalten", Idler bleibt bei Galaxie-Stufe 0, Erholung nach der Invasion für Aktive unter 1 h (offen beim Owner). Bericht: Projektordner `playtest/saisons-412-415-lauf2.md`.
- Sternbruch (collapse): Planetenkarte ändert sich, Kettenreaktion im System (v0.9.78).
- Späteinsteiger-Fairness (Kriegsarchiv, Frontzulage, Schonfrist, PvP-Deckel; `catchup.js`, PR 92, v0.9.68).
- Kernfresser als Gegner der Sternbruch-Saison (`devourers`, PR 129, v0.9.95).

### 3.9 Langzeit-Fortschritt
- Forschung (8 Knoten, Echtzeit, auch offline), Relikte (16, Boss-Drops mit Glückszähler), Erfolge (+0,1 % Credits je Erfolg, max 5 %). `meta.js`, Archiv-Panel mit Tabs Forschung/Relikte/Erfolge (PR 94, v0.9.65).
- Tagesaufträge (3/Tag, Dauerbonus bis +20 %), Hinweis-Chip im Crew-Tab (`daily.js`, v0.9.19/0.9.24).
- Offline-Beute verdoppeln (12 h Abklingzeit, `offlineBoost.js`, v0.9.61).

### 3.10 Komfort, Bedienung, Hilfen
- Zahlen-Schreibweise kurz/wissenschaftlich/voll (v0.9.61).
- Klänge per WebAudio, keine Assets (`audio.js`, v0.9.62).
- Lokale Benachrichtigungen in der APK (`notify.js`, v0.9.63).
- Onboarding-Hinweise (`hints.js`, v0.9.21, Erweiterung 0.9.64).
- Einführungen Flotte/Krieg als GuideCard, wieder aufrufbar in den Optionen (PR 121, v0.9.90).
- Verständlichkeit (Thread „Einstieg, Erklärungen und Menüs“, PR 158 v0.9.118 und v0.9.120): Guides `start` (Erste Schritte), `camp`, `daily`, `garage`, `auto` in `guide.js` (Ziele per `data-guide`, CSS-Selektoren am Ende der guide-target-Liste in `styles.css`, Text max. 150 Zeichen). Lager-Kacheln (`CampPanel.jsx`, `.camp-tile`), beschriftete Crew-Chips, Hilfetexte (`.base-help`) in Missionen/Wache/Hangar. Teamboni als Chips mit Herkunft (`SynergyPanel.jsx` BuffChips), Eigenschaften/Herkunft per Tippen erklärt (`CharTags.jsx`, `.tip-box`). Kleine Schrift auf mindestens 0,8 rem. Karte/Krieg (v0.9.122): `Tips.jsx` (`TipChips` für antippbare Kennzahlen, `Legend` für Zeichenerklärung), ?-Knopf in `MapPanel.jsx`, Kennzahlen in `WarPanel.jsx`/`BasePanel.jsx` als Chips. Neue Features: Hilfe als Tipp-Erklärung statt `title`/Hover, Text kurz.
- Erfolgs-Banner (`moments.js`, `MomentToasts.jsx`).
- Spielstand-Export (PR 25, v0.9.13).
- Test-Modus: `?dev=1` oder siebenmal auf die Versionsnummer tippen (`dev.js`, `DevPanel.jsx`). Dort neue Funktionen mit Cheat ergänzen.

### 3.11 Online und Mitspieler
- Firebase-Projekt `nova-vanguard-ddaa6` (Spark, kostenlos). Config in `src/online/firebaseConfig.js`. Regeln: `firestore.rules`.
- Login mit Google oder anonym. Cloud-Spielstand `saves/{uid}`, Abgleich: das zuletzt aktiv gespielte Gerät gewinnt (`sync.js`, PR 3 bzw. v0.6.0; Einrichtung seit 2026-12-11).
- Echte Mitspieler (PR 149, v0.9.113): öffentlicher Schnappschuss `players/{uid}`, Roster, Angriffe `attacks/{ziel}_{6h-Fenster}`, Startwelt-Claim `starts/{welt}`, Galaxie-Summe der Beiträge (`online.js`, `useOnline.js`).
- PvP-Synchronität (0.9.139): Beide Seiten sehen dieselbe Schlacht. Der Angriff trägt a, b, seed, hpB und einen Fingerabdruck `dg` (`spaceBattle.battleDigest`). Der Verteidiger rechnet nach und vergleicht (`checkPlayerAttack`, bei Abweichung z. B. andere Spielversion: verworfen) und schreibt `verdict` ('ok'/'rejected') und `vcode` (Grund) ins Angriffsdokument. Der Angreifer holt das Urteil alle 45 s (`fetchVerdicts`, `state.siege.sent`, `online.applyVerdict`) und sieht es im Kriegslog. Schiffswerte rechnen mit `detPow` (nur +, *, sqrt) statt Math.pow, damit jede Engine bitgleich rechnet. Live (0.9.140): `firebase.js` `watchIncoming` (ein onSnapshot-Listener auf die eigenen ungelesenen Angriffe, nur bei sichtbarem Spiel, lädt das volle Firestore-SDK lazy) und `watchVerdict` (ein Listener je gesendetem Angriff, endet mit dem Urteil); zählt im Spark-Tarif nur als normale Lesezugriffe. Ein eintreffender Angriff öffnet sofort das Replay (`App.jsx` liveBattle). Abfragen alle 3 Min. bleiben als Rückfall. Gemessen gegen die echte Datenbank: ca. 260 ms vom Senden bis zum Listener. **Neue Firestore-Regeln nötig** (Update-Regel für attacks erlaubt `verdict`/`vcode`): `firestore.rules` veröffentlichen. Tests: `src/game/online.test.js`, Regeln `scripts/online-rules-test.mjs` (Emulator), Zwei-Konten-Test gegen die echte Datenbank `npx vite-node scripts/online-live-test.mjs` (räumt Konten und Spielerdokumente auf; `attacks/*` ist per Regel nicht löschbar).
- PvP ohne Server: Der Angreifer rechnet die Schlacht, der Verteidiger prüft nach (`stationRaid.checkPlayerAttack`), 70-%-Regel, Schutz 6 h nach einem Angriff, 10 Min. Abstand zwischen Angriffen.
- Telemetrie anonym, standardmäßig an (Opt-out, v0.9.117): einmaliger Hinweis beim ersten Start, Abschalten in den Optionen. Sammlung `telemetry/{sid}`, Auswertung `scripts/analyze-telemetry.mjs` (PR 55, v0.9.34; Opt-out PR 157).
- Push-Nachrichten: Token in `pushTokens/{uid}`, Versand über `api/push.js` (Vercel-Funktion, Dienstkonto in den Umgebungsvariablen), Fallback Abfrage beim Öffnen. Owner-Schritte in `docs/push-und-apk-anmeldung.md` (PR 145, v0.9.106).
- Stationsangriffe auf die eigene Station (Spieler, Raubflotten, Invasion) mit Alarm und Fairness (PR 123, v0.9.91).
- Angriffe auf Mitspieler über Firestore: Bis die neuen Regeln in der Firebase-Konsole veröffentlicht sind, fehlen Schreibrechte (Owner-Schritt, siehe Offen-Liste).

### 3.12 Android-APK und Updates
- Capacitor-Hülle (`android/`, appId `de.novavanguard.app`), Homescreen-Widgets (`NovaWidget`, `RunWidget`, `WarWidget`, PR 70, v0.9.50) und `openExternalUrl` in `NovaWidgetPlugin.java`.
- Eigene OTA-Updates: `scripts/ota-bundle.mjs` (zip + SHA-256 im Manifest), `vercel.json` (CORS, no-store), `src/native/ota.js` (Capgo, `kill`-Delay + Neuladen nur auf Tipp, Resume/Online-Check), `src/native/apkUpdate.js` (`@capacitor/app`, App-Hub-API `https://app-hub-nu-lemon.vercel.app`, Start-/Resume-/Online-Check, Back-Button-Schutz).
- Einheitlicher, zentrierter Update-Screen (`src/components/OtaUpdate.jsx` als blockierendes Top-Layer-`<dialog>` für APK- und OTA-Updates) und Versions-Sheet in `SettingsPanel.jsx` (installierte APK-Version, kombinierte Update-Suche, direkter App-Hub-Link).
- Signierte Release-APK & App-Hub (v0.9.159): `.github/workflows/build-android-apk.yml` baut bei nativen Änderungen auf `main` oder manuell (`workflow_dispatch`) die fest signierte `NovaVanguard.apk` (`versionCode = 100 + github.run_number`) und veröffentlicht sie auf GitHub Release `android-latest` für App-Hub. `playtest.yml` bleibt manuell.
- OTA-Nummer und Anzeige in den Optionen (PR 65, v0.9.45).
- Native Google-Anmeldung für die APK (PR 145).

### 3.13 Balancing und Tests
- Zielkurve (aktiv): Gebiet 1 ~20 Min., Gebiet 2 ~35 Min., Gebiet 3 ~1,5 h, Gebiet 4 ~2,5 h, Gebiet 5 ~4 h, Kepler-7 ~9 h (`balancing.md`, `progress-curve.md`).
- Simulation: `node scripts/balance-sim.mjs` (~1 Min.), `scripts/catchup-sim.mjs`, `scripts/rebuild-sim.mjs`.
- Bot-Playtest: `npm run playtest` (Bots optimizer, idler, brute, chaos, casual, seasonist u. a. in `tools/playtest/bots.js`). Ergebnis: `playtest-report/report.md`. Ein voller Lauf dauert ~30 Min. und muss lokal im Thread laufen, nicht im Hintergrund abgebrochen werden (siehe `CLAUDE.md`).
- Regel-Tests: `npm test` (vitest, viele `*.test.js` neben den Modulen).
- Online-Regeltest: `firebase emulators:exec --only firestore,auth --project demo-nv "node scripts/online-rules-test.mjs"`.

### 3.15 Absturzschutz und Testnetz (0.9.138)
- Zeichenschleifen: `src/pixel/sceneLoop.js` (`startLoop`, 0.9.125) fängt Fehler je Bild ab und plant immer das nächste Bild (Kampf, Lager, Raumschlacht, Zwischensequenz).
- `SafeBoundary` (`src/safe.jsx`, React-Fehlergrenze) umschließt Kampf-Tab, jeden Tab (setzt sich beim Tab-Wechsel zurück), jedes Fenster (`Sheet.jsx`), Toasts, Einführung, Zwischensequenz und Kriegsbericht. Mit „Erneut versuchen“; Zwischensequenz und Bericht gelten bei einem Fehler als erledigt, damit nichts hängen bleibt. Fehler gehen gedrosselt an Sentry. Die oberste Grenze in `main.jsx` bleibt als letztes Netz.
- Rendertest (`src/pixel/renderAll.test.js`, Schein-Canvas `src/testing/fakeCanvas.js`, läuft in `npm test`): baut und zeichnet jede Figur, jeden Gegner und Boss, jede Klasse/Unterklasse/Herkunft, jedes Gebiet mit Zonen, jedes Fahrzeug in jedem Skin, jedes Schiff, jeden Kreuzertyp, Lagerbilder und alle Zwischensequenzen. Neue Figuren, Fahrzeuge, Szenen und Themen werden dadurch automatisch mitgeprüft.
- Browser-Rauchtest (lokal, nicht in `npm test`): `npm run dev -- --port 5199`, dann `node tools/smoke/smoke.mjs <save.json>` (Spielstand z. B. `node tools/readability/mksave.mjs 24 /tmp/save-24.json`; Handy und PC getrennt mit `DEV=handy-390` bzw. `DEV=pc-1440`). Läuft alle Gebiete (Zone 1 und Boss 20) und alle Tabs samt Knöpfen ab und meldet Seiten-/Konsolenfehler und Ersatzanzeigen. Stand 0.9.124: 450 Prüfungen, keine Befunde. Dauer ca. 12 Minuten je Gerät; nicht im Hintergrund laufen lassen und dann den Turn beenden.

---

---

### 3.13a Story, Szenen-Ort und Galaxie-Meldungen (v0.9.132)
- Zwischensequenzen zeigen den Ort (`src/game/place.js` `placeNow`, Badge in `Cutscene.jsx`: Planetenbild + Zeile). Orbit-Szenen (Schiff, Station, Kreuzer) nennen Bastion und System. Kriegsszenen aus `moments.js` geben den Planeten des Ereignisses mit (`scene.place`). Annalen-Wiedergaben haben `noPlace`.
- Story-Texte kennen Station, Schiff und andere Kompanien (`story.js` `situationLine`, an Kapiteltexte angehängt); das Invasions-Ende erwähnt zerstörte Bastion/Kreuzer. Alle Szenentexte laufen durch `withHome` (eigener Heimatplanet statt festem „Kepler-7“).
- Galaxie-Meldungen (`src/game/news.js`, Firestore-Sammlung `news`, Regeln in `firestore.rules`): Eroberung eines Planeten (HQ) oder zerschlagene Rivalen-Station wird von der eigenen Kompanie gemeldet (`useOnline` newsOut, gemerkt in localStorage), andere sehen Banner (`MomentToasts`) und eine Liste in den Annalen. Kontingent: nur neue Einträge, Abfrage mit dem Roster-Takt. Owner-Schritt: Regeln neu veröffentlichen.

### 3.16 Pixel-Symbole, Missionsauswahl, Flottenanzeige (v0.9.142)
- **Pixel-Schrift statt Emojis:** `tools/pixelfont/glyphs.mjs` (10x10-Raster je Symbol, Palette, Kontur automatisch) -> `node tools/pixelfont/build.mjs && python3 tools/pixelfont/build.py` (braucht `pip install fonttools`) erzeugt `src/pixel/nova-icons.ttf` (COLRv0-Farbschrift) und `src/pixel/icon-font.css` (unicode-range). `styles.css` setzt `NovaIcons` als erste Schrift, die Canvas-Texte in `campScene.js` ebenso. Dadurch ersetzt die Schrift die System-Emojis überall (Text, Buttons, SVG). Fahrzeuge und Piraten haben eigene Codepunkte (U+E100..E110, `VEHICLES[].icon`, `'\uE110'`). Neues Symbol: in `glyphs.mjs` ein `def([...Emojis], rows)` ergänzen und neu bauen. Nicht abgedeckte Emojis fallen auf das System-Emoji zurück; Textzeichen (✓ ✕ ★ ✦ ☀) bleiben Text.
- **Missionen:** `FigureTile` in `BasePanel.jsx` (Porträt, Klasse/Unterklasse, Stufe, Eigenschafts-Symbole) für Wache und Missionsauswahl.
- **Raumschiff/Station:** `campScene.js` zeichnet dort keine Wachen und Fahrzeuge mehr (sie schwebten).
- **Begleitflotte:** `components/ShipBanner.jsx` (Kreuzer vorn, Begleitschiffe dahinter) in der Schiffsansicht (`FleetPanel.jsx`), Typkacheln mit Schiffsbild (`FleetTypes.jsx`), Raumschiff-Lagerstufe zeigt patrouillierende Begleitschiffe (`camp.js` campShipFleetView).
- **Orbit auf der Karte:** `flotilla.js` orbitStatus; `SystemMap.jsx` zeichnet Ringe (grün gestrichelt = Stellplatz frei, blau = eigene Wache, rot = Orbitalwache) mit Legende; die Planetenkarte (`WarPanel.jsx` OrbitLine) bietet Knöpfe „Kreuzer abstellen“.

### 3.18b Etappe 2, Nachbesserung (v0.9.160)
- Owner-Feedback: rau, Figuren schweben, Fahrzeuge gepixelt, Effekte ohne Tiefe, Laufen wirkt komisch.
- Boden: weicher Radialschatten (`hdShadow`), Füße leicht eingesunken. Fliegende Klassen schweben 22 px hoch, Schatten kleiner.
- Fahrzeuge: `tools/imagegen/vehikel.mjs` (15 Bilder, Legion-Look) + `vehikel_build.py` -> `public/art/h2/veh-<id>.webp`, `vehikel.json`; `drawHdVehicle` in `hdScene.js`. Eine Haut für alle Fraktionen.
- Zonenwechsel in der neuen Grafik: Schwarzblende (`vs.fade`), kein Laufen, Gegner blendet ein.
- Schildwall: `cfxBack` (Rückwand, Bodenlicht) vor den Figuren, Vorderkante mit Wabengitter und Einschlagwellen (`cfxDomeHit`); alter Viertelkreis-Schild nur noch ohne neue Grafik.
- Offen: Fahrzeuge je Fraktion, Effektstärke in Optionen.

### 3.18c Schaukasten und Fraktionsfarben (v0.9.161)
- `galerie.html` + `src/galerie/main.js` (mitgebaut): Tabs Figuren (9 Fraktionen x 12 Klassen), Fahrzeuge (15, groß), Effekte (Klasse einzeln, Alle, Schildwall, Barriere; Auto-Schuss). Als eigenes Test-Artifact veröffentlicht.
- `src/pixel/hd/theme.js`: `setTheme(origin)`, `T(farbe)` dreht blaue Töne auf die Fraktionsfarbe (`FACTION_HUE`); genutzt in Kuppel/Schildwall (`classFx.js`) und Barriere (`bonusScene.js`). Theme = häufigste Herkunft im Trupp.
- Fahrzeuge in der Kampfszene (neue Grafik): Spur `HD_LANE` 50 px über der Bodenlinie, Hauptfahrzeug links, Armee rechts daneben, Größe x1,2.
- Nur Jetpack-Figuren schweben (Späher stehen am Boden).
- Probe: `VEH=stomper tools/hd/fx-probe.mjs ...` setzt ein aktives Fahrzeug.

### 3.19 Regelwerk Kampfszene (v0.9.165)
- Aufstellung, Fahrzeug-Maßstäbe, Ankerpunkte, Ebenen, Schilde und Farben stehen in `docs/kampfszene.md` und gelten für beide Grafiken. Neue Klassen: Reihe in `RANK` (`formation.js`) eintragen; neue Fahrzeuge: Höhe in `VEH_SCALE_S` oder Breite in `VEH_FLY_W_S`. Offen: Owner prüft am Gerät; Pixel-Flieger (Kanonenboot, Sanitätsgleiter) sind alte kleine Sprites.

### 3.20 Figuren mit waagerechter Waffe, projizierte Schilde, alle Fahrzeuge greifen an (v0.9.166)
- Owner 2026-12-18: Figuren nicht drehen, lieber neu generieren. Alle Figuren (Legion + 8 Fraktionen) neu aus `tools/imagegen/fraktionen.mjs` (Haltung `POSE`/`POSE_FLY`/`AIM`): strenge Seitenansicht, Waffe waagerecht, Mündung vorderster Punkt. Legion-Bilder heißen roh `terran-<klasse>-ganz.png` und werden in `figur_build.py` zu `fig-<klasse>`. Anker für die übrigen Fraktionen ist die neue Legion-Figur Frontkämpfer (Stil und Haltung).
- Die Zieldrehung (`aim` in `figur.js`) ist entfernt. Nur noch Atmen, Rückstoß, Treffer, Fallen.
- Schild: `figur_build.py` misst die Vorderkante des getragenen Generators (`shield: [x, oben, unten]` in `figuren.json`). `drawHdFigure` gibt die Kante mit der gezeichneten Pose zurück (`sh`), `heldShield` (`classFx.js`) projiziert die Energiewand direkt davor (Kopf bis Boden, Lichtfäden vom Generator). Nur der vorderste Träger zeigt die Wand, hintere leuchten nur am Generator.
- Fahrzeuge: Takt je Fahrzeug `VEH_PERIOD` (`PixelBattle.jsx`); neue Angriffe in `cfxVehicle` für Späh-Gleiter (Schiene), Truppengleiter (Zwillings-MG), Prisma als Begleiter. Begleitfahrzeuge der Armee schießen jetzt mit eigenem Takt (`vs.army`). Prisma-Dauerstrahl startet an der HD-Mündung. Neu generiert (`vehikel.mjs`): Jagdbike ohne Fahrer, Späh-Gleiter/Truppengleiter/Bunker mit sichtbarer Waffe; `vehikel_build.py [ids]` ersetzt nur diese Einträge in `vehikel.json` (Mündungen von Dachgeschütz/Schiene dort von Hand). Lange flache Fahrzeuge (Gleiter, Bike) nach Länge skaliert (`VEH_LEN_S`).
- Kosten: 108 Figuren + 4 Fahrzeuge, rund 6,3 $ Listenpreis. Google bremst nach etwa 30 Bildern mit 429 ("spending cap"); kurze Pause oder höhere Grenze, dann weiter (Skripte überspringen vorhandene Bilder). Kein Bot-Playtest nötig: nur Grafik, keine Spiellogik geändert.
- Effekte: Granate mit Glutspur und Kontur, kurze Raketen-Rauchspur, in der neuen Grafik keine Pixelquadrate (Partikel weich) und keine Pixelstriche bei übrigen Geschossen.
- Owner-Plan (später, nicht jetzt): je Fraktion eigene Variante jedes Fahrzeugtyps; je Fraktion 1-2 exklusive Einheiten und 1 exklusives Fahrzeug (siehe Offen-Liste).

### 3.18 Neue Grafik Etappe 2: Fraktions-Figuren und Klasseneffekte (v0.9.158)
- **Fraktions-Figuren:** alle 9 Fraktionen x 12 Unterklassen als handgezeichnete Ganzfiguren (`public/art/h2/fig-<herkunft>-<klasse>-*.webp`, Herkunft = Schlüssel aus `ORIGINS`, Legion/`terran` bleibt ohne Präfix). Erzeugung `tools/imagegen/fraktionen.mjs --fac <herkunft>` (je Klasse EIN ganzes Bild; Stil-Anker Legion-Frontkämpfer `out/raw/anker/vanguard.png`, Fraktions-Stilblatt als zweite Vorlage, Gilde/Miliz/Syndikat nur per Text), Bau `figur_build.py` (nimmt vorhandene Bilder automatisch auf; Beinerkennung jetzt auch bei Krallenfüßen). 96 Bilder, ca. 5,5 $ (gesamt bisher ca. 10 $). Einige Figuren ohne Beintrennung (Geschützbauer mit Geschütz, einzelne Mäntel): starr, funktioniert.
- **Spiel:** `hdScene.js` `figFor(c)` nimmt `<c.origin>-<Klasse>`, sobald geladen (Bilder laden bei Bedarf, bis dahin Legion-Figur), `figClass(id)` liefert die Klasse. Test `classFx.test.js` prüft alle Fraktionen x Klassen.
- **Klasseneffekte** (`src/pixel/hd/classFx.js`, nur Code, aufgerufen aus `PixelBattle.jsx`): jede Unterklasse hat einen Effekt, der von ihrer Figur ausgeht: Frontkämpfer Mündungsfeuer+Hülsen, Grenadier Granatenwurf+Druckwelle, Schildträger Schildpuls+Bodenfunken, Koloss Stampfer+Staub, Sanitäter Heilwellen, Drohnenarzt Heilstrahlen zu jedem Verbündeten, Präzisionsschütze Laser+Leuchtspur+Kopftreffer, Späher Zielerfassung, Jetpack-Jäger Flammenkegel+Düsen, Fallensteller Fangdraht+Zuschnappen, Geschützbauer Geschütz-Salve, Saboteur Blitze+Störfunken. **Schildwall:** ab 2 Bollwerken/Kolossen Kuppel über dem Trupp und Energiebögen von Schild zu Schild. Wucht: Hit-Stop (50 ms, höchstens alle 0,5 s), Wackeln, Funken, Staub. Rein optisch, Spiellogik unverändert. Vorschau `tools/hd/fx-probe.mjs` (Playwright, lokal).
- **0.9.160 Effekte/Figuren:** Schützen legen beim Schuss die Waffe an (Winkel aus Mündung/Körpermitte je Figur, `AIMLESS` = Schild-, Werkzeug-, Fallenfiguren ohne Anlegen), Kampfhaltung (`ready`). Schildkuppel (ab 2 Schildträgern, `cfxBack`/`cfxAmbient` in `classFx.js`) mit sichtbarem Aufbau: Bodenring, Strahlen aus den Schilden zur Spitze, Kuppel wird vom Boden hochgezogen (`domeBuild`, `buildClip`); Barriere-Blasen und Drohnenwand nutzen dasselbe Wabengitter (`shieldFx.js`, unter der Kuppel entfällt die Blase). Jetpack: Raketensalve. Eigene Fraktionseffekte (`EXCLUSIVE`, Schlüssel `<Fraktion>-<Klasse>`): terran-vanguard, xeno-marksman/-fieldmedic, android-marksman/-saboteur, helix-grenadier/-trapper, pirate-grenadier, order-vanguard, guild-turret, militia-vanguard, syndicate-saboteur. Neue Effekte dort eintragen und in `cfxDraw` zeichnen. Team-Geschosse sind in der neuen Grafik unsichtbar (`quiet`), gezeichnet wird nur von den Klasseneffekten. Offen: Owner prüft Look am Gerät; weitere Fraktions-Einheiten bei Bedarf.
- Offen: Effektstärke abschwächbar machen (Schalter `cfx.calm` existiert, noch nicht in den Optionen); Frontkämpfer/Koloss-Mechanik (Owner-Entscheidung); Gegner-Fraktionen/andere Gebiete noch Pixelgrafik; Hände/Waffen der Ganzfiguren sind starr.

### 3.17 Neue Grafik im Spiel, Etappe 1 (v0.9.156)
- **Handgezeichnete Figuren im Kampf** für Kepler-7 · Rostwüste (`HD_REGIONS` in `src/pixel/hd/hdScene.js`): alle 12 Unterklassen, Schrott-Bot, Schrott-Schütze, Plünderer, schwerer Plünderer, Boss Varok, neuer Wüstenhintergrund. Seit 0.9.157 Ganzfiguren: jede Figur ist ihr ganzes Bild, nur an der Hüfte geschnitten (`src/pixel/hd/figur.js`, Bau `tools/imagegen/figur_build.py`, Bilder `public/art/h2/fig-*.webp` + `figuren.json`, gehen ins OTA-Paket). Kein Zeilenraster und keine Pixel-Basis in der neuen Grafik (außer bei Überfällen). Andere Gebiete und der Schalter „aus“ zeigen die alte Pixelgrafik.
- **Schalter** in den Optionen: „Neue Grafik (Test)“ (localStorage `nova-vanguard-hd-art`, Standard an).
- **Falle des Fallenstellers** fliegt bei unterbrochenem Ladeangriff zum Gegner und schnappt zu.
- Erzeugung und Gelenk-Bestimmung: `tools/imagegen/spielgrafik.mjs`, `spiel_build.py`, `rig_fit.py`; Ablauf in `docs/bildgenerierung.md` (Etappe 1).

### 3.14 Designsystem (Menüs und Panels)
Ziel: Alle Tabs, Sheets und Panels sehen gleich aufgebaut aus (Owner 2026-12-16: modern, aufgeräumt, gut erklärt). Regeln:
- **Tokens** (oben in `src/styles.css`): Abstände `--sp-1..4` (4/8/12/16 px), Schrift `--fs-sm` 0,8 rem (Minimum), `--fs-md` 0,95, `--fs-lg` 1,15, `--fs-xl` 1,4, Flächen `--surface`, `--surface-2`, Linie `--line`, Tippfläche `--tap` 44 px.
- **Tab-Kopf**: `PageHead` (`src/components/PageHead.jsx`, Texte in `PAGE_INFO`): Symbol, Titel, eine Erklärzeile. Wird in `App.jsx` über jedem Tab gezeigt. Neue Tabs dort eintragen.
- **Abschnitte**: `Group` (ebenda) = Überschrift in Großbuchstaben plus Karten (`.card`). Keine losen `h3` oder Textzeilen mehr; Optionen sind in vier Gruppen sortiert.
- **Umschalter** mit mehreren Ansichten: `.war-switch` (gleich breite Segmente, bei vier Einträgen der letzte als volle Zeile). Kennzahlen: `TipChips` (`Tips.jsx`).
- **Details auf Tippen**: Sheets (`Sheet.jsx`), Einführungen (`GuideCard`), Zwischensequenzen immer über `Cutscene.jsx` (gleiches Layout für alle Ereignisse).
- **Robustheit**: Die Kampfzeichenschleife (`PixelBattle.jsx`) fängt Zeichenfehler ab und läuft weiter; `frameAt` fällt bei fehlender Animation auf idle zurück (Boss-Hänger, 0.9.124).
- Teil 2 (0.9.125): Kacheln (`.tile`, `.camp-tile`, `.offer`), `.fleet-card`, Belagerungsliste (`.siege-mods`) und Flotten-Überschriften nutzen dieselben Tokens (CSS-Block „Designsystem Teil 2“ am Ende von `styles.css`).
- **Teil 3 – Redesign (0.9.135+, Owner: „überladen, Kacheln, weniger scrollen“)**. Konzept und Vorher-/Entwurfsbilder im Projektordner `nova-vanguard/redesign/`. Regeln:
  - Ein Bildschirm = eine Hauptaufgabe: oben das Hauptbild (Karte, Szene, Raster), darunter höchstens ein Kachelraster. Keine Fließtexte im Tab, Erklärungen hinter `?` oder Antippen.
  - Bausteine in `src/components/ui.jsx` (CSS `src/ui.css`): `HubGrid`/`HubTile` (Kachel: Symbol, Titel, eine Statuszeile, Badge, optional Fortschritt; `cols={3}` kleine Kacheln, `className="is-bar"` Kachelleiste), `Pill`/`PillRow` (Kennzahlen, `tone="alert"` für Warnungen, mit `onClick` → Erklär-Sheet), `List`/`ListRow` (Einstellungs-/Listenzeilen mit Wert rechts), `Segment` (Reiter in Sheets), `input.switch` (Schalter).
  - Am Handy ist `PageHead` ausgeblendet (die Tab-Leiste benennt den Tab), am PC bleibt er.
  - Karte: Kopf = Zurück-Pfeil + Ortsname (+ Ebene darüber) + ⌖ ? ⛶; Kriegslage als Pillen (`WarBar`), Einsätze als eine Pille (`ActivityPill`), Kommando/Meldungen/Bericht als Kachelleiste (`WarTiles`) mit Sheets. Die Kopfzeilen der Kartenansichten (`.rm-head`) sind in der Karte ausgeblendet.
  - Kommando: Segment Skills/Ruhestand, Skills als 3er-Kacheln mit Stufenbalken, Detail + Kauf unter dem Raster.
  - Bereichs-CSS je Bereich in eigener Datei: `src/ui-flotte.css`, `ui-lager.css`, `ui-crew.css`, `ui-optionen.css` (vermeidet Konflikte bei parallelen Threads). Neue Bereiche genauso.
  - Lager (0.9.136): Szene mit Stufen-Pille (Sheet) und `?`, darunter Pillenzeile und 6 Kacheln (Missionen, Wache, Flotte, Hangar, Labor, Aufträge); Alarm als rote Pille/Kachel. Hangar als 3er-Kachelraster mit Detail-Sheet je Fahrzeug. Hilfe-Knopf `HelpButton` in `LagerHelp.jsx`.
  - Flotte (0.9.136): Hauptansicht = Station-Zeile + 2er-Schiffskacheln (Badge, Balken) + Aktionskacheln. Details im selben Sheet mit „‹ Flotte“-Zurück: Schiff (Crew/Flotte/Typ & Wache), Station (Abwehr/Ausrichtung/Verlegen), Werft, Rivalen. `FleetTypes` hat `plain`-Variante.
  - Crew (0.9.136): Pillenzeile (Team, Synergien, Auto, ⋯-Sheet mit Aufträgen/Forschung/Hangar/Auto-Ziel), Segment ×1…Max, 4er-Raster, Team = goldener Rahmen. Guide-Ziele `daily-chip`/`hangar-chip` auf bedingten Pillen. Steckbrief mit Reitern, Markt als Kachelraster.
  - Optionen (0.9.136): 4 Listen (Konto als `CloudRow`, Einstellungen, Daten, Version); Auswahlen als Sheets. Testmodus (7× tippen) jetzt auf der OTA-Zeile im Versions-Sheet. Handy: Logo nur „◉“, Telemetrie-Hinweis einzeilig.
  - Kampf (0.9.137, `src/ui-kampf.css`): am Handy Haupt-Knopf volle Breite, Neben-Aktionen als Knopfzeile (`.action-chips`), Log nur letzte 3 Zeilen, ganzes Log im Sheet (📜). Am PC unverändert.
  - Crew-Gruppen (0.9.137): Segment Team/Reserve/Garnison/Alle ab 9 Figuren, gemerkt in localStorage `nova-vanguard-crew-filter`; der zuletzt Angeworbene ist immer sichtbar.
  - Messung 390 px (Spielstand 72 h): Karte 1,8→1,2, Kommando 2,9→1,1, Flotte 2,8→0,5, Hangar 5,1→0,8, Crew 2,8→1,8, Optionen 1,9→1,0 Bildschirme.

### 3.21 Raumkampf-Szene (0.9.167, Etappe 1, Owner-Entscheidung 2026-12-18)
- Schalter „Raumkampf (Test)“ in den Optionen (`src/pixel/space/spaceCombatSetting.js`, localStorage, Standard aus). `BattlePanel.jsx` zeigt dann `src/pixel/SpaceCombat.jsx` statt `PixelBattle`; Bodenkampf bleibt unverändert umschaltbar.
- Szene: Kreuzer + zwei kleinere, beschriftete Begleiter gegen Gegnerschiff (Schiffsbilder `public/art/h2/raumschiff-*.webp`). Gegner, Trefferpunkte, Boss kommen aus `game.battle`; Schiffe feuern rein optisch. Rumpf/Schild-Anzeige ist nur Optik.
- Owner-Vorgaben: Fokus Raumkampf, KEINE Charaktere/Porträts im Raumkampf (Klassen lösen unsichtbar Bordsysteme aus: `spaceCombatFx.js` STATIONS), Bodenkampf später gar nicht mehr zeigen, Bodeninvasionen über Landungsschiffe (Armeen unsichtbar, höchstens Fahrzeuge), nur bestimmte Kreuzertypen mit Enterschiffen/Planeteneinnahme. Konzept: Memory space-combat-concept.md.
- Testseite `raumkampf.html` (+ `src/raumkampf/main.jsx`, 0.9.168): SpaceCombat mit simuliertem Kampf ohne Spielstand; wird mit gebaut und als eigenes Artifact (Bilder als einzelne Dateien) zum Testen am Handy veröffentlicht.
- Kamera (0.9.169): Maßstab = min(Höhe/320, Breite/360), Kampfzone hochkant mittig; MIN_W 360 in `SpaceCombat.jsx` muss Kreuzer + Begleiter + Gegner fassen.
- Aufstellung (0.9.170): `src/pixel/space/spaceLayout.js` (getestet) – `SpaceCombat` nimmt `fleets` (1-3 Hauptschiffe, je mit zwei Begleitern, gestaffelt) und `short` (kurze Quest-Variante, nur Hauptschiff). Im Spiel noch fest 1 Verband; Anbindung an Flotten-/Angriffsdaten und Quests ist offen (Owner-Wunsch: mehrere Hauptschiffe bei Angriffen).
- Lehre (0.9.171): Die Zeichenfläche von `SpaceCombat` setzt ihre CSS-Größe selbst (inline 100 %). Ohne `ui-kampf.css` (Testseite) wurde sie mit Pixelgröße angezeigt und am Handy (dpr 2-3) stark gezoomt. Handy-Prüfung immer mit `deviceScaleFactor` 3 und `isMobile`.
- Kreuzertypen und Begleiter (0.9.172): 8 neue Schiffsbilder (`tools/imagegen/schiffe.mjs` + `schiffe_build.py` -> `public/art/h2/raumschiff-<kreuzer-typ|schiff-klasse>.webp`, `raumschiff.json`; ~0,35 $, Anker = Pilot-Kreuzer, Bug nach rechts). `spaceLayout.js`: `ESCORTS_BY_TYPE`, Verbände bis 6 (zwei Spalten ab 4), `fleetView.js` liest echte Kreuzer (`fleet.cruisers`, Typ + `escortsOf`). `SpaceCombat` (Prop `fleet`): Begleiter wechseln angedockt/Start/Einsatz/Rückkehr am Hauptschiff (Träger-Prinzip), Schilde nur an Hauptschiffen. Gegnerschiffe: seit 0.9.178 je Gebietsfamilie, siehe 3.27.
- Offen für Etappe 2+: Schiffe je Fraktion/Klasse (Jäger, Bomber, Zerstörer, Fregatte aus `shipData.js`), Kreuzertyp-Rollen (Entern, Planeten einnehmen), Landungsschiffe, Gegner/Bosse als Schiffe, Szene auch für Galaxiekrieg/Stationsangriffe.

### 3.22 Flottenkern: Outlander-Kreuzer statt Trupp (0.9.173, Etappe 1 Kern-Umbau, Owner-Entscheidung 2026-12-19)
- Owner: „Kern umbauen, neuer Spielstand“, Start klein im Orbit über Kepler-7, Gebiete mit 20 Zonen + Boss bleiben, Begleiter statt Fahrzeuge als Gebietsschlüssel, nach ganzem Planeten Kreuzer. Owner-Idee umgesetzt: Start als **Outlander**, schwer beschädigter Kreuzer, den man Stück für Stück instand setzt (statt kleinem Kanonenboot).
- Logik `src/game/flagship.js` (Test `flagship.test.js`): `state.flagship` mit Geschützen (Angriff) und Rumpf (HP), beide stufenweise ausbaubar (`levelMult` wie früher Figuren). Bordsysteme mit Stufen 1-3, Reparatur kostet Credits + Abschüsse und ist an eroberte Gebiete gebunden (`SYSTEMS[*].need`): Schilde = barrier, Panzerung = melee, Reparaturdrohnen = toxic + Heilung, Triebwerke = blast, Hangardeck = Begleiterplätze (1-3). Begleiter (Jäger interrupt, Fregatte intercept, Bomber pierce, Zerstörer Salve) mit eigenem Level und Umrüsten (30 %). Jede Mechanik hat einen eigenen Schlüssel.
- `engine.js`: `SAVE_VERSION = 6`. `teamStats()` rechnet im Flottenmodus über `fleetStats()` (Kreuzer + Begleiter). Mit `opts.ground` (Galaxiekrieg `war.js`/`warCombat.js`, Matchup-Scan) zählt weiterhin der Bodentrupp. `newGame()` legt den Outlander an, `newCrewGame()` startet im alten Trupp-Modus (für alte Tests/Bot-Archetypen). Migration v5 -> v6: neuer Spielstand, erhalten bleiben `MIGRATE_KEEP` (Konto, Kommando, Forschung, Relikte, Erfolge, Statistik, Tagesaufträge, Einführungen, Schalter).
- Gebietsschlüssel: `regionLock`/`nextRegionStep` verlangen ein Begleitschiff (Schritt `escort`), der Sprungantrieb (= bisheriges Raumschiff `fleet.buildShip`) öffnet nach dem ersten ganzen Planeten die Galaxie. Invasion (`season.js`): `purgeFlagship` deckelt Stufen, Systeme auf Stufe 1, ein Begleiter bleibt.
- UI: Tab „Kreuzer“ (`src/components/FlagshipPanel.jsx`, `src/ui-kreuzer.css`) statt Trupp-Tab, Bodentrupp/Aufträge/Forschung über „⋯“. Kampf zeigt im Flottenmodus immer die Raumkampf-Szene; `fleetView.js` stellt den Outlander mit echten Begleitern als ersten Verband vor die Kreuzer. Einführungen `outlander` und `escort` (`guide.js`), Hinweise `hints.js`, Boss-Konter-Texte `ATTACK_KINDS[*].fleetCounter`.
- Balancing (Bot `balance.js`, `fleetShop`): Kepler-7 Gebiete 20 min / 30 min / 1,2 h / 1,8 h / 7,2 h, gesamt ~11 h (Trupp vorher ~9-10 h). Bot-Playtest `--quick` alle Archetypen 0 Befunde, Hyperion erreicht.
- Noch Trupp-basiert (Etappen 2-8): Markt/Anwerbung, Lager, Missionen, Fahrzeuge, Galaxiekrieg-Landungen, Garnisonen. Offen: Gegnerschiffe je Fraktion, Soldaten/Klassen/Synergien entfernen.

### 3.26 Lager und Missionen auf Kompanien (0.9.177, Etappe 5 Kern-Umbau)
- Im Flottenmodus (`state.flagship`) sind die Einheiten der Basis die Kompanien (`base.js`, Abschnitt „Flottenmodus“). `freeCompanies` = fertig, nicht geladen (`loaded`), nicht auf Mission; sie stellen Wache (`guards` mit Kompanie-Ids, `toggleGuard`) und Verteidiger (`defenders`). Soldaten (`roster`) zählen in diesem Pfad nicht, der Trupp-Pfad bleibt für `newCrewGame`/alte Spielstände (Etappe 8 löscht ihn).
- Überfälle: `raidPower` = Kraft der stärksten Kompanien (`landing.rawPower`) x `RAID.fleetRelative` (1,0) x Stufenfaktor; `raidClash` = `war.winChance(Verteidiger x Anlauf (`RAID.approachBonus` 2 % je Sekunde) x Pioniere x Begleitschiff-Deckung, Angreifer)`. Volle Basis ca. 80 %, eine Kompanie weniger ca. 58 %. `vehicleDefense` im Flottenmodus = bestes freies Begleitschiff (6 % + 1,5 % je Stufe, max. 25 %). Szene: `sceneGuards` leer (Armeen unsichtbar), Bodenüberfall-Animation nur im Trupp-Modus, sonst Banner.
- Missionen `FLEET_MISSIONS`: Spähtrupp (zu Fuß, Credits), Nachschubflug (Fregatte, Credits), Vorstoß (Bomber, Bresche), Bergung (Jäger, neue Kompanie über `barracks.grantCompany`, braucht freien Kasernenplatz), Luftschlag (Zerstörer, 12 h Überfallschutz), Drill (zu Fuß, Kompanie +1 Stufe). Entfallen im Flottenmodus: Stellungsbau, Pionierkonvoi, Anwerbeflug, Kopfgeldjagd, Logistikflug, Feuerleitung (Markt/Fahrzeug-Bezug). Schiff wird mit `e.ship` belegt (`freeShip`, `shipsAway`), bleibt aber im Kampfverband; Schiffsstufe kürzt Dauer wie früher der Fahrzeug-Level. `expReward` im Flottenmodus: Kompanie-Stufe x 10 als Level. Kompanie auf Mission kann nicht geladen/stationiert werden (`barracks.onMission`).
- UI: `BasePanel.jsx` mit Kompanie-Kacheln (Bild `kompanie-<typ>.webp`), Missionsarten mit Schiff-Symbol; Lager-Kachel Hangar -> Kaserne (`CampPanel.jsx`); Garnison auf der Karte (`PlanetMap.jsx`, `WarPanel.jsx`) über `CompanyGarrison.jsx`; Bodentrupp-Zeile im Kreuzer-Menü nur noch bei mehr als einem Soldaten. Bot (`runExpeditions`) schickt Flotten-Missionen. Test `baseFleet.test.js`.
- Offen: Soldaten/Klassen/Markt endgültig entfernen (Etappe 8), Hangar-Szene im Lager zeigt noch Fahrzeug-Plätze (im Flottenmodus leer), Balance der Flotten-Missionen nur per Bot-Lauf geprüft.

### 3.28 Galaxiekrieg, Invasion und Kreuzer ohne Trupp (0.9.179, Etappe 6 Kern-Umbau)
- `war.fleetWar(state)` (= `state.flagship`) macht den Krieg im Flottenmodus soldatenfrei: `noGroundTeam` ist immer wahr (kein Bodenangriff des Trupps), `garrisonOf` ist leer und `setGarrison` wirkungslos (Garnisonen stellen Kompanien, `landing.js`), Operationen speichern `team: []`, `teamPower` = Kompanie-Bezug (`landing.referencePower`).
- Raumziele (Tore besetzen, Blockaden freikämpfen) kämpft die Flotte: `warCombat.fleetSide(state)` nimmt die Werte des Outlander mit Begleitern (`teamStats` ohne `ground`, Angriffsmuster `burst`), `war.fleetPowerOf` ist die Kampfkraft dafür. Kein Matchup-Vorteil. Das Trupp-Spiel (`newCrewGame`) behält den alten Pfad.
- Kreuzer: `fleet.cruiserManned(state, k)` ist im Flottenmodus immer wahr (Besatzung gehört zum Schiff), `siege.cruiserBlock`, `stationRaid` und `canCruiserAttack` fragen das ab. Nicht-Träger-Kreuzer greifen im Flottenmodus keine Planeten an (nur Landungsträger). Kreuzer-Menü: kein Crew-Reiter, keine Crew-Stärke (`FleetPanel.jsx`).
- Invasion (`season.js`): `unitsOf(state)` liefert im Flottenmodus die Kompanien (Kader sonst). `planPurge` rechnet damit (Kontingent, Bunker, Reihenfolge nach Einsatz und Stufe, kein Kommandant, `plan.company`), `toggleBunker`/`toggleBastion`/`bunkerPick`/`bastionPick` nehmen Kompanie-IDs, `purgeBarracks(state, plan)` behält die Überlebenden (Bunker und Schonfrist volle Stufe, sonst halbe). Der Rest der Soldaten (Startsoldat) fällt nach der alten Kader-Regel. Abwehrwellen: `fightWave` nutzt `fleetSide`, `waveStatus` braucht kein Einsatzteam. Rückblick und Vorschau (`SeasonChip.jsx`) sagen „Kompanien“.
- Schon vorher flottenbasiert und unverändert: PvP/Online-Schnappschüsse (`online.js`, Kraft = `fleetPower` der Verteidigungsflotte), Stationsangriffe und Belagerung (`stationRaid.js`, `siege.js`: Raumschlacht über `spaceBattle.js`).
- Bots (`tools/playtest/bots.js`): keine Bodenangriffe, keine Roster-Garnisonen und keine Kreuzer-Crew im Flottenmodus, Bunker/Bastion über `SE.unitsOf`. Tests `fleetWar.test.js`; ältere Tests, die Soldaten-Garnisonen/Crew prüfen, laufen mit `newCrewGame`.
- Playtest `--quick` alle Bots 0 Befunde in den Läufen (Saison-Bots durchlaufen die Invasion, Proben ohne harte Befunde; zwei weiche Proben-Befunde `autoupgrade-slow` und `raid-lost-more` gab es schon auf develop). Die volle Mehr-Saisons-Sim (`tools/playtest/world`) dauert über 10 Minuten je Saison und Spieler und ist für diese Etappe nicht gelaufen: im Hintergrund oder in Gruppen nachholen.
- Offen: Soldaten/Klassen/Ehrenmal der Gefallenen auf Kompanien übertragen (Etappe 8), Beschriftung „Trupp“ in alten Hilfetexten (`FleetPanel.jsx` Erklärliste), Verteidigung der Tore durch die Flotte (KI-Angriffe auf Tore laufen weiter über Garnison-Kraft), Mehr-Saisons-Sim im Flottenmodus.

### 3.27 Gegnerschiffe und Flottenlook (0.9.178, Etappe 7 Kern-Umbau)
- Gegner im Raumkampf sind Schiffe: 5 Familien nach Gebiet (Plünderer `rust`, Kristall `crystal`, Brut `brood`, Asche `ash`, Fabrik `factory`), je `small` (Abschnitt 1-2), `large` (3-4) und `boss` (Bossschiff). Zuordnung Gegner-Sprite -> Bild in `src/pixel/space/spaceLayout.js` (`foeImg`, `FOE_W`); unbekannte Gegner fliegen als Plünderer. Bilder `public/art/h2/raumschiff-gegner-<familie>-<größe>.webp` (Bug nach rechts, die Szene spiegelt), werden erst beim ersten Bedarf geladen. Boss wird am schmalen Handy verkleinert, damit er den Verband nicht überlappt.
- Erzeugung: `tools/imagegen/schiffe_fraktionen.mjs` (Referenz = Legion-Schiff gleicher Rolle + Fraktions-Stilblatt, 1K, ca. 0,04 $/Bild) und `schiffe_fraktionen_build.py` (freistellen, WebP, `raumschiff.json`). Rohbilder in `out/raw/schiffe2/` (nicht im Repo). `--group spieler|gegner`, `--only <id>`.
- Flottenlook (rein optisch, gratis): `state.flagship.look`, `flagshipLook`/`setFlagshipLook` in `flagship.js`, Bildschlüssel `<herkunft>-kreuzer…`/`<herkunft>-schiff-<klasse>` (`cruiserImg`/`escortImg` mit `look`), fehlende Bilder fallen auf Legion zurück (`terranImg`). `shipData.js`: `ALL_LOOKS` (6) und `FLEET_LOOKS` (nur Looks mit vollständigem Schiffssatz, dann zeigt Kreuzer-Tab, Weiteres einen Eintrag „Flottenlook“). Testseite `raumkampf.html`: Look- und Gegnerfamilien-Knöpfe.
- Offen: Fraktionssätze der eigenen Flotte (Androiden, Xeno, Piraten, Orden, Helix; je 10 Bilder) fertig erzeugen und in `FLEET_LOOKS` aufnehmen (Google-Ausgabenlimit hat zwischendurch geblockt), Gegnerschiffe für Raumschlachten (`spaceScene.js`, Galaxiekrieg) noch alt, Gegnerfamilie nach Fraktion statt Gebiet bei Orbitalwachen.

### 3.25 Landungsträger und Invasion (0.9.176, Etappe 4 Kern-Umbau)
- Neuer Kreuzertyp `lander` (`shipData.js`, nur Stationskreuzer, der Outlander kann ihn nicht werden: `flagship.typeBlock`). Nur er nimmt im Flottenmodus Planeten ein (`fleet.canCruiserAttack`: Lander braucht Kompanie an Bord, alte Kreuzer weiter Crew). Bodenangriff mit Trupp ist ohne Trupp gesperrt (`war.noGroundTeam`, Knopf ausgeblendet).
- Logik `src/game/landing.js` (Test `landing.test.js`). Plätze `capacity` = 2 + Kasernenstufe. Kompanien laden/ausladen (`load`/`unload`, über `barracks.loadCompany`), Garnison `state.barracks.companies[].loaded = 'g:<pid>'` (`garrisonCompany`, max. `WAR.garrisonSize` je Planet, auch Kepler-7/Hyperion; `releaseLost` löst Garnisonen verlorener Planeten auf).
- Stärke: `rawPower` = Kompanien x `LAND.power` (0,45 einer Tier-1-Garnison) x Stufe (+12 %) x Stütze (`support`: Geschütze/Rumpf des Outlander im Verhältnis zum Endboss von Kepler-7, Untergrenze 0,6). Dadurch wächst die Invasionskraft mit dem Flottenkern wie früher der Trupp mit den Stufen. Siegchance `landingChance` = `winChance(Kraft x Orbitvorteil, Abwehr)`.
- Effekte (je einer eigene Mechanik): Sturm = Kraft; Aufklärer = Kraft (erster Schlag) und genaue Anzeige (`previewChance`, sonst 10-%-Schritte mit ~); Panzer = Befestigung des Ziels ignoriert; Luftlande = Landung bis 50 % kürzer (`timeFactor`); Saboteure = mildern die Strafe eines verlorenen Orbits (`startCruiserOp`); Schild/Sanität = Verlustchance je Kompanie (`casualties`, Stufe -1, nie unter 1); Pioniere = Garnison stärker, wenn sie als Garnison stehen; Fraktions-Kompanie = Konterbonus gegen die unterlegene Fraktion.
- Ablauf: `startCruiserOp` setzt `op.landing` (Kompanie-Ids) und `op.carrier`; `war.resolvePlanetOp` löst über `landingChance` auf. Nach Sieg bleibt eine Kompanie als Garnison (`leaveGarrison`, Pioniere zuerst, wenn der Träger noch eine behält), Verluste werden über `post`-Funktionen in `advanceWar` auf den Spielstand gelegt.
- Verteidigung: `war.playerGarrisonPower`/`defendClash` zählen Kompanien-Garnison mit. `war.teamPower` ist im Flottenmodus ohne Trupp die Bodenkraft aller fertigen Kompanien (Bezug für KI-Stärke und Beute).
- UI: Kaserne-Sheet je Kompanie mit Chips (Träger laden, Garnison auf Planeten X, zurückholen), Träger-Pillen in der Kaserne; Kartenknopf 🛬 mit Siegchance (~ = grobe Schätzung). Typkachel Landungsträger in der Werft/Typwahl. Bild `public/art/h2/raumschiff-kreuzer-lander.webp` (Pipeline `tools/imagegen/schiffe.mjs`, ca. 0,05 $). Geleit in der Szene: Fregatte und Jäger.
- Bot: erster Stationskreuzer ist der Landungsträger (`landerStep`: laden, Ziel mit >= 60 % einnehmen).
- Offen: Gegnerschiffe je Fraktion, eigene Einmarsch-Animation (Landungsfähren), Landungskraft balancen (Bot-Läufe zeigen bisher 0 Befunde), Kompanien in Stationsbelagerungen, Flottenmodus: Bodenkraft für Missionen/Lager weiter über roster.

### 3.24 Kaserne und Kompanien (0.9.175, Etappe 3 Kern-Umbau, Owner-Entscheidung 2026-12-19)
- Owner: Armeen werden als Kompanien gezielt ausgebildet (statt Soldaten anzuwerben), später in Landungsträger geladen, jede mit eigenem Effekt, unsichtbar im Kampf. Bisherige Soldaten (`state.roster`) werden NICHT umgewandelt.
- Logik `src/game/barracks.js` (Test `barracks.test.js`), Zustand `state.barracks = { level 0-3, companies: [{ id, type, origin|null, level, readyAt, loaded }] }` (ohne neue Save-Version, `getBarracks` füllt Standard). Kaserne bauen nach dem ersten eroberten Gebiet, Stufe 2 bei 3, Stufe 3 bei 5 Gebieten (`regionsCleared`). Stufen geben Plätze 3/5/8 und 1/2/3 gleichzeitige Ausbildungen. Ausbildung 10 min (Fraktion 20 min), läuft über `readyAt` gegen `lastTick`, also auch offline; „Sofort fertig“ kostet Credits je Restminute. Preis wächst mit der Zahl der Kompanien (`TRAIN.growth`).
- 8 Kompanien, je eigener Effektschlüssel (`COMPANIES[*].key`): Sturm `assault` (Angriffskraft), Schild `cover` (weniger Verluste), Sanität `recover` (Gefallene kehren zurück), Panzer `breach` (ignoriert Befestigung), Aufklärer `recon` (Garnison sichtbar + erster Schlag), Pioniere `garrison` (Garnison stärker), Saboteure `sabotage` (Orbitalwachen/Stationsschilde schwächer), Luftlande `airdrop` (Landung schneller). Freischaltung: Sturm/Schild/Sanität Kaserne 1, Panzer/Aufklärer/Pioniere 2, Saboteure/Luftlande 3. Kompanie-Stufen 1-10 (+12 % der Grundwirkung je Stufe).
- Fraktions-Kompanien (ab Kaserne 2, `FACTION`): zusätzlich Konterbonus gegen die im Ring (`matchup.js ORIGIN_RING`) unterlegene Fraktion, 1,6-facher Preis. `landingEffects(state, list)` summiert Effekte der übergebenen fertigen Kompanien (Träger-Einbindung folgt).
- Träger-Anbindung (Etappe 4): `loadCompany/unloadCompany/loadedIn(carrier)` mit Kapazitätsprüfung (`loadLock`); Effekte wirken noch nirgends im Kampf (erst mit Landungsträger und Landungsablauf). Invasion: `purgeBarracks` (Kaserne max. Stufe 1, Kompanien halbe Stufe, ausgeladen).
- UI: Pille „Kaserne“ im Kreuzer-Tab (`FlagshipPanel.jsx`) öffnet Sheet `KasernePanel.jsx` (`ui-kaserne.css`): Kacheln je Kompanie, „Ausbilden“-Kachel, Fraktionswahl als Chips, Details-Sheet (Stufe, Sofort fertig, Entlassen). Bilder: `public/art/h2/kompanie-<typ>.webp`, handgezeichnet, Pipeline `tools/imagegen/kompanien.mjs` + `kompanien_build.py` (Rohbilder `out/`, ca. 0,29 $).
- Bot (`tools/playtest/bots.js` `barracksStep`) baut/bildet aus, wenn es höchstens ein Zehntel der Credits kostet.

### 3.23 Werft statt Markt (0.9.174, Etappe 2 Kern-Umbau)
- Im Flottenmodus heißt der Markt-Tab **Werft** (`src/components/WerftPanel.jsx`, Trupp-Spielstände behalten den Markt). Alles wird gezielt gekauft, keine Lootboxen, keine Rotation. Drei Kacheln mit Sheets: Outlander umbauen, Begleitschiffe kaufen, Stationskreuzer bauen (Typwahl mit `TypeTiles`).
- `flagship.js`: `flagship.type` (Standard `line`, Typen aus `shipData.js` `CRUISER_TYPES`). `typeMods` wirkt auf Geschütze und Rumpf des Outlander (nicht auf Begleiter), `escortSlots` = Hangardeck + `slots` des Typs (Träger +2, Schlachtkreuzer −1, mindestens 1 sobald Hangardeck repariert). `MAX_ESCORTS` 5. Umbau `retypeFlagship` (Preis `typeCost`, braucht 2 eroberte Gebiete, blockiert bei zu vielen Begleitern). Aktion `retypeFlagship` in `App.jsx`, Tests in `flagship.test.js`.
- Stationskreuzer: Kauf mit Typ über `fleet.buildCruiser(type)` (Station nötig), Umrüsten/Einsatz weiter in der Flottenansicht der Karte. Szene (`fleetView.js`) zeigt den Typ des Outlander. Bot (`balance.js` `fleetShop`) baut den Outlander zum Träger um, sobald das Hangardeck voll ist.
- Offen: Kreuzertypen mit eigenen Bildern je Fraktion, Landungsträger als Kompanien-Transport (Kaserne-Thread), Bezeichnung „Team“ im Kampf-HUD.

## 4. Wichtige Dateien

- `src/version.js`: Version und Changelog. Bei jeder Änderung hochzählen.
- `src/game/engine.js`: Kampf, Anwerben, Upgrades, Offline-Fortschritt, Ticks.
- `src/game/data.js`: Klassen, Fraktionen, Eigenschaften, Synergien, Fahrzeuge, Angriffe, Gebiete.
- `src/game/save.js`: Spielstand (localStorage). `SAVE_VERSION = 6` (seit 0.9.173 Flottenkern, v5 -> v6 = neuer Spielstand mit `MIGRATE_KEEP`) steht in `src/game/engine.js`; Zusatzfelder wie `season`, `account`, `war`, `fleet`, `base` werden ohne neue Save-Version ergänzt.
- `src/game/war.js`, `warData.js`, `warCombat.js`: Galaxiekrieg.
- `src/game/season.js`, `purgeKinds.js`, `story.js`, `chronicleData.js`: Saisons und Story.
- `src/game/barracks.js`: Kaserne und Kompanien. `src/game/base.js`, `camp.js`, `fleet.js`, `flotilla.js`, `siege.js`, `spaceBattle.js`, `stationRaid.js`, `shipData.js`: Basis, Raumfahrt, Belagerung, Raumschlachten.
- `src/game/online.js`, `src/online/*`: Online.
- `src/App.jsx`: Hauptschleife, Tabs, Aktionen (`act(fn, sound)`).
- `src/components/primaryAction.js`, `nextRegionAction.js`: Haupt-Knopf am Handy.
- `src/pixel/`: Grafik (Szenen, Baukasten, Fahrzeuge, Schiffe, Planeten).
- `tools/imagegen/`: Bild-Pipeline für KI-Grafik (Nano Banana), Konzept `docs/bildgenerierung.md`. Grafik-Pilot: `pilot.mjs` (Bilder), `pilot_build.py` (Teile/Frames), Vergleichsseite `pilot.html` + `src/pilot/` (Rig, Ablauf, Effekte), Bilder `public/pilot/art/` (nicht im OTA-Paket). Spielgrafik Etappe 1: `spielgrafik.mjs`, `spiel_build.py`, `rig_fit.py` → `public/art/h2/`, Code in `src/pixel/hd/`.
- `firestore.rules`, `firebase.json`, `api/push.js`, `scripts/`, `tools/`: Backend-Regeln, Push, Skripte, Playtest, Lesbarkeitstest.
- Ältere Konzeptnotizen liegen im Projektordner des Owners (Konzepte, Playtest-Berichte Runde 1–6, Saison-Simulation).

---

## 5. Arbeitsweise (Kurzfassung)

- Branch pro Thema, PR gegen `develop`. `main` wird gebündelt übernommen, wenn getestet (Vercel-Limit: 100 Deploys am Tag, nur `main` wird gebaut).
- Vor dem Merge: `npm test` grün, Playtest lokal, wenn Spiellogik betroffen ist. Danach selbst mergen (Owner-Vorgabe).
- Version und Changelog in `src/version.js` hochzählen. Bei parallelen Threads kollidieren diese Stellen oft: vor dem Merge `develop` einmischen und die nächste freie Nummer nehmen.
- Diese Datei (`docs/STAND.md`) im selben PR fortschreiben.
- Sprache für Spieltexte und Antworten an den Owner: Deutsch.

---

## 6. Offen (Stand 0.9.114)

### 6.1 Rückmeldungen aus der Testversion 0.9.105 (Owner, 2026-12-16)

Der Owner hat nach dem Test der Version 0.9.105 folgende Punkte gemeldet. Stand 0.9.115: Die meisten sind in eigenen Threads bereits umgesetzt (PR 146, 147, 148, 150, 152, 153 und die Grafik-PRs). Verbleibende Punkte stehen unten.

Erledigt (in develop):
- Kriegsschmiede-Boss wird angezeigt, eigene Figuren verschwinden nicht mehr (PR 153, 0.9.115).
- Auto-Upgrade-Freischaltung nur noch wie vorgesehen; frühe Freischaltungen repariert (PR 148).
- Auto-Angriff springt nicht mehr ungefragt auf einen nächsten Planeten (Planetensprung behoben).
- Gebiet wird nicht mehr in einem Angriff ohne Zonen eingenommen (Gebietseroberung behoben).
- Flotten und Angriffe auf der Karte sichtbar (PR 152, Laufstreifen in 0.9.114).
- Globus lässt sich ohne Bewegen der Browser-Seite drehen (PR 153).
- „Invasion“ aus den Spielertexten entfernt (PR 153).
- Planetenoberflächen typgerecht, Station mit sichtbarer Flotte, Galaxiekarte und Basis-Fahrzeuge überarbeitet (PR 146, 147, 150).

Noch offen:
1. Schild-Bonus „Schildkuppen“ wirkt nicht erkennbar; Bonus „Bollwerk“ soll mit zwei Schilden zusammenspielen, damit es Sinn ergibt.
2. Mit Heiler und Bollwerk im Team spürt man den Schaden nicht. Dazu: Siege beim ersten Versuch (Schwierigkeit fühlt sich zu leicht an).
3. (v0.9.118 erledigt) Basis-Bedienung: Lager-Kacheln, Hilfetexte, Guide `camp`.
4. (v0.9.118 erledigt) Tagesaufträge: Chip „Aufträge“, Kachel mit Zahl, Guide `daily`.
5. (v0.9.120 weitgehend erledigt) Tutorial „Erste Schritte“, Buff-Chips mit Herkunft. Restlich: Tutorial nach den ersten 10 Min. beobachten.
6. (v0.9.118 erledigt) Fahrzeuge: Chip „Fahrzeuge“, Guide `garage`, Hilfetext im Hangar.
7. (v0.9.118 erledigt) Lager-Kacheln unter der Szene.
8. (v0.9.118 erledigt) Guide `auto`, Chip mit Name.
9. (v0.9.120 teilweise) Tippen auf Boni/Eigenschaften erklärt Wirkung und Herkunft; Sterne (⭐ im Team) in Legende. Karte/Krieg: Legende per ?-Knopf (v0.9.121).
10. (v0.9.122 weitgehend erledigt) Schrift größer, Karte/Krieg mit Tipp-Chips und Legende; Restpolitur nach Owner-Test.
11. ~~Fahrzeuge verteidigen die Basis mit~~ erledigt (v0.9.116, `vehicleDefense` in `base.js`, max +25 %).
12. Mehrere gleiche Fahrzeuge erledigt (v0.9.116, mit Kreuzern, max 4). Echte Armeen erledigt (v0.9.132, siehe Abschnitt Fahrzeuge).
13. ~~Auto-Upgrade für Fahrzeuge, wählbar~~ erledigt (v0.9.116 Ziel Crew/Fahrzeuge/beides, v0.9.121 einzelne Figuren/Fahrzeuge abwählbar: `autoUpgradeSkip`).
14. Begleitschiffe im Lager und beim Angriff kaum sichtbar. (v0.9.125: Szenen-Look vereinheitlicht und Zeichenschleife abgesichert, siehe 7.) Offen: weitere Cutscenes je Ereignis.
15. Doku: Alles Abgeschlossene in dieser Datei und in `CLAUDE.md` pflegen (Regel gilt, siehe `CLAUDE.md`).

### 6.2 Vorhandene Offen-Punkte aus den Projektnotizen
- Owner 2026-12-18 (für später): je Fraktion eigene Variante jedes Fahrzeugtyps; je Fraktion 1-2 exklusive Einheiten und 1 exklusives Fahrzeug (Spieldesign vorher mit dem Owner abstimmen).
- Owner-Schritte Firebase: autorisierte Domain `nova-vanguard.vercel.app` eintragen, Google und Anonym aktivieren, neue `firestore.rules` veröffentlichen (Datei `firestore-regeln-0.9.113.rules` im Projektordner).
- Owner-Schritte Push/APK: SHA-1, `google-services.json`, Dienstkonto für `api/push.js`, APK lokal bauen (`docs/push-und-apk-anmeldung.md`).
- ~~Signierte Release-APK~~ (v0.9.159: `build-android-apk.yml` + `android-latest` + App-Hub-Anbindung); offen: Widget- und Update-Screen-Test auf echtem Gerät.
- Fremde Planetenbesitze auf der Karte noch nicht sichtbar.
- Späteinsteiger-Fairness: Zeitdehnung als Hebel für den Neustart nach Invasion offen (Level-Deckel 15/50 vorhanden).
- Telemetrie-Entscheidung: Owner hat auf Opt-out umgestellt (standardmäßig an, Hinweis einmal, Abschalten in den Optionen). Offen ist nur, ob Zähler ganz ohne Schalter laufen sollen.
- Ideen aus dem Backlog: Statistik-Seite, Offline-Benachrichtigungen, Expeditionen-Reste, Bank-Kader auf Missionen.
- Saisonlänge, Heimatplanet-Schutz (vorgeschlagen: verschont), Kommandopunkte gedeckelt (offen, aber teils umgesetzt).
- KI-Grafik (Nano Banana, `docs/bildgenerierung.md`): Fraktions-Stilblätter erzeugen (`tools/imagegen/factions/`, alle 9 Fraktionen; Gilde, Miliz, Syndikat seit 0.9.152 noch ohne Bild), Owner wählt Stil (3 Proben), prüft ob das Guthaben für die Gemini API gilt, Modell-ID, Budget-Alarm; Entscheidung zur eigenen Mechanik des Frontkämpfers; Pilot Rostwüste steht als Vergleichsseite (0.9.153, alt / A KI-Teile / B KI-Frames), Owner bevorzugt A (Teile), Stil offen: KI-Look, handgezeichnet oder Pixel-Art (0.9.154), neu gezeichnete Sets h2/p2 und Raumschiff-Ansicht (0.9.155); dann Überarbeitung aller Ebenen (Vollbild-Karte, Gebietsszenen, Kampf-Gegenüberstellung, Klasseneffekte aller Unterklassen).
- Invasions-Teile offen: Nachfolger-Anwerbung, Kosmetik vererben, Ortskenntnis, Seitwärts-Upgrades, Story-Texte je Saison.
- Netzwerk-Spiel: serverseitige Kämpfe nicht geplant, PvP-Ergebnisse bleiben clientseitig mit Gegenprüfung.

---

## 7. Änderungsverlauf dieser Datei
- 2026-12-16 (0.9.131): Story/Szenen an Systeme angepasst, Szenen zeigen den Ort, Galaxie-Meldungen über Firestore (siehe 3.13a).
- 2026-12-16 (0.9.114): erstmals angelegt, aus Projektgedächtnis, Changelog und Repo-Dokumenten zusammengeführt. Rückmeldungen des Owners zu 0.9.105 aufgenommen.
- 2026-12-16 (0.9.115): Offen-Liste mit bereits umgesetzten Punkten aus PR 146–153 abgeglichen.
- 2026-12-16 (0.9.120): Verständlichkeits-Arbeit (Guides, Lager-Kacheln, Bonus-Chips) eingetragen, Offen-Punkte 3–10 aktualisiert.
- 2026-12-16 (0.9.121): Auto-Upgrade für Fahrzeuge, Basisverteidigung durch Fahrzeuge, Mehrfach-Fahrzeuge, Ausnahmen eingetragen.
- 2026-12-16 (0.9.122): Karte/Krieg-Erklärungen (Tips.jsx) eingetragen.
- 2026-12-16 (0.9.117): Telemetrie auf Opt-out umgestellt (`initTelemetryMeta`, `noticeSeen`, Hinweis statt Ja/Nein-Abfrage), PR 157.
- 2026-12-16 (0.9.125): Szenen-Vereinheitlichung. Gemeinsame abgesicherte Zeichenschleife `src/pixel/sceneLoop.js` (`startLoop`, try/catch je Bild, immer nächstes Bild geplant) in Kampf, Lager, Raumschlacht und Cutscene. `cutsceneArt.finish()` gibt allen 40 Cutscene-Themen denselben Abschluss (Verlauf-Himmel, Horizontdunst, Korn, Raster, Vignette, Balken oben und unten). Cutscene blendet zwischen Bildern über, Fortschrittspunkte. CSS am Ende von `styles.css`: gleiche Vignette/Innenkante für `.arena`, `.camp-view`, `.space-canvas-wrap`. Neue Szenen: nur Thema in `cutsceneArt.js` ergänzen, der Look kommt automatisch.
- 2026-12-16 (0.9.126): Karten aufgeräumt (Galaxie entrümpelt, Gebietskarte angeglichen).
- 2026-12-16 (0.9.129): System- und Planetenkarte beruhigt.
- 2026-12-16 (0.9.130): Besatzung der Kampagnenplaneten, Opfern von Hyperion.
- 2026-12-16 (0.9.132): Fahrzeug-Armeen (Begleitfahrzeuge über Kreuzer-Plätze, 50 % Bonus), siehe Fahrzeuge.
- 2026-12-16 (0.9.133): Begleiter der Fahrzeug-Armee als Sprites in der Kampfszene.

### Testlink (Claude-Artifact) aktualisieren
1. Auf `develop`: `npx vite build`.
2. `dist/index.html` mit Python so umbauen, dass alle CSS- und JS-Dateien eingebettet sind (Firebase-Chunks sind lazy und laufen im Artifact nicht).
3. Ergebnis nach `/home/claude` kopieren und mit `publish_files` auf den Artifact-Slug `fd0008f7-b20c-45ce-ba65-7e4768eae238` veröffentlichen (`base_version` aus `get_artifact`).
- 2026-12-16 (0.9.134): Armee-Begleiter im Bodenlager in eigener Reihe vorn (`campScene.js` view.army, `CampPanel.jsx`).
- 2026-12-16 (0.9.140): Live-Listener für Angriffe und Urteile, Replay springt sofort auf, siehe 3.11.
- 2026-12-16 (0.9.139): PvP-Synchronität (Fingerabdruck, Urteil des Verteidigers, 30-s-Abgleich, detPow), siehe 3.11.
- 2026-12-16 (0.9.138): Absturzschutz (SafeBoundary), Rendertest und Browser-Rauchtest eingetragen (3.15).
- 2026-12-16 (0.9.141): Ereignisse greifen unbesetzte und schwach besetzte Kampagnenplaneten an (3.x Besatzung, `occupationRaid.js`).
- 2026-12-16 (0.9.142): Pixel-Schrift statt Emojis, Missionsauswahl mit Porträts/Klasse, keine schwebenden Figuren im Schiff/Station, Begleitflotte im Hintergrund, Orbit-Markierungen auf der Karte (3.16).
- 2026-12-16 (0.9.143): Chronik-Einträge für Angriffe auf eroberte Planeten, Push-Kanal `default` in der APK, APK-Prüfung (Stand siehe `docs/push-und-apk-anmeldung.md`).
- 2026-12-16 (0.9.144): Karte zeigt eigene Flotten im Anflug (`flotilla.mapFleets`: `flying`, `eta`; 🚀-Marker in `SystemMap.jsx`), Orbit-Ring unverändert; großer Bot-Lauf mit Flotten ohne Abstürze (Bericht `playtest/flotten-lauf-0.9.143.md`), Playtest-Test-Timeout 60 s, Fahrzeug-Probe ohne Schein-Ausreißer.
- 2026-12-16 (0.9.145): Karten-SVG-Text (`map.css`, `.rm-svg/.pm-svg/.sm-svg text`) nutzt `NovaIcons` vor Monospace, damit Emojis (🚀 Anflug usw.) als Pixel-Glyphen erscheinen. Balancing-Beobachtungen aus dem Flotten-Lauf (Bossmauer Z19, Überfälle, Einzeltypen +3-8 %) bewusst unverändert, siehe `playtest/flotten-lauf-0.9.143.md`.
- 2026-12-16 (0.9.146): Balancing-Nachjustierung aus dem Flotten-Lauf: `BOSS_WEAR` step 0,07/max 0,8 (casualAuto Fabrikruinen 27,0 h -> 21,5 h, Optimierer unverändert), `RAID.steal` 0,04, `MIX_BONUS` 0,09 in `matchup.js` (Monokultur-Befund weg). Neue Datei `docs/balancing.md`.
- 2026-12-16 (0.9.147): Mehr-Saisons-Simulation Lauf 2 ausgewertet, Resume-Fix im Tool, Spielleiter-Chronik bei Wellenlimit.
- 2026-12-16 (0.9.148): Bildgenerierung vorbereitet (`tools/imagegen/`: `plan.mjs` zählt 342 Bilder/~1280 Teile aus den Spieldaten, ~29,50 $ mit Nachbessern; `generate.mjs` nur mit `--live`, Schlüssel nur aus `GEMINI_API_KEY`, Bremse 3 $/Lauf und 35 $ gesamt; `slice.py` Magenta-Freisteller → WebP; `approve.mjs` → `public/art/`). Konzept `docs/bildgenerierung.md`: Animation (Teile-Rig + Code-Effekte), konsistente Szenen (Figuren-Bibel, Ebenen), Planeten-Vorrat für wachsende Galaxie, sichtbare Klasseneffekte aller 12 Unterklassen, Überarbeitung aller Ebenen, Pilot Rostwüste. Offen beim Owner: Stilwahl, Abrechnung/Modell-ID prüfen, Frontkämpfer-Mechanik.
- 2026-12-16 (0.9.149): Fraktions-Stilblätter (`tools/imagegen/factions/*.json`, `stilblatt.mjs`, Gruppe `stilblatt` in `plan-lib.mjs`): alle 6 Fraktionen nach Owner-Archetypen (Legion = Diktatur schwarz/rot, Androiden = gefährliche Maschinen, Helix = Kopfgeldjäger, Piraten = Scavenger, Orden = spirituell, Xeno = kristallines Alien), Abgrenzung zu Invasionen in `docs/bildgenerierung.md`, Formensprache, Material, Palette, Erkennungsmerkmal und Motiven Einheit/Fahrzeug/Raumschiff/Station; Sci-Fi statt Realwelt-Vorbilder. Noch nichts erzeugt.
- 2026-12-16 (0.9.150): Bild-Pipeline `--proxy-key` (Zugang in der Claude-Umgebung ohne Variable), Zugang geprüft: Modelle erreichbar, Erzeugung scheitert an der AI-Studio-Ausgabenobergrenze (429), Owner muss sie unter aistudio.google.com/spend setzen.
- 2026-12-16 (0.9.151): Erste KI-Bilder: 6 Fraktions-Stilblätter (`--style konzept`, `tools/imagegen/styles/konzept/`), Projektordner `nova-vanguard/stilblaetter/`, ca. 0,34 $ plus Denk-Tokens. Node-Aufruf in der Claude-Umgebung mit `NODE_USE_ENV_PROXY=1`. Noch nichts im Spiel; Owner prüft die Blätter.
- 2026-12-16 (0.9.152): Drei neue Fraktionen Freihändler-Gilde, Grenzsiedler-Miliz, Schattensyndikat (Abschnitt 3.7: Mechaniken Dividende/Eingraben/Nervengift, Ring mit 9, Doktrin neu abgeglichen, Looks, Lore, Stilblätter, Scan-Test). Invasionsgegner „Aschenbrut“ heißt jetzt „Glutbrut“. Kurzer Playtest (optimizer, chaos, casual, brute) ohne neue Befunde; der Befund „Volle Wache verliert mehr Überfälle“ besteht auch auf develop (18:24) und ist kein Effekt dieses PRs.
- 2026-12-16 (0.9.153): Grafik-Pilot als Vergleichsseite `pilot.html` (nicht im Spiel): Rostwüste/Absturzstelle, Bollwerk + Koloss (Schildwall), Fallensteller (Falle), Kriegsherr Varok, Landungsschiff. Drei Ansichten: alt (Pixel-Rig), A (KI-Teile am Rig in `src/pilot/rigs.js`), B (KI-Sprite-Frames). Effekte und Wucht (Kuppel, Energiebögen, Salven, Hit-Stop, Wackeln, Schadenszahlen, Ladebalken bricht) als Code. 16 KI-Bilder, ca. 1 $. Videos im Projektordner `nova-vanguard/grafik-pilot/`. Bilder unter `public/pilot/art/`, vom OTA-Paket ausgenommen.
- 2026-12-16 (0.9.154): Grafik-Pilot um zwei Stile erweitert (Owner: A gefällt, aber zu KI-artig): handgezeichnet und hochwertige Pixel-Art, per Bild-zu-Bild aus denselben Teile-Bögen (Stufe 3 in `pilot.mjs`), Teile-Zuordnung über die Lage, Pixel-Art mit fester Palette und Szene auf dem Pixelraster. 12 Bilder, ca. 0,65 $. Video `nova-vanguard/grafik-pilot/vergleich-stile.mp4`.
- 2026-12-16 (0.9.155): Grafik-Pilot: komplett neu gezeichnete Sets ohne Vorlage (handgezeichnet `h2`, echte Pixel-Art `p2` mit Rastererkennung), automatische Gelenke (`buildFreshRig`), Raumschiff-Ansicht (`?scene=raum`). 22 Bilder, ca. 1,15 $. Videos `nova-vanguard/grafik-pilot/neu-*.mp4`.
- 2026-12-16 (0.9.156): Neue Grafik Etappe 1 im Spiel: handgezeichnete Teile-Figuren (12 Unterklassen, Rostwüsten-Gegner, Varok) und Hintergrund für Kepler-7 · Rostwüste, Gelenke automatisch aus dem ganzen Bild (`rig_fit.py`), geworfene Falle, Schalter in den Optionen. 33 Bilder, ca. 1,75 $. Offen: Basis-Gebäude im Kampf noch Pixelgrafik, weitere Gebiete, Schiffe, Karten, Zwischensequenzen.
- 2026-12-17 (0.9.157): Neue Grafik auf Ganzfiguren umgestellt (Owner: Kopf schwebt, Arm hinter Körper). Figuren aus dem ganzen Bild, nur Beine bewegen sich; `figur_build.py`, `figur.js`; `rig.js` entfernt. Zeilenraster und Pixel-Basis in der Rostwüste aus.
- 2026-12-17 (0.9.158): Neue Grafik Etappe 2: 96 Fraktions-Figuren (9 Fraktionen x 12 Klassen, Ganzfiguren, Laden bei Bedarf), Klasseneffekte aller 12 Unterklassen und Schildwall-Bögen (`classFx.js`), Hit-Stop und Wackeln. Stand: siehe 3.18.
- 2026-12-17 (0.9.159): Android-APK-Build & App-Hub-Anbindung (wie AniTracker/Aufgabenliste): `.github/workflows/build-android-apk.yml` veröffentlicht signierte `NovaVanguard.apk` unter `android-latest`, `@capacitor/app` + `openExternalUrl` in `NovaWidgetPlugin.java`, `src/native/apkUpdate.js`, `kill`-Delay + Resume/Online-Checks in `src/native/ota.js`, einheitlicher zentrierter Update-Screen (`src/components/OtaUpdate.jsx`, Top-Layer-`<dialog>`) und APK-Check im Versions-Sheet (`SettingsPanel.jsx`).
- 2026-12-17 (0.9.160): Etappe 2 Nachbesserung: Bodenschatten, handgezeichnete Fahrzeuge, Schwarzblende statt Laufen, Schildwall mit Tiefe. Siehe 3.18b.
- 2026-12-17 (0.9.161): Schaukasten (galerie.html), Fraktionsfarben für Schilde/Barrieren, Fahrzeuge sichtbar im Hintergrund, nur Jetpack schwebt. Siehe 3.18c.
- 2026-12-18 (0.9.162): Kampf lebendiger: Waffe anlegen beim Schuss (`poseFig` aim/ready in `figur.js`, `hdPoint` mit Zustand), Kampfhaltung/Rückstoß, einheitliche Schildkuppel mit Aufbau (`src/pixel/hd/shieldFx.js`, Aufruf aus `cfxAmbient`), Barriere-Blasen/Drohnenwand im selben Look (`bonusScene.js`), Jetpack-Raketen und Fraktions-Effekte (`EXCLUSIVE` in `classFx.js`), weiche Geschosse in der neuen Grafik, Effekt-Galerie `tools/hd/fx-gallery.*`.
- 2026-12-18 (0.9.163): Schaukasten-Reiter „Mit Truppe“ (Fahrzeug hinter dem Trupp, `src/galerie/main.js`).
- 2026-12-18 (0.9.165): Kampfszene nach Regelwerk `docs/kampfszene.md` neu aufgebaut: Formation nach Unterklasse (`src/pixel/formation.js`, Schild vorne, Scharfschützen hinten, Jetpack in der Luft), Fahrzeuge in Figurenhöhen skaliert (immer größer als Soldaten, Boden hinten links, Flieger oben), alle Effekte aus Mündung/Geschütz/Drohne (`anker_extra.py` schreibt `gun`/`drone` in `figuren.json`), Schüsse hinterer Reihen hinter den Figuren (`cfxDraw` Ebene `back`), große Viertelkreis-Kuppel für Schildwall und Barriere (`cfxBarrier`), getragenes Schild als Platte vor dem Körper, Schaukasten mit derselben Aufstellung. Werkzeuge `tools/hd/anker.*`, `tools/hd/galerie-probe.mjs`.
- 2026-12-18 (0.9.164): Effekte in alter UND neuer Grafik einheitlich: `PixelBattle.jsx` `fxInfo`/`crewFx` (hdScene.js) speisen cfxFire/cfxBack/cfxAmbient/cfxDraw in beiden Szenen; alte Viertelkreis-Kuppel (`drawShield`) und Schild-Flackern entfernt; getragenes Schild `heldShield` + `cfxBlock` in `classFx.js`; `shieldFx.js` nutzt `T()` (Fraktionsfarbe); Fahrzeug-Angriffe `cfxVehicle`, Fahrzeuge niedriger (`HD_LANE_VEH`). Schaukasten: Fahrzeugschuss im Reiter „Mit Truppe“.
- 2026-12-18 (0.9.166): Figuren neu mit waagerechter Waffe (keine Zieldrehung mehr), Schildwand am Generator (`shield` in `figuren.json`), alle Fahrzeuge und Begleiter greifen an, Bike ohne Fahrer, saubere Granaten/Raketen/Partikel. Siehe 3.20.
- 2026-12-18 (0.9.167): Raumkampf-Szene hinter Options-Schalter (Etappe 1), siehe 3.21.
- 2026-12-18 (0.9.168): Raumkampf-Testseite `raumkampf.html`, siehe 3.21.
- 2026-12-19 (0.9.169): Raumkampf-Kamera passt am Handy auf die ganze Szene, siehe 3.21.
- 2026-12-19 (0.9.170): Raumkampf-Aufstellung (mehrere Verbände, kurze Variante), siehe 3.21.
- 2026-12-19 (0.9.171): Raumkampf-Testseite Zoom-Fehler am Handy behoben, siehe 3.21.
- 2026-12-19 (0.9.172): Raumkampf mit Kreuzertypen, passenden Begleitern (Start/Rückkehr), bis 6 Kreuzer, siehe 3.21.
- 2026-12-19 (0.9.173): Flottenkern: Start als Outlander-Kreuzer, Bordsysteme, Begleiter als Gebietsschlüssel, Spielstand v6, siehe 3.22.
- 2026-12-19 (0.9.174): Werft statt Markt (Outlander-Typ, Begleiter bis 5, Stationskreuzer mit Typwahl), siehe 3.23.
- 2026-12-19 (0.9.175): Kaserne mit 8 Kompanien (eigene Effekte, Fraktions-Kompanien, Laden in Träger vorbereitet), siehe 3.24.
- 2026-12-19 (0.9.176): Landungsträger, Invasion aus Kompanien, Garnisonen und Kompanie-Effekte in Landung/Verteidigung, siehe 3.25.
- 2026-12-19 (0.9.177): Lager, Wache, Überfälle, Missionen und Garnison auf Kompanien/Begleitschiffe umgestellt, siehe 3.26.
- 2026-12-19 (0.9.178): Gegnerschiffe je Gebietsfamilie im Raumkampf, Flottenlook vorbereitet, siehe 3.27.
- 2026-12-20 (0.9.179): Galaxiekrieg, Invasion, Kreuzerbesatzung und Bots im Flottenmodus ohne Trupp, siehe 3.28.
