export const APP_VERSION = '0.9.180';

export const CHANGELOG = [
  {
    version: '0.9.180',
    date: '2026-12-20',
    changes: [
      'Aufräumen nach dem Umbau: Soldaten, Klassen, Synergien, Markt, Fahrzeuge, Hangar und Ehrenmal sind aus dem Spiel entfernt. Gespielt wird mit dem Outlander-Kreuzer, Begleitschiffen und Kompanien. Alte Spielstände werden übernommen (Kommando, Erfolge, Statistik bleiben), Soldaten, Markt und Fahrzeuge fallen weg.',
      'Der Raumkampf ist jetzt immer an, den Testschalter in den Optionen gibt es nicht mehr. Die Bodenszene ist gelöscht. Die Galaxiekarte, Schiffsbänder und Kreuzertypen zeigen die neuen Schiffsbilder.',
      'Angriffe der KI auf deine Tore trifft jetzt deine Flotte als Verteidiger, nicht mehr die Garnison.',
      'Das Leihausbilder-Konzept (Ausbilder aus gefallenen Soldaten) entfällt, die Späteinsteiger-Hilfen Kriegsarchiv, Frontzulage und Schonfrist bleiben. Die Kommando-Fähigkeit Anwerben senkt jetzt die Ausbildungskosten der Kompanien.',
    ],
  },
  {
    version: '0.9.179',
    date: '2026-12-20',
    changes: [
      'Galaxiekrieg ohne Trupp: Tore und Blockaden kämpft jetzt deine Flotte (Outlander mit Begleitern), Planeten nimmt nur der Landungsträger mit Kompanien ein. Soldaten zählen im Krieg nicht mehr.',
      'Kreuzer fliegen im Flottenmodus mit eigener Besatzung: Stationsangriffe auf Rivalen, Verteidigung der Station und Wachen brauchen keine Soldaten-Crew mehr. Der Crew-Reiter im Kreuzer-Menü entfällt.',
      'Die Invasion trifft jetzt Kompanien statt Figuren: mindestens die Hälfte fällt, Bunker-Kompanien behalten ihre Stufe, die übrigen halbe. Bastion und Bunker wählst du aus den Kompanien, Abwehrwellen kämpft die Flotte.',
    ],
  },
  {
    version: '0.9.177',
    date: '2026-12-19',
    changes: [
      'Lager und Missionen laufen jetzt über Kompanien statt Soldaten: Wer frei ist (fertig ausgebildet, nicht im Landungsträger, nicht in einer Garnison), hält Wache und verteidigt die Basis. Wer auf Mission ist, fehlt in der Wache.',
      'Missionen fliegen mit Begleitschiffen statt Fahrzeugen: Spähtrupp und Drill ohne Schiff, Nachschubflug (Fregatte), Vorstoß (Bomber), Bergung (Jäger, bringt eine neue Kompanie) und Luftschlag (Zerstörer). Die Schiffsstufe kürzt die Dauer. Das Schiff kämpft weiter im Verband, fliegt aber nur eine Mission zugleich.',
      'Im Lager heißt die Kachel Hangar jetzt Kaserne (Flottenmodus). Garnisonen auf der Karte stellst du direkt mit Kompanien, nicht mehr mit Soldaten. Der Menüpunkt Bodentrupp verschwindet, solange es nur den Startsoldaten gibt.',
    ],
  },
  {
    version: '0.9.178',
    date: '2026-12-19',
    changes: [
      'Raumkampf: Die Gegner fliegen jetzt als eigene Schiffe, im selben handgezeichneten Stil wie deine Flotte. Jedes Gebiet hat seine Familie: Plünderer (rostige Flickschiffe), Kristall (blau-goldene Splitterschiffe), Brut (grüne Bioschiffe), Asche (glühende Tempelschiffe) und Fabrik (graue Maschinenschiffe), je klein, groß und als Boss-Flaggschiff. Am schmalen Handy ragt der Boss nicht mehr in deinen Verband.',
      'Flottenlook vorbereitet: Kreuzer und Begleiter lassen sich später im Stil einer Fraktion zeigen (Pille Kreuzer, Weiteres, Flottenlook, gratis, nur optisch).',
    ],
  },
  {
    version: '0.9.176',
    date: '2026-12-19',
    changes: [
      'Neuer Kreuzertyp Landungsträger (Werft, an der Station bauen): Nur er nimmt im Galaxiekrieg Planeten ein. Er lädt 2 plus Kasernenstufe Kompanien, die Landung selbst bleibt unsichtbar, das Ergebnis kommt allein aus den Kompanie-Effekten.',
      'Alle acht Kompanie-Effekte wirken jetzt: Sturm (Kraft), Aufklärer (genaue Siegchance und erster Schlag, sonst nur grobe Schätzung), Panzer (Befestigung wird ignoriert), Luftlande (kürzere Landung), Saboteure (mildern einen verlorenen Orbit), Schild und Sanität (weniger Verluste, Gefallene kehren zurück), Pioniere (stärkere Garnison).',
      'Nach einer Eroberung bleibt eine Kompanie als Garnison zurück (Pioniere zuerst). Garnisonen aus Kompanien zählen bei Angriffen auf deine Planeten und bei der Besatzung von Kepler-7 und Hyperion. Im Kompanie-Sheet der Kaserne lädst du, stationierst oder holst zurück.',
      'Ohne Bodentrupp gibt es im Flottenmodus keinen Bodenangriff mehr. Neues Schiffsbild für den Landungsträger in der Raumkampf-Szene.',
    ],
  },
  {
    version: '0.9.175',
    date: '2026-12-19',
    changes: [
      'Neue Kaserne im Kreuzer-Tab (Pille „Kaserne“): Nach dem ersten eroberten Gebiet baust du sie, danach bildest du gezielt Kompanien aus statt einzelne Soldaten anzuwerben. Ausbau auf Stufe 3 gibt mehr Plätze, mehr gleichzeitige Ausbildungen und weitere Kompanien.',
      'Acht Kompanien mit je einem eigenen Landungseffekt: Sturm (Angriffskraft), Schild (weniger Verluste), Sanität (Gefallene kehren zurück), Panzer (ignoriert Befestigung), Aufklärer (Garnison sichtbar, erster Schlag), Pioniere (stärkere Garnison), Saboteure (schwächere Orbitalwachen) und Luftlande (schnellere Landung). Neu gezeichnete Bilder.',
      'Ab Kaserne Stufe 2 gibt es Fraktions-Kompanien mit zusätzlichem Bonus gegen die Fraktion, die im Konterring unterlegen ist. Ausbildung dauert eine Weile (auch offline), gegen Credits sofort fertig. Kompanien lassen sich aufstufen. Die Invasion halbiert die Stufen.',
      'Vorbereitet für Landungsträger: Kompanien können in einen Träger geladen werden (Kapazität folgt mit dem Träger). Bisherige Soldaten werden nicht umgewandelt.',
    ],
  },
  {
    version: '0.9.174',
    date: '2026-12-19',
    changes: [
      'Der Markt wird zur Werft: Statt zufälliger Kandidaten wählst du gezielt. Drei Kacheln: Outlander umbauen, Begleitschiffe kaufen, Stationskreuzer bauen.',
      'Der Outlander kann auf einen Kreuzertyp umgebaut werden (Träger +2 Begleitplätze, Schlachtkreuzer +40 % Feuer, Belagerung, Wache). Die Szene zeigt den gewählten Typ.',
      'Bis zu 5 Begleitschiffe (Hangardeck plus Träger). Stationskreuzer lassen sich mit Typwahl direkt in der Werft bauen.',
    ],
  },
  {
    version: '0.9.173',
    date: '2026-12-19',
    changes: [
      'Neuer Spielkern: Du startest als Kapitän des Outlander, eines schwer beschädigten Kreuzers im Orbit über Kepler-7. Gekämpft wird jetzt mit dem Kreuzer und seinen Begleitschiffen statt mit dem Trupp.',
      'Neuer Tab „Kreuzer“: Geschütze und Rumpf ausbauen, Bordsysteme (Schilde, Panzerung, Reparaturdrohnen, Triebwerke, Hangardeck) Stufe für Stufe instand setzen. Jedes System kontert eine eigene Gegnerangriffsart.',
      'Begleitschiffe ersetzen die Bodenfahrzeuge als Schlüssel für neue Gebiete: Jäger unterbrechen, Fregatten fangen ab, Bomber durchschlagen Schilde, Zerstörer feuern Salven. Das Hangardeck bestimmt die Plätze.',
      'Der Sprungantrieb des Outlander wird nach dem ersten ganzen Planeten repariert und öffnet die Galaxie wie bisher das Raumschiff. Die Raumkampf-Szene zeigt den Outlander mit deinen echten Begleitern.',
      'Neuer Spielstand: Alte Spielstände starten neu. Konto, Kommando, Forschung, Relikte, Erfolge und Statistik bleiben erhalten. Der bisherige Trupp kämpft nur noch bei Landungen im Galaxiekrieg und in Garnisonen.',
    ],
  },
  {
    version: '0.9.172',
    date: '2026-12-19',
    changes: [
      'Raumkampf: Jeder Kreuzertyp sieht anders aus (Linienkreuzer, Träger mit Flugdeck, Schlachtkreuzer mit schweren Türmen, Belagerungskreuzer mit Langstreckenkanone, Wachkreuzer mit Schildkuppeln). Neue handgezeichnete Bilder.',
      'Begleitschiffe passen zum Kreuzer: Träger fliegt mit Jägern und Bomber, Schlachtkreuzer mit Zerstörern, Belagerung mit Bombern, Wache mit Fregatten. Sie starten aus dem Hauptschiff, kämpfen und kehren zum Auftanken zurück.',
      'Kämpfe mit bis zu sechs Kreuzern gleichzeitig möglich. Im Spiel zeigt die Szene deine echten Kreuzer mit Typ und Begleitschiffen. Die Testseite hat Knöpfe für Typ und Anzahl.',
    ],
  },
  {
    version: '0.9.171',
    date: '2026-12-19',
    changes: [
      'Raumkampf-Testseite: Fehler behoben, durch den die Szene am Handy stark hineingezoomt war (die Zeichenfläche wurde mit ihrer Pixelgröße statt in Seitenbreite angezeigt). Jetzt ist der ganze Kampf zu sehen.',
    ],
  },
  {
    version: '0.9.170',
    date: '2026-12-19',
    changes: [
      'Raumkampf: Aufstellung neu berechnet, das Hauptschiff bleibt immer im Bild. Die Szene kann mehrere Verbände (Hauptschiff mit je eigenen Begleitern, z. B. bei Angriffen) und eine kurze Variante für normale Quests zeigen. Die Testseite hat Knöpfe dafür und zeigt ihre Versionsnummer.',
    ],
  },
  {
    version: '0.9.169',
    date: '2026-12-19',
    changes: [
      'Raumkampf: Kamera zeigt am Handy (hochkant) jetzt den ganzen Kampf mit Kreuzer, beiden Begleitern und Gegner, statt weit hineinzuzoomen.',
    ],
  },
  {
    version: '0.9.168',
    date: '2026-12-18',
    changes: [
      'Neue Testseite raumkampf.html: der Raumkampf läuft dort als simulierter Kampf ohne Spielstand und Login, mit Knopf für den Boss-Kampf. Zum schnellen Ausprobieren am Handy.',
    ],
  },
  {
    version: '0.9.167',
    date: '2026-12-18',
    changes: [
      'Neu: Raumkampf-Szene (Test). In den Optionen einschaltbar, zeigt den Kampf als Gefecht im Orbit: dein Kreuzer mit zwei kleineren Begleitern gegen das Schiff des Gegners, mit Lasern, Raketen, Schildblase und Explosionen. Gegner, Trefferpunkte und Bossmarkierung kommen aus dem echten Kampf.',
      'Keine Charaktere im Raumkampf: die Klassen der Truppe lösen unsichtbar Bordsysteme aus (Railgun, Raketensalve, Schildstoß, Jäger, Reparatur).',
      'Der Bodenkampf bleibt unverändert und ist weiter Standard, solange der Schalter aus ist.',
    ],
  },
  {
    version: '0.9.166',
    date: '2026-12-18',
    changes: [
      'Alle Figuren neu gezeichnet: strenge Seitenansicht, die Waffe zeigt waagerecht nach vorne. Das Spiel dreht keine Figur mehr, Läufe sehen gerade aus.',
      'Schildträger und Koloss halten ihren Schildgenerator vor dem Körper. Das Energieschild wird direkt davor projiziert, reicht über den Kopf bis zum Boden und folgt der Figur. Nur der vorderste Träger zeigt seine Wand, damit nichts durch Kameraden schneidet.',
      'Jetpack-Jäger fliegen wirklich (Beine hängen) und feuern aus einem Raketenwerfer an der Schulter.',
      'Jedes Fahrzeug greift an: Späh-Gleiter mit Schiene, Truppengleiter mit Zwillings-MG, Bunker mit Kanone, auch die Begleitfahrzeuge der Armee schießen. Prisma-Strahl startet an der Linse.',
      'Jagdbike ohne Fahrer (Jagddrohne), damit kein übergroßer Fahrer auf dem Fahrzeug sitzt.',
      'Saubere Effekte: Granaten mit Glutspur gut sichtbar, kurze Raketen-Rauchspur, keine Pixelstriche und Pixelquadrate mehr in der neuen Grafik.',
    ],
  },
  {
    version: '0.9.165',
    date: '2026-12-18',
    changes: [
      'Kampfszene neu aufgestellt: Schildträger stehen immer ganz vorne, dahinter Sturmtruppen, dann Unterstützung, Scharfschützen hinten, Jetpack-Jäger fliegen über der Mitte.',
      'Fahrzeuge im richtigen Maßstab: Kampfläufer doppelt so hoch wie ein Soldat, Panzer und Transporter deutlich größer, alle stehen hinten auf dem Boden. Flieger schweben groß über der Truppe.',
      'Alle Schüsse und Raketen kommen aus der Waffe: Jetpack-Raketen aus dem Werfer, Geschütze aus dem Geschütz, Heilstrahlen aus der Drohne, Fahrzeugschüsse aus dem Rohr. Schüsse hinterer Reihen laufen hinter den Kameraden vorne.',
      'Schilde einheitlich in Fraktionsfarbe: große Kuppel als Viertelkreis vom linken Rand über Truppe und Fahrzeug, getragenes Energieschild vor jedem Schildträger, Barriere als dünne Kuppel statt Blasen um jede Figur.',
      'Schaukasten zeigt dieselbe Aufstellung wie der Kampf.',
    ],
  },
  {
    version: '0.9.164',
    date: '2026-12-18',
    changes: [
      'Effekte jetzt in allen Gebieten gleich: Klasseneffekte, Fraktions-Effekte, Kuppel und Schilde laufen auch in der alten Pixelszene. Der Viertelkreis am linken Rand und das blaue Aufflackern sind weg.',
      'Schildträger tragen ein dauerhaftes Energieschild vor sich (Wabenmuster, leuchtet bei Treffern), die Schildkuppel umspannt den ganzen Trupp. Alle Schilde und Barrieren nehmen die Fraktionsfarbe (Legion rot).',
      'Fahrzeuge stehen direkt hinter der Truppenlinie statt hoch zu schweben und haben je Bauart einen eigenen Angriff (Kanone, Artillerie-Granate, Stampf-Welle, Raketensalve, Strahl, Salve, Heilimpuls).',
      'Schaukasten: Fahrzeuge schießen im Reiter „Mit Truppe“, Schildwall zeigt getragene Schilde.',
    ],
  },
  {
    version: '0.9.163',
    date: '2026-12-18',
    changes: [
      'Schaukasten (galerie.html): neuer Reiter „Mit Truppe“ zeigt jedes Fahrzeug im Kampf hinter dem Trupp der gewählten Fraktion, mit Gegner und Schussauslöser.',
    ],
  },
  {
    version: '0.9.162',
    date: '2026-12-18',
    changes: [
      'Neue Grafik: Figuren leben mehr. Im Gefecht stehen sie in Kampfhaltung (wippen, verlagern das Gewicht, atmen sichtbar), beim Schuss legen alle Schützen die Waffe an (Scharfschützen, Jäger, Sanitäter usw. zielen jetzt, statt mit gesenkter Waffe zu schießen), mit Rückstoß, Beinfederung und stärkerem Treffer-Rückschlag. Beim Laufen wippen sie deutlicher.',
      'Schilde einheitlich: Barriere-Blasen und Drohnenwand zeigen dasselbe Wabengitter wie die Schildkuppel (unter der Kuppel keine zweite Hülle).',
      'Jetpack-Jäger schießen eine Raketensalve mit Rauchspur und Einschlägen. Eigene Effekte je Fraktion: Legion Feuerbefehl, Xeno Kristallsplitter und Sporenblüte, Androiden Railgun und EMP-Welle, Helix Giftgas und Fangnetz, Piraten Brandflasche, Orden Glutschnitt, Gilde Münzsalve, Miliz Schrotsalve, Syndikat Giftpfeil.',
      'Geschosse und Teilchen in der neuen Grafik sind weich und leuchtend statt Pixelquadrate (Gegner-Schüsse, Granaten, Funken).',
    ],
  },
  {
    version: '0.9.161',
    date: '2026-12-17',
    changes: [
      'Neue Grafik: Schilde, Kuppeln und Barrieren nehmen die Farbe der Fraktion an (Legion rot, Orden gold, Syndikat magenta usw.).',
      'Fahrzeuge stehen jetzt sichtbar im Hintergrund über dem Team und werden nicht mehr verdeckt; die Begleitfahrzeuge stehen daneben.',
      'Nur noch Jetpack-Figuren schweben in der Luft; alle anderen stehen am Boden.',
      'Neuer Schaukasten (galerie.html): alle Fraktionen mit 12 Klassen, 15 Fahrzeuge groß und alle Klasseneffekte einzeln abspielbar.',
    ],
  },
  {
    version: '0.9.160',
    date: '2026-12-17',
    changes: [
      'Neue Grafik überarbeitet: Figuren stehen mit weichem Schatten fest am Boden, Fahrzeuge sind jetzt handgezeichnet statt gepixelt (15 Typen, Rückstoß beim Schuss).',
      'Kein Laufen mehr: Zonenwechsel per kurzer Schwarzblende, Gegner blenden ein. Späher und Jetpack schweben höher, bleiben aber innerhalb der Schildkuppel.',
      'Schildwall mit Tiefe: Kuppel mit Rückwand, Boden-Lichtfleck, Wabengitter, Lichtstreifen und Einschlagwellen; Blitze und Leuchteffekte additiv.',
    ],
  },
  {
    version: '0.9.159',
    date: '2026-12-17',
    changes: [
      'Android-APK über GitHub Actions & App-Hub: fest signierte Release-APK (NovaVanguard.apk unter Release android-latest) direkt über die Hub-App installier- und aktualisierbar.',
      'Einheitlicher zentrierter Update-Screen in der APK für neue APK-Versionen (Browser-Download über App-Hub) und geladene OTA-Updates, inklusive automatischer Prüfung beim Start, Resume und Netz-Rückkehr sowie manueller Suche in den Optionen.',
    ],
  },
  {
    version: '0.9.158',
    date: '2026-12-17',
    changes: [
      'Neue Grafik: Jede Fraktion hat jetzt für alle 12 Klassen eigene handgezeichnete Figuren (Legion, Androiden, Helix, Piraten, Orden, Xeno, Gilde, Miliz, Syndikat). Dein Trupp zeigt die Fraktion der Crew, Bilder laden bei Bedarf.',
      'Klasseneffekte für alle Klassen, vom Charakter aus: Mündungsfeuer und Hülsen, Granatenwurf mit Druckwelle, Schildpuls, Koloss-Stampfer mit Staub, Heilwellen und Heilstrahl, Laser und Kopftreffer, Zielerfassung, Düsenflammen, Fangdraht, Geschütz-Salve, Blitze des Saboteurs. Zwei Bollwerke oder Kolosse spannen den Schildwall mit Energiebögen. Schwere Treffer frieren kurz ein und wackeln.',
    ],
  },
  {
    version: '0.9.157',
    date: '2026-12-17',
    changes: [
      'Neue Grafik: Figuren sind jetzt aus einem Guss. Kopf, Arme und Waffen sitzen genau wie in der Zeichnung, nur die Beine bewegen sich beim Laufen. Kein schwebender Kopf und kein Arm hinter dem Körper mehr.',
      'Rostwüste ohne Zeilenraster und ohne die alte Pixel-Basis im Hintergrund (die Basis erscheint nur bei einem Überfall).',
    ],
  },
  {
    version: '0.9.156',
    date: '2026-12-16',
    changes: [
      'Neue Grafik im Spiel (Test, zuerst Kepler-7 · Rostwüste): handgezeichnete Figuren für alle 12 Unterklassen, die Gegner der Rostwüste und Kriegsherr Varok, dazu der neue Wüstenhintergrund. Köpfe und Gelenke sitzen jetzt wie im Vorbild, keine sichtbaren Lücken mehr.',
      'Der Fallensteller wirft seine Falle sichtbar: sie fliegt zum Gegner und schnappt zu, wenn ein Ladeangriff unterbrochen wird.',
      'Optionen: Schalter „Neue Grafik (Test)“, um zwischen alter und neuer Grafik zu wechseln.',
    ],
  },
  {
    version: '0.9.155',
    date: '2026-12-16',
    changes: [
      'Grafik-Pilot (Vergleichsseite, noch nicht im Spiel): komplett neu gezeichnete Figuren, Wüste und Schiffe ohne KI-Vorlage, einmal handgezeichnet und einmal als echte Pixel-Art auf festem Raster. Neu: Raumschiff-Ansicht mit Kreuzer, Eskorten, Piraten-Raidern und Station.',
    ],
  },
  {
    version: '0.9.154',
    date: '2026-12-16',
    changes: [
      'Grafik-Pilot (Vergleichsseite, noch nicht im Spiel): zwei weitere Stile mit derselben Teile-Animation: handgezeichnet (Tusche-Comic, flache Farben) und hochwertige Pixel-Art (feste Palette, ganze Szene auf dem Pixelraster)',
    ],
  },
  {
    version: '0.9.153',
    date: '2026-12-16',
    changes: [
      'Grafik-Pilot (Vergleichsseite pilot.html, noch nicht im Spiel): Rostwüste mit Trupp, Kriegsherr Varok und Landungsschiff in drei Darstellungen: heutige Pixel-Figuren, KI-Bilder in Einzelteilen am Rig (A) und KI-Einzelbilder (B), mit Schildwall, Falle, Ladeangriff und Wucht-Effekten',
    ],
  },
  {
    version: '0.9.152',
    date: '2026-12-16',
    changes: [
      'Drei neue Fraktionen auf dem Markt: Freihändler-Gilde 🤝 (Handelsbund: jeder Abschuss gibt mehr Schaden, bis zum Rückzug), Grenzsiedler-Miliz 🏠 (Schanzwerk: graben sich im Gefecht ein, nehmen weniger und machen mehr Schaden) und Schattensyndikat 🗝️ (Nervengift: Gegner verlieren laufend Leben, an der Panzerung vorbei)',
      'Fraktionsring mit neun Fraktionen: Legion > Xeno > Helix > Androiden > Miliz > Piraten > Gilde > Syndikat > Orden > Legion, alle Fraktionen im Krieg gleich stark (48-51 % Siegquote)',
      'Der Invasionsgegner des Glutsturms heißt jetzt „Die Glutbrut“ (vorher Aschenbrut), damit er nicht mit dem Aschenorden verwechselt wird',
    ],
  },
  {
    version: '0.9.151',
    date: '2026-12-16',
    changes: [
      'Bild-Pipeline (Tool): neutraler Stil „konzept“ für Fraktions-Stilblätter, erste 6 Stilblätter erzeugt (liegen im Projektordner, noch nicht im Spiel)',
    ],
  },
  {
    version: '0.9.150',
    date: '2026-12-16',
    changes: [
      'Bild-Pipeline (Tool): Aufruf ohne eigenen Schlüssel in der Claude-Umgebung (--proxy-key), Hinweis auf die harte Ausgabenobergrenze in AI Studio',
    ],
  },
  {
    version: '0.9.149',
    date: '2026-12-16',
    changes: [
      'Vorbereitung (Tool, noch ohne Bilder): Fraktions-Stilblätter für alle 6 Fraktionen nach den Owner-Archetypen (Diktatur, Maschinen, Kopfgeldjäger, Scavenger, Spirituell, Alien), klar abgegrenzt von den Invasionsgegnern, als fertige Prompts für Google AI Studio',
    ],
  },
  {
    version: '0.9.148',
    date: '2026-12-16',
    changes: [
      'Vorbereitung (Tool, noch ohne Bilder): Pipeline für KI-Grafik mit Nano Banana (Mengen- und Kostenplan aus den Spieldaten, Probelauf, Ausgabenbremse, Zerschneiden/Freistellen/WebP, Prüfordner mit Freigabe), Konzept in docs/bildgenerierung.md',
    ],
  },
  {
    version: '0.9.147',
    date: '2026-12-16',
    changes: [
      'Mehr-Saisons-Simulation (Tool): Lauf lässt sich nach Abbruch fortsetzen, Chronik-Zeile des Spielleiters nennt bei erreichtem Wellenlimit mehrere Kompanien statt eines gedeckelten Rekords',
    ],
  },
  {
    version: '0.9.146',
    date: '2026-12-16',
    changes: [
      'Balancing: Bossmauer abgemildert. Jede verlorene Bossschlacht zermürbt den Gebietsboss stärker (7 % statt 6 %, bis höchstens 80 % statt 70 %), Gelegenheitsspieler mit Auto-Upgrade schaffen Kepler-7 / Fabrikruinen nach rund 21 h statt 27 h',
      'Balancing: Ein verlorener Basis-Überfall kostet 4 % statt 2 % der Credits (Missionsbeute-Raub unverändert)',
      'Balancing: Gemischte Trupps bekommen im Gefecht bis zu +9 % gegenüber Einheiten-Monokulturen (je weitere Klasse, ab 5 Klassen voll), damit 5× Techniker/Scharfschütze/Sturmsoldat den gemischten Trupp nicht mehr schlagen',
    ],
  },
  {
    version: '0.9.145',
    date: '2026-12-16',
    changes: [
      'Karten: Symbole (🚀 Anflug, Orbit-Marken, Flottenmarker) erscheinen jetzt in der Pixel-Schrift statt als System-Emoji',
    ],
  },
  {
    version: '0.9.144',
    date: '2026-12-16',
    changes: [
      'Karte: eigene Flotten im Anflug sind jetzt sichtbar (🚀 mit Stufe und Restzeit am Zielplaneten), im Orbit zeigt der Ring die stationierten Kreuzer wie bisher',
      'Playtest: Kurz-Tests mit 60 s Zeitgrenze statt 5 s, Fahrzeug-Probe meldet keine Schein-Ausreißer mehr, Bericht des großen Flotten-Laufs in den Projektdateien',
    ],
  },
  {
    version: '0.9.143',
    date: '2026-12-16',
    changes: [
      'Frontbericht: Angriffe auf eroberte Planeten (abgewehrt oder geplündert) erscheinen jetzt in der Chronik und im Bericht „Während du weg warst“',
      'APK: Push-Meldungen kommen auf einem eigenen Kanal („Angriffe und Alarme“) mit hoher Dringlichkeit, Ton und Vibration',
    ],
  },
  {
    version: '0.9.142',
    date: '2026-12-16',
    changes: [
      'Missionen: In der Truppenauswahl siehst du jetzt das Porträt, die Klasse, die Stufe und die Eigenschaften jeder Figur (Wache und Missionen)',
      'Keine System-Emojis mehr: Alle Symbole (Transporter, Fahrzeuge, Missionen, Schaltflächen) sind jetzt selbstgepixelt, als eigene Pixel-Schrift',
      'Raumschiff und Raumstation: keine schwebenden Figuren und Fahrzeuge mehr im Bild',
      'Begleitflotte im Hintergrund: Schiffsansicht, Raumschiff-Lager und Typauswahl zeigen den Kreuzer vorn und seine Begleitschiffe dahinter',
      'Karte: Stellplätze für Kreuzer im Orbit sind grün markiert (Tippen auf den Planeten: Kreuzer abstellen), eigene Wachen blau, feindliche Orbitalwachen rot',
    ],
  },
  {
    version: '0.9.141',
    date: '2026-12-16',
    changes: [
      'Eroberte Planeten ohne oder mit nur einem Posten werden gelegentlich von Banden überfallen, in den Vorboten der Invasion auch von Verheerern',
      'Anflug wird angekündigt (Punkt am Karten-Tab, Countdown, Haltechance, Alarm); ab zwei Posten ist der Planet sicher',
      'Folgen sind mild: kein Zonenverlust, bei Niederlage ruht der Besatzungsbonus 4 Std. und ein Teil der Credits fehlt',
    ],
  },
  {
    version: '0.9.140',
    date: '2026-12-16',
    changes: [
      'Live-Angriffe: Ist das Spiel offen, kommt ein Angriff eines Mitspielers sofort an (unter einer Sekunde) und die Schlacht läuft direkt als Wiederholung',
      'Der Angreifer bekommt das Urteil des Verteidigers ebenfalls sofort',
    ],
  },
  {
    version: '0.9.139',
    date: '2026-12-16',
    changes: [
      'Angriffe zwischen Spielern: Angreifer und Verteidiger sehen jetzt garantiert dieselbe Schlacht (gleiche Daten, gleicher Ablauf, gleiche Wiederholung)',
      'Der Verteidiger rechnet nach und meldet zurück: „bestätigt“ oder „nicht anerkannt“ mit Grund, beim Angreifer erscheint das im Kriegslog',
      'Angriffe kommen fast live an (Abgleich alle 30 Sekunden statt 3 Minuten), solange das Spiel offen ist',
      'Schiffsstärken werden auf allen Geräten bitgleich berechnet',
    ],
  },
  {
    version: '0.9.138',
    date: '2026-12-16',
    changes: [
      'Absturzschutz: Jeder Tab und jedes Fenster hat eine eigene Fehlergrenze mit „Erneut versuchen“, ein Fehler legt nie das ganze Spiel lahm',
      'Neue Tests prüfen jede Figur, jeden Boss, jedes Fahrzeug, Schiff, Gebiet und jede Zwischensequenz auf Zeichenfehler',
    ],
  },
  {
    version: '0.9.137',
    date: '2026-12-16',
    changes: [
      'Kampf-Tab im neuen Stil: Der Haupt-Knopf geht über die volle Breite (nichts mehr abgeschnitten), Versorgungsabwurf, Tempo und Boss-Revanche stehen als Knöpfe darunter. Das Kampflog zeigt nur die letzten 3 Meldungen, alle weiteren unter 📜',
      'Crew in Gruppen: Team, Reserve, Garnison und Alle statt einer langen Liste (Auswahl wird gemerkt, bei kleinem Kader alles auf einen Blick)',
    ],
  },
  {
    version: '0.9.136',
    date: '2026-12-16',
    changes: [
      'Alle Menüs neu aufgeräumt, im selben Kachel-Stil wie die Karte: weniger Text, Details und Erklärungen erst auf Tippen (?), kaum noch Scrollen',
      'Lager: Szene oben, darunter sechs Kacheln (Missionen, Wache, Flotte, Hangar, Labor, Aufträge). Hangar zeigt Fahrzeuge als Kachelraster, ein Tipp öffnet Kaufen, Aufrüsten und Einsetzen',
      'Werft & Flotte: Station als eine Zeile, Schiffe als Kacheln mit Status und Fortschritt, darunter die Aktionen. Crew, Typ, Ausrichtung und Abwehr auf Tippen',
      'Crew: schlanke Pillenzeile, 4 Figuren pro Zeile mit Level und Upgrade-Preis. Steckbrief mit Reitern (Übersicht, Eigenschaften, Hintergrund). Markt zeigt Kandidaten als Kacheln',
      'Optionen als übersichtliche Einstellungsliste mit Schaltern. Kopfzeile und Hinweisleiste am Handy schlanker',
    ],
  },
  {
    version: '0.9.135',
    date: '2026-12-16',
    changes: [
      'Karte neu aufgeräumt: Die Karte steht jetzt fast ganz oben. Statt Brotkrumen gibt es einen Zurück-Pfeil mit dem Ortsnamen, die Kriegslage steht als kleine Pillen darüber (Warnungen rot, Erklärung auf Tippen), alle laufenden Einsätze in einer Pille',
      'Kommando, Meldungen und Bericht sind drei Kacheln unter der Karte und öffnen sich als Fenster. Kommando zeigt die Skills als Kacheln mit Stufenbalken, Details und Kauf auf Tippen; Ruhestand als eigener Reiter',
      'Am Handy entfällt der Tab-Kopf (die Tab-Leiste zeigt schon, wo du bist): mehr Platz für den Inhalt',
    ],
  },
  {
    version: '0.9.134',
    date: '2026-12-16',
    changes: [
      'Lager: Die Begleiter der Fahrzeug-Armee stehen im Bodenlager in einer eigenen Reihe vorn und sind deutlich größer und besser zu sehen',
    ],
  },
  {
    version: '0.9.133',
    date: '2026-12-16',
    changes: [
      'Kampfszene: Die Begleitfahrzeuge deiner Fahrzeug-Armee stehen jetzt als eigene, etwas kleinere Maschinen hinter dem Hauptfahrzeug und fahren mit',
    ],
  },
  {
    version: '0.9.132',
    date: '2026-12-16',
    changes: [
      'Fahrzeug-Armeen: Mit Kreuzern kannst du weitere Bodenfahrzeuge als Begleiter mit in den Kampf nehmen (🚙+ im Hangar). Pro Kreuzer ein Platz, bis zu 3. Jeder Begleiter gibt 50 % seines Bonus, belegt keinen Truppenplatz. Gleiche Fahrzeuge zweimal brauchen ein zweites Exemplar. Fahrzeuge auf Mission oder als Verteidiger sind nicht gleichzeitig Begleiter',
    ],
  },
  {
    version: '0.9.131',
    date: '2026-12-16',
    changes: [
      'Zwischensequenzen nennen und zeigen den Ort: links oben steht, wo die Kompanie gerade ist (z. B. „Kepler-7 · Rostwüste“, im Orbit „Bastion · Nova-System“), mit einem kleinen Bild des Planeten. Eroberungs- und Verlustszenen zeigen den Planeten und das Gebiet des Ereignisses',
      'Story an alle Systeme angepasst: Kapiteltexte kennen jetzt Station und Schiff sowie andere Kompanien; das Ende der Invasion zerstört auch die Bastion und die Kreuzer; die Einleitung erwähnt eigene Heimatwelten, Schiff, Station und Rivalen. Szenen mit festem „Kepler-7“ nutzen jetzt den eigenen Heimatplaneten, erster Boss und erster Planet nennen den echten Ort',
      'Neu: Meldungen der Galaxie. Erobert eine Kompanie einen Planeten oder zerschlägt eine Rivalen-Station, sehen es alle anderen als Banner („Kompanie X hat Y erobert.“); die letzten Meldungen stehen in den Annalen. Läuft über Firestore (gratis, ohne Cloud Functions). Owner-Schritt: neue Firestore-Regeln veröffentlichen (Abschnitt news in firestore.rules)',
    ],
  },
  {
    version: '0.9.130',
    date: '2026-12-16',
    changes: [
      'Besatzung: Ein Kampagnenplanet (Kepler-7, Hyperion), den du Zone für Zone erobert hast, will besetzt werden. Seine Weltkarte zeigt nun statt des Zonen-Fortschritts die Besatzung: Garnison aus dem Kader, Bonus (nur mit Garnison, voll bei voller Besetzung) und Haltezeit',
      'Hyperion lässt sich wie Kriegsplaneten für Skillpunkte opfern (auch vor einer Verheerung): die Gebiete gehen zurück, die Garnison wird frei. Kepler-7 bleibt als Heimatwelt',
    ],
  },
  {
    version: '0.9.129',
    date: '2026-12-16',
    changes: [
      'System- und Planetenkarte ruhiger: im Sonnensystem nur noch Namen (Flotten, Ringe und Zusatzzeilen erst beim Gewählten), keine Sternenbeschriftung und keine Bahnen unerforschter Körper. Auf dem Globus zeigen nicht gewählte Gebiete nur noch eine kleine Marke, Name und Fortschritt nur beim gewählten Gebiet; Gebietsinfo kompakter',
    ],
  },
  {
    version: '0.9.128',
    date: '2026-12-16',
    changes: [
      'Einheitlicher Szenen-Look: Zwischensequenzen, Kampf, Lager und Raumschlacht teilen jetzt Vignette, feines Raster, Innenkante und gleiche Rahmen. Cutscenes haben weiche Himmelsverläufe, Horizontdunst, Filmkorn und gleich hohe Balken oben und unten',
      'Zwischensequenzen blenden zwischen den Bildern weich über, zeigen Fortschrittspunkte und färben Gefahren-Szenen rot',
      'Stabilität: Alle Pixelszenen (Kampf, Lager, Raumschlacht, Zwischensequenz) laufen in einer gemeinsamen abgesicherten Zeichenschleife. Ein Fehler in einem Bild (z. B. fehlende Boss-Animation) kann die Szene nicht mehr einfrieren',
    ],
  },
  {
    version: '0.9.127',
    date: '2026-12-16',
    changes: [
      'Fenster von unten (Flotte, Belagerung, Statistik …) und Steckbriefe haben wieder einen deckenden Hintergrund statt durchzuscheinen',
    ],
  },
  {
    version: '0.9.126',
    date: '2026-12-16',
    changes: [
      'Karten aufgeräumt: Galaxiekarte zeigt nur noch Systemnamen (Details beim Antippen im Infofenster), weniger Marker, nichts mehr am Rand abgeschnitten. Gebietskarte im selben ruhigen Stil wie Galaxie und System: runde Zonen, keine Scanlinien, kein Raster, keine Schraffur, Abschnitte als Etiketten',
    ],
  },
  {
    version: '0.9.125',
    date: '2026-12-16',
    changes: [
      'Kacheln in Crew, Markt und Lager sowie die Flotten- und Belagerungs-Fenster haben jetzt gleiche Flächen, Abstände und Überschriften; Belagerungs-Boni stehen als übersichtliche Liste',
    ],
  },
  {
    version: '0.9.124',
    date: '2026-12-16',
    changes: [
      'Menüs einheitlicher: jeder Tab hat jetzt einen gleichen Kopf mit Titel und kurzer Erklärung, Optionen sind in Gruppen sortiert, der Karten-Umschalter (Karte, Kommando, Meldungen, Bericht) wird nicht mehr abgeschnitten',
      'Fehler behoben: Fehlt einem Gegner (z. B. einem Boss) eine Animation, bleibt die Kampfszene nicht mehr hängen, sondern zeigt eine Ersatzanimation',
    ],
  },
  {
    version: '0.9.123',
    date: '2026-12-16',
    changes: [
      'Im ganzen Spiel heißt das Ereignis jetzt nur noch „Invasion“ (kein „Purge“ und kein „Finale“ mehr in Texten, Karte und Chronik)',
      'Basisverteidigung: Nur noch EIN Fahrzeug verteidigt die Basis. Im Hangar wählst du es mit dem 🛡️-Knopf (nochmal tippen = Automatik, das stärkste geparkte Fahrzeug). Es gibt +6 % plus 1,5 % je Stufe, höchstens +25 %',
    ],
  },
  {
    version: '0.9.122',
    date: '2026-12-16',
    changes: [
      'Karte und Krieg verständlicher: Die Kennzahlen im Kriegsbalken und in der Basis (Kampfkraft, Planeten, Skillpunkte, Angriffe, Verteidiger, Abwehrchance) sind antippbare Chips mit Erklärung. Auf der Karte erklärt ein ?-Knopf alle Zeichen (Station, Flotte, Wrack, Anflug, Sperre). Größere Tippflächen an Karte und Kriegsknöpfen',
    ],
  },
  {
    version: '0.9.121',
    date: '2026-12-16',
    changes: [
      'Auto-Upgrade: Einzelne Figuren (im Steckbrief) und Fahrzeuge (im Hangar, 🤖✔/✖) lassen sich vom Auto-Upgrade ausnehmen',
    ],
  },
  {
    version: '0.9.120',
    date: '2026-12-16',
    changes: [
      'Erste Schritte: Neue Spieler bekommen eine kurze Einführung (Kampf, Crew, Markt, Ziel), die die Tabs markiert und in den Optionen wiederholbar ist',
      'Boni verständlicher: Im Synergien-Fenster sind die Teamboni kurze Chips; Antippen zeigt, was der Bonus tut und woher er kommt (Figur, Eigenschaft, Synergie). Eigenschaften und Herkunft einer Figur erklären sich beim Antippen (am Handy ohne Hover). Nächste Synergie-Stufe eingeklappt',
      'Kleine Schrift auf Handy und PC größer (mindestens 0,8 rem), Erklärung der Szene im Lager',
    ],
  },
  {
    version: '0.9.119',
    date: '2026-12-16',
    changes: [
      'Mehr Spannung in den ersten Gebieten: Normale Gegner schlagen ab Zone 3 deutlich härter zu (läuft bis Gebiet 3 aus). Heiler und Bollwerk schluckten vorher alles, jetzt muss man Trupp und Level im Auge behalten. Boss-Kämpfe und die Zeit bis Gebiet 1 bleiben gleich',
      'Schildgenerator: Eine einzelne Kuppel schluckt nur 10 % des Team-Lebens, die volle Kuppel (20 %) gibt es mit dem Bonus Schildwall (2 Bollwerke). Mehrere Schildgeneratoren zusammen höchstens 40 %',
    ],
  },
  {
    version: '0.9.118',
    date: '2026-12-16',
    changes: [
      'Verständlicher: Neue kurze Einführungen für Lager, Tagesaufträge, Fahrzeuge und Auto-Upgrade (erscheinen, wenn sie freigeschaltet sind, und markieren den richtigen Knopf). Das Lager zeigt Kommando, Wache, Hangar, Labor und Aufträge als große Kacheln mit Erklärung; Chips in der Crew-Leiste tragen jetzt Namen (Aufträge, Auto-Upgrade, Fahrzeuge). Kurze Hilfetexte in Missionen, Wache und Hangar',
    ],
  },
  {
    version: '0.9.117',
    date: '2026-12-16',
    changes: [
      'Anonyme Spieldaten sind jetzt standardmäßig eingeschaltet (Opt-out): Ein kurzer Hinweis erscheint einmal, Abschalten geht jederzeit in den Optionen. Es bleibt anonym, ohne Namen, E-Mail oder Konto-ID',
    ],
  },
  {
    version: '0.9.116',
    date: '2026-12-16',
    changes: [
      'Auto-Upgrade rüstet jetzt auch Fahrzeuge auf. Neben dem 🤖-Knopf im Crew-Tab wählst du, was drankommt: 👥🚚 beides, 👥 nur Crew, 🚚 nur Fahrzeuge',
      'Fahrzeuge in der Garage helfen bei der Basisverteidigung: jedes daheim geparkte Exemplar gibt den Verteidigern +4 % plus 1 % je Stufe, höchstens +25 %. Fahrzeuge im Einsatz beim Trupp oder auf Mission zählen nicht',
      'Mehrere gleiche Fahrzeuge: Mit Kreuzern kannst du im Hangar (➕) weitere Exemplare kaufen, bis zu 4 (1 + Kreuzer). Sie teilen die Stufe und erlauben mehrere gleichartige Missionen gleichzeitig',
    ],
  },
  {
    version: '0.9.115',
    date: '2026-12-16',
    changes: [
      'Fehler behoben: Der Boss „Kriegsschmiede“ (Fabrikruinen) erschien nicht, die Kampfszene brach ab und die eigenen Figuren verschwanden. Ihr Rumpf und Kopf waren bei einem früheren Umbau verloren gegangen; beide sind wieder da, ein Test sichert alle Gegnerfiguren ab',
      'Globus: Beim Drehen mit dem Finger bleibt die Seite jetzt stehen, statt dass der Browser scrollt',
      'Das Wort „Invasion“ ist aus den Spielertexten raus: Es heißt jetzt „die Invasion“ (bzw. „Invasion“ bei Angriffen)',
    ],
  },
  {
    version: '0.9.114',
    date: '2026-12-16',
    changes: [
      'Laufende Einsätze sind jetzt auf der Karte sichtbar: Über der Karte zeigt ein Streifen jeden Angriff, jede Landung, Belagerung und jeden Rückflug mit Restzeit und Fortschrittsbalken, Antippen springt zum Zielsystem. Feindliche Flotten im Anflug erscheinen als pulsierender roter Ring mit Ankunftszeit',
      'Galaxie- und Systemkarte zeichnen den Flug als Linie mit Schiffspfeil und Restzeit',
    ],
  },
  {
    version: '0.9.113',
    date: '2026-12-16',
    changes: [
      'Echte Mitspieler: Wer angemeldet ist, erscheint mit seiner Kompanie und Station bei den anderen auf der Galaxiekarte und kann von ihnen angegriffen werden. Die Stellvertreter-Rivalen bleiben, solange nur wenige Spieler da sind',
      'Angriffe auf echte Spieler werden auf deinem Gerät ausgetragen und dem Verteidiger gemeldet; sein Spiel prüft das Ergebnis nach. Nach einem Angriff steht eine Station 6 Stunden unter Schutz, alle Fairness-Regeln (70 %, Underdog-Schutz, PvP-Deckel) gelten weiter',
      'Galaxie-Ergebnis zählt die Beiträge aller Spieler zusammen, Ehrentitel in den Annalen kommen aus echten Werten, die Galaxie wächst mit der Zahl der Spieler, jede Startwelt gibt es nur einmal',
      'Optionen: Online-Spielstand wieder sichtbar (Anmelden mit Google oder als Gast), dazu dein Kompanie-Name zum Umbenennen',
    ],
  },
  {
    version: '0.9.112',
    date: '2026-12-16',
    changes: [
      'Zwischensequenzen verschlucken keine Lager-Animationen mehr: Überfall- und Stationsanimationen warten, bis die Sequenz geschlossen ist, und laufen dann ab',
    ],
  },
  {
    version: '0.9.111',
    date: '2026-12-16',
    changes: [
      'Galaxiekarte: Sterne leuchten mit Strahlenkranz, ihre Planeten sind kleine Kugeln mit echter Oberfläche (Besitzerfarbe als Ring), dazu Nebel im Hintergrund',
      'Fahrzeuge in Feldlager, Außenposten und Festung stehen vor dem Hangar auf dem Boden mit Schatten und verdecken keine Gebäude mehr',
      'Raumschlachten: Himmel als weicher Verlauf mit Nebelwolken, der Planet unten mit echter Oberfläche und Atmosphäre',
    ],
  },
  {
    version: '0.9.110',
    date: '2026-12-16',
    changes: [
      'Auto-Upgrade gibt es nur noch über den Kommando-Skill (vorher schon nach zwei Gebietsbossen, also viel zu früh)',
      'Nach einem Gebietsboss geht es nie mehr automatisch zum nächsten Planeten: Der Flug startet nur noch über den Weiter-Knopf',
      'Test-Freischaltungen (Krieg und Gratis-Raumschiff aus dem Test-Modus) werden im normalen Spiel zurückgenommen, solange Kepler-7 nicht erobert ist, damit keine frühen Angriffe auf Gebiete möglich sind',
    ],
  },
  {
    version: '0.9.109',
    date: '2026-12-16',
    changes: [
      'Station im Lager: Deine Kreuzer liegen in den Docks, die Begleitschiffe patrouillieren um die Station, und bei einem Angriff fliegen sie raus, feuern auf die Angreifer und können fallen. Fahrzeuge stehen auf einer Landeplattform statt mitten im Hangarmodul',
      'Weicher Verlauf statt harter Farbstreifen im Himmel (Kampfszene, Lager, Station); der Planet unter der Station hat eine echte Oberfläche, der Mond in der Kampfszene sitzt mit Lichtsaum im Himmel',
    ],
  },
  {
    version: '0.9.108',
    date: '2026-12-11',
    changes: [
      'Planeten wie ein Globus: Jeder Planetentyp hat eine eigene Oberfläche (Ozeane und Kontinente, Wüste, Lava mit glühenden Rissen, Eis, Dschungel, Gasriese mit Wolkenbändern, Kristall, Industrie, Krater) mit Licht, Schatten und Atmosphärensaum. Der Globus ist rund und glatt, die Gebiete liegen nur als zarte Tönung und dezente Grenzen darüber, Tippen funktioniert wie zuvor',
      'Gasriesen zeigen ihre Ringe im Globus vor und hinter der Kugel. Die Systemkarte nutzt dieselben Oberflächen; Kronen- und Schloss-Marken sitzen am Planetenrand statt mitten auf der Oberfläche',
    ],
  },
  {
    version: '0.9.107',
    date: '2026-12-11',
    changes: [
      'Hyperion geht deutlich schneller: Die Gegner wachsen auf dem zweiten Planeten langsamer. Aktiv ist Hyperion jetzt in etwa einem Tag zu schaffen (vorher über drei Tage), wer alle paar Stunden reinschaut, braucht etwa dreieinhalb Tage. Jedes Gebiet dauert etwas länger als das vorige, aber ohne Wand',
      'Auto-Upgrade spart jetzt für das Raumschiff und für Pflicht-Fahrzeuge, statt jedes Einkommen sofort in Level zu stecken. Wer selten reinschaut, wartet nicht mehr fast einen Tag vor Hyperion',
      'Planetengrenze im Galaxiekrieg: Du hältst so viele Planeten wie dein Kommandolimit plus einen (mit Überdehnung). Jede überstandene Saison erhöht das Limit (bis +2), dazu Logistik. Saison 1: Heimat und ein bis zwei Systeme, ab Saison 3: Heimat und zwei bis drei Systeme. So bleibt auf der gemeinsamen Karte Platz für alle, und niemand muss um das letzte freie System kämpfen',
      'Die Galaxie hat jetzt anderthalb Randsysteme je Spieler (vorher eins)',
      'Kämpfe gegen Spieler werden sich lohnen: Ein erobertes Gebiet eines Spielers bringt anderthalbmal so viel Beute wie eins der KI, Zurückerobern so viel wie bei der KI, und eine Abwehr bringt ein Kopfgeld (gilt, sobald Spielerkämpfe online kommen)',
    ],
  },
  {
    version: '0.9.106',
    date: '2026-12-11',
    changes: [
      'APK: Google-Anmeldung jetzt nativ (funktioniert in der App), Push-Meldungen bei Angriffen von Mitspielern (gratis über FCM + Vercel-Funktion), Alarm-Abfrage beim Öffnen als Rückfall. Braucht eine neu gebaute APK, Anleitung in docs/push-und-apk-anmeldung.md',
    ],
  },
  {
    version: '0.9.105',
    date: '2026-12-11',
    changes: [
      'Basis und Hauptquartier sitzen jetzt auf der Planetenoberfläche statt darüber: Bodenplatte mit Schatten, folgt der Krümmung des Globus, verschwindet am Rand hinter dem Horizont und bekommt Licht und Schatten des Planeten. Das Namensschild ist dezenter. Gleiches in Gebiets- und Systemkarte',
    ],
  },
  {
    version: '0.9.105',
    date: '2026-12-11',
    changes: [
      'Karten lesbarer: Die Basis (Feldlager, Außenposten, Festung) und das Hauptquartier sind jetzt echte Pixel-Grafiken mit Namensschild statt Emojis, das eigene HQ ist klar vom fremden zu unterscheiden',
      'Systemkarte: Planeten überlappen sich nicht mehr, Namen und Sprungpunkt-Beschriftungen werden ohne Überlappung gesetzt (nur der gewählte Planet zeigt die Zusatzzeile am Handy). Größere Tippflächen und Schrift auf Karten',
    ],
  },
  {
    version: '0.9.103',
    date: '2026-12-11',
    changes: [
      'Kreuzer-Typen: Beim Bauen und beim (teuren) Umrüsten wählst du Träger (+2 Begleitplätze), Schlachtkreuzer (+40 % Feuerkraft, 1 Platz weniger), Belagerungskreuzer (stark gegen Orbitalwachen und Stationen) oder Wachkreuzer (stark in der Verteidigung). Jeder Typ hat Stärke und Schwäche und eine eigene Silhouette. Der Linienkreuzer bleibt der ausgewogene Standard, alte Kreuzer sind Linienkreuzer',
      'Stations-Ausrichtungen: Werft (Reparaturen in halber Zeit, günstigere Begleitschiffe), Festung (stärkere Türme und Garnisonen) oder Kommandoposten (+1 Dock, +1 Sprung Reichweite). Umrüsten kostet den halben Stationspreis; die Station sieht in der Schlacht entsprechend anders aus. Die Rivalen haben jetzt auch Ausrichtungen',
      'Raumschlachten: Eigene Schiffe und Stationen haben einen blauen Rand und eine blaue Marke, Gegner einen roten, dazu die Kennzeichen DU und GEGNER. So erkennst du auch bei gleichem Typ und gleicher Fraktion, wer wer ist',
    ],
  },
  {
    version: '0.9.102',
    date: '2026-12-11',
    changes: [
      'Missionen zahlen höchstens einen Anteil deines tatsächlichen Kampfeinkommens (vorher konnten sie bei festsitzendem Trupp ein Mehrfaches davon bringen)',
      'Überfälle: Besatzungen auf Kreuzern bestimmen nicht mehr die Stärke der Angreifer (die Basis war ab der Festung kaum noch zu halten). Festung ruft 1,8-fache statt 2,2-fache Angreifer, Angriffskraft 1,2 statt 1,4',
      'Fahrzeuge: Belagerungsläufer (Mörserschuss 2 statt 3 Sekunden Teamschaden) und Prisma-Panzer (+3,5 % pro Sekunde, bis +35 %) etwas gedämpft, da sie auf hoher Stufe weit vor den anderen lagen',
    ],
  },
  {
    version: '0.9.101',
    date: '2026-12-11',
    changes: [
      'Rivalen-Stationen sind stärker abgestuft: Starke Rivalen brauchen deutlich höhere Schiffsstufen und mehr Schiffe, schwache bleiben leicht. Vier Schiffe auf Stufe 2 schlagen nicht mehr fast alles',
      'Das Flaggschiff verteidigt die eigene Station mit, wenn es im Dock liegt (kein Raum- oder Bodeneinsatz) und heil ist. Erlittene Schäden gehen in seine Reparatur',
    ],
  },
  {
    version: '0.9.100',
    date: '2026-12-11',
    changes: [
      'Flaggschiff mit eigener Begleitflotte: Wie ein Kreuzer bekommt das Flaggschiff Begleitschiffe (Jäger, Bomber, Zerstörer, Fregatten, Konterring), Stufen (bis 7) und Reparatur, im Lager unter „Flaggschiff“',
      'Das Flaggschiff fliegt bei koordinierten Stationsangriffen mit (zählt als Schiff, braucht keine Crew). Solange es im Raumeinsatz ist, kann das Einsatzteam keine Bodenoperation starten und umgekehrt. Invasion zerstört die Flotte mit dem Schiff',
      'Fünf neue Rivalen-Stationen in den Kernsystemen: leichte (0,6 bis 0,8) bis sehr starke Ziele. Rivalen außerhalb der Stationsreichweite sind am Handy eingeklappt, Tippflächen mindestens 40 px',
    ],
  },
  {
    version: '0.9.99',
    date: '2026-12-11',
    changes: [
      'Raumschlachten sehen jetzt nach Fraktion aus: Piraten, Brut, Konzern, Verheerer und Spieler haben eigene Silhouetten (Anbauten, Stacheln, Panzerplatten) und Farben. Die Rivalen (Nachtfalken, Graue Lanzen, Orion-Syndikat) haben eigene Farbschemata',
      'Die Stufe sieht man am Schiff: mehr Geschütztürme und Seitenpods, hohe Stufen mit Leuchtlinie. Gleiche Schiffe haben kleine Varianten',
      'Mehr Gefecht: Mündungsfeuer, Schildflackern, Einschlagfunken, Rauch und Feuer an beschädigten Schiffen, zerbrechende Wracks mit Trümmern, Druckwelle und Wackeln beim Kreuzer-Abschuss',
      'Stationsangriffe und Belagerungen zeigen die Station als Kulisse mit feuernden Geschützen, bei Verlust brennt sie. Belagerungen erscheinen jetzt mit Replay in der Kriegschronik',
      'Die Kernmutter-Szene nutzt die echten Figuren: dein Trupp feuert, die Kernmutter wankt, ihr Magma erlischt, die Brut kippt mit ihr um',
    ],
  },
  {
    version: '0.9.98',
    date: '2026-12-11',
    changes: [
      'Kurze Pixelszenen für große Momente: Gebiet erobert (Fahne steigt), Gebiet verloren, Stationsangriff abgewehrt oder Station getroffen, Kernmutter besiegt, Galaxie wächst oder schrumpft, neues Fahrzeug, Kreuzer in Dienst',
      'Jede Szene läuft beim ersten Mal immer, danach höchstens alle 20 Minuten (sonst nur das Banner). Tippen oder Überspringen schließt sie, der Cutscene-Schalter in den Optionen gilt auch hier',
    ],
  },
  {
    version: '0.9.97',
    date: '2026-12-11',
    changes: [
      'Neue Erfolgs-Banner: Kurze Meldung mit Symbol und Klang bei Erfolgen, neuem Gebiet/Planet, Fahrzeug, Forschung, Relikt, Basis-Überfall, Eroberung/Verlust im Krieg, Stationsangriff, neuem Kreuzer und Galaxie-Wachstum',
      'Ein Banner zugleich, Tippen schließt es, nichts blockiert das Spiel. Während Szenen, Berichten und nach Offline-Zeit erscheinen keine',
    ],
  },
  {
    version: '0.9.96',
    date: '2026-12-11',
    changes: [
      'Die Galaxie wächst mit den Spielern: Pro Spieler gibt es ungefähr ein Randsystem (mindestens 3, höchstens 12), dazu bis zu 12 Startwelten. Neue Systeme erscheinen beim Saisonwechsel, im Saisonrückblick steht, welche',
      'Schrumpfen nur über die Story: Gehen über eine ganze Saison weniger Spieler mit, reißt der nächste Sternbruch die überzähligen, verwaisten Randsysteme aus der Karte. Kern, Heimatsysteme und Systeme mit Stationen anderer Piloten bleiben',
      'Alte Spielstände behalten ihre Karte; verschwundene Systeme werden sauber aufgelöst (Station und Standort zurück in die Heimat). Die Spielerzahl kommt aus einer austauschbaren Quelle, später aus Firebase',
    ],
  },
  {
    version: '0.9.95',
    date: '2026-12-11',
    changes: [
      'Die Kernfresser haben eigene Gegner: Kernlarve, Kernbohrer, Glutspeier, Schwerkraftpanzer und der Boss Kernmutter Ysh. Schwarzer Panzer mit Magmarissen, eigene Köpfe, Waffen und Palette im Figurensystem',
      'Neuer Kampfstil: Bohrbisse, Magmaspeier, Schwerkraftsog (Panzerung, Durchschlag hilft) und die Singularität der Kernmutter, die man unterbrechen muss',
      'Sternbruch-Wellen bestehen jetzt aus Kernfressern; auf Kollapskern-Welten siehst du, wer dort haust (zugeklappt, Handy bleibt übersichtlich)',
      'Die Bilanz der Vorsaison bestimmt, wie viele Planeten ein Sternbruch zerreißt: überrannt 3, gehalten 2, zurückgeschlagen 1. Der Rückblick nennt die weiteren Brüche',
    ],
  },
  {
    version: '0.9.94',
    date: '2026-12-11',
    changes: [
      'Das Lager lebt bei Überfällen: Angreifer laufen durch das Tor an, deine Wachen schießen von ihren Posten, bei Niederlage glüht das Lager rot. Die Animation läuft direkt in der Lager-Szene (Feldlager, Außenposten, Festung)',
      'Raumstation im Lager: Anflug-Warnung mit blinkendem Rand und näherkommenden Schiffen, dann eine kurze Raumschlacht an der Station. Beschädigte Station raucht und funkt; ist die Station zerstört, treibt ihr Wrack im Orbit (Neubau in der Werft)',
      'Am Lager-Tab gibt es bei Anflug oder Schaden einen Knopf direkt zur Abwehr/Reparatur',
    ],
  },
  {
    version: '0.9.93',
    date: '2026-12-11',
    changes: [
      'Die Galaxie ist viel größer: 13 neue Systeme (5 im Kern, 8 am Rand zwischen den Startwelten) mit 39 Planeten und 8 Monden, alle auf der einen gemeinsamen Karte. Namen, Planetentypen, Boni und Gebiete werden fest aus Seeds erzeugt, für alle Spieler gleich; Farbton je Planet leicht verschieden',
      'Neue Zwischenstufen (1,5 bis 4,5): Für kleine Flotten und Kreuzer gibt es jetzt viele mittlere Ziele statt nur leicht oder sehr schwer. 22 neue Sprungpunkte, jedes System hat eigene Boni',
      'Galaxiekarte am Handy ist jetzt verschiebbar und startet bei deinem Heimatsystem. Alte Spielstände bekommen die neuen Welten automatisch',
    ],
  },
  {
    version: '0.9.92',
    date: '2026-12-11',
    changes: [
      'Neu: die Annalen der Galaxie, das Story-Archiv. Alle Jahre der Galaxie an einem Ort (Saison-Fenster oder Optionen): je Verheerung Anführer, Ausgang, deine Gefallenen und Ehrentitel. Jeder Eintrag ist als Zwischensequenz erneut abspielbar',
      'Ehrentitel statt Ranglisten: Wer bei einer Verheerung deutlich herausragt, steht mit einem Namen in der Chronik, zum Beispiel Schildmarschall (Anführer der Verteidigung), Hüter der Bastion, Zahlmeister der Front, Auge der Galaxie oder Wolf der Sektoren (überproportional viele Kompanien angegriffen). Ohne klaren Vorsprung wird kein Titel vergeben. Heute mit Stellvertreter-Kompanien, später mit echten Spielern',
    ],
  },
  {
    version: '0.9.91',
    date: '2026-12-11',
    changes: [
      'Einführung für Flotte und Krieg: Beim Freischalten von Raumschiff, Galaxiekrieg, Station, Kreuzer und Stationsangriffen erscheint eine kurze Karte mit 2–3 Schritten. Der passende Knopf leuchtet, alles ist überspringbar und in den Optionen (🎓) erneut aufrufbar',
      'Angriffe auf deine eigene Station: Vor allem Spieler (heute noch Stellvertreter), gelegentlich Raubflotten und in den Vorboten die Invasion greifen an. Du bekommst eine Anflugwarnung (auch als Benachrichtigung in der APK) und kannst Alarm geben. Freie Kreuzer im Dock verteidigen mit Stationswache und Türmen. Fair: nur wenn deine Abwehr mindestens 70 % ihrer Kraft hat, höchstens zwei Angriffe am Tag, Schonfrist danach. Bei Niederlage wird geplündert und die Station ist 4 h beschädigt (Sofort-Reparatur im Lager), nichts geht endgültig verloren. Replays in der Kriegschronik',
    ],
  },
  {
    version: '0.9.89',
    date: '2026-12-11',
    changes: [
      'Invasions-Neustart: Überlebende fallen auf Level 15 (Bunkerplätze 50), und der Wiederaufbau-Bonus aus dem Saisonbeitrag ist kleiner. Das Tempo nach der Invasion kommt noch stärker aus Dauerfortschritt (Kommando, Forschung, gespielte Saisons). Aktive Veteranen sind danach etwa 1 bis 1,5 Std. durch den Startplaneten, wer selten spielt deutlich länger',
    ],
  },
  {
    version: '0.9.88',
    date: '2026-12-11',
    changes: [
      'Handy, zweite Runde: In „Werft & Flotte“ springen die Chips ⚔️ Kreuzer und 🏴 Rivalen direkt zum Abschnitt (bleiben beim Scrollen oben). Der Kriegsbericht hat unten eine feste Leiste mit großem „Verstanden“. Die Kopfkarte auf der Karte ist kompakter (Überdehnungs-Warnung kurz, Umschalter in einer Zeile)',
    ],
  },
  {
    version: '0.9.87',
    date: '2026-12-11',
    changes: [
      'Handy-Feinschliff: Alle Tippflächen im Hochformat sind jetzt mindestens ~40 px hoch (Aufwerten-Knöpfe, Chips, ×1/×10/Max, Sheet-Schließen, Lager-Stufen, Karten-Breadcrumbs, Optionen). Die winzigen Boni-Symbole im Kampf haben eine größere Tippzone. Gleiche Kampfmeldungen werden zusammengefasst („Team besiegt. Rückzug! ×6“)',
    ],
  },
  {
    version: '0.9.86',
    date: '2026-12-11',
    changes: [
      'Koordinierte Flottenangriffe: In „Werft & Flotte“ stehen jetzt Rivalen-Stationen (stellvertretend für andere Spieler). Wähle mindestens zwei Kreuzer und greife gemeinsam an. Vorher siehst du Boni (Koordinierter Schlag, Mischverband, Nachschub, Siegesmoral) und Mali (Stationsabwehr, Alarmbereitschaft, Fernflug, gedrückte Moral), die Siegchance und die Beute. Fairness: 70-%-Regel, Underdog-Schutz, PvP-Deckel. Besiegte Stationen liegen 12 h als Wrack',
      'Stationen, Wracks und Rivalen-Flotten sind auf der Galaxie- und Systemkarte sichtbar (🛰️ Station, 🏴 Rivale, 🔩 Wrack, 🛡️ stationierte Kreuzer). Die zerstörte eigene Station bleibt als Wrack an ihrer Position, bis du sie neu baust (am Wrack, wenn dir dort noch ein Planet gehört)',
      'Verlorene Raumschlacht: Der Kreuzer landet trotzdem (Bodenkraft −15 %). Scheitert auch die Landung, zieht er sich mit Verlusten zur Station zurück (Rückflug 5 Min. plus Anreise, Begleitschiffe in Reparatur). Auch ein gescheiterter Stationsangriff endet im Rückflug',
    ],
  },
  {
    version: '0.9.85',
    date: '2026-12-11',
    changes: [
      'Kriegsbericht „Während du weg warst“: Kommst du zurück, zeigt dir ein Bericht, welche Gebiete oder Tore verloren gingen, was abgewehrt wurde, welche Orbitalschlachten liefen, wie die betroffenen Planeten jetzt besetzt sind, welche Herrschaftsboni fehlen und welche Flotten noch im Anflug sind',
      'Replays: Jeder Kampf im Bericht hat einen ▶ Replay. Raumschlachten spielen die echte Szene mit den beteiligten Schiffen ab, Bodengefechte zeigen den Verlauf der Garnison gegen den Angreifer. Auch später in der Kriegschronik (Karte → Krieg → 🧾 Bericht) abrufbar. Neue Kampfarten tragen sich über eine Liste in chronicle.js ein',
    ],
  },
  {
    version: '0.9.84',
    date: '2026-12-11',
    changes: [
      'Eigene Startplaneten: Jeder neue Spieler landet auf einem eigenen Heimatplaneten mit eigenem Heimatsystem an einer anderen Stelle am Rand der Galaxiekarte (8 Startwelten, zufällig gezogen, bleibt über Invasionen). Kampagne und Gegner sind für alle gleich. Bestehende Spielstände bleiben auf Kepler-7',
      'Invasions-Neustart: Das Wiederaufbau-Tempo (Credits nach der Invasion) kommt jetzt hauptsächlich aus Dauerfortschritt: gespielte Saisons und die neue Forschung „Wiederaufbaukorps“. Der Beitrag der Saison zählt nur noch wenig, der Startplanet selbst wird nicht einfacher',
    ],
  },
  {
    version: '0.9.83',
    date: '2026-12-11',
    changes: [
      'Verteidigungsflotten: Auf jedem besetzten Planeten kannst du einen Kreuzer stationieren (Werft & Flotte → Kreuzer → „Auf … stationieren“). Greift eine KI-Flotte den Planeten an, kämpft deine Verteidigungsflotte vor der Landung im Orbit: Siegt sie, kommen die Angreifer nur mit 55 % an, die Garnison am Boden bekommt +10 %. Stationierte Kreuzer fliegen keine Angriffe, bis du sie zurück ins Dock holst. Verliert du den Planeten, endet die Stellung',
      'Nach der Invasion: Die Station wird nicht mehr nur beschädigt, sondern ganz zerstört und muss neu gebaut werden wie vorher, aber günstiger und begrenzt: Neubau zu 60 % des Preises, Ausbau bis zur früheren Stufe zum halben Preis, darüber voller Preis. Schiffe und Kreuzer wie bisher zum halben Preis. Neue Zwischensequenz für den Neubau',
    ],
  },
  {
    version: '0.9.82',
    date: '2026-12-11',
    changes: [
      'Galaxie-Ergebnis: „Zurückgeschlagen“ braucht jetzt eine starke Saison (900 Punkte für Gehalten, 1500 für Zurückgeschlagen statt 500/950). Der Reset kommt immer, das Ergebnis bestimmt Überlebende und Belohnungen, und die Story erzählt künftig auch knappe Saisons',
      'Story: Der Sieg-Text erwähnt die Verluste trotz Sieg, der Einstiegstext für neue Kompanien nennt den aktuellen Gegner, der Lagebericht sagt, wenn deine Garnisonen die Landung verhindert haben',
      'Spielleiter: Neue Arten dürfen die Bastion höchstens bis 0,8 Punkte/Std. ändern (mit Schwerpunkt das Doppelte des Grundwerts)',
    ],
  },
  {
    version: '0.9.81',
    date: '2026-12-11',
    changes: [
      'Fix Saisonende: Wer über das Ende der Saison hinweg offline war, bekommt die Bastion-Punkte bis zum Schluss noch gutgeschrieben, bevor das Ereignis abgerechnet wird (vorher gingen die Stunden seit dem letzten Öffnen verloren)',
      'Story: Namen der Ereignisse stehen jetzt grammatisch richtig im Text („Nach dem Sternbruch …“, „Die Linien gegen die Große Stille …“), Lagebericht und Chronik ebenso',
      'Fix Spielleiter: Eine neu erschaffene Art kommt erst ab ihrer Saison in die Zufallsauswahl und ändert nie mehr laufende oder vergangene Ereignisse',
    ],
  },
  {
    version: '0.9.80',
    date: '2026-12-11',
    changes: [
      'Raumschlachten: Jeder Kreuzer führt eine eigene Flotte aus Begleitschiffen (Jäger, Bomber, Zerstörer, Fregatten) mit Konterring 🛩️ › 💣 › 🚀 › 🛡️ › 🛩️, Bomber treffen auch Kreuzer. Schiffe haben Stufen und lassen sich aufrüsten, ein höherer Kreuzer hat mehr Plätze (Werft & Flotte → Kreuzer → Flotte)',
      'Vor jeder Kreuzer-Landung kämpft die Flotte gegen die Orbitalwache des Planeten. Sieg: Feuerunterstützung bis +25 % und der Orbit bleibt 30 Min. geräumt (Abwehr am Boden 90 %, auch für das Flaggschiff). Niederlage: Landung abgebrochen, Schiffe kurz in Reparatur (oder sofort gegen Credits)',
      'Freie Kreuzer im Stationssystem fangen anfliegende Angriffe ab, abgefangene Angriffe kommen nur mit 70 % an. Jede Schlacht lässt sich als Pixel-Szene abspielen',
      'Karte: Flotten sind mit Stufe sichtbar (🚢 deine, 🛸 Orbitalwachen, 🚨 im Anflug), auf der Galaxie- und der Systemkarte; die Planetenkarte zeigt Zusammensetzung der Wache. Im Spielerkampf zählen Schiffsstufen über 8 nur halb',
    ],
  },
  {
    version: '0.9.79',
    date: '2026-12-11',
    changes: [
      'Raumschiff: Nach ganz Kepler-7 baust du in der Werft (Lager → Werft & Flotte) dein Flaggschiff „Vorhut“. Erst damit fliegst du nach Hyperion und ziehst in den Galaxiekrieg. Der Weiter-Knopf baut es auf Wunsch direkt',
      'Raumstation „Bastion“: deutlich teurer, baubar sobald dir im Krieg ein ganzer Planet gehört. Sie koordiniert Kreuzer mit eigener 3er-Crew, die parallel zum Flaggschiff angreifen (Knopf 🛰️ am Gebiet), im Stationssystem und hinter offenen Sprungpunkten. Garnisonen im Stationssystem +15 %, kein Anflug-Aufschlag',
      'Station ausbauen (Stufe 2 und 3) bringt mehr Docks für Kreuzer. Jeder Kreuzer bringt Quartiere für seine Crew mit, „Crew trainieren“ bringt sie mit einem Knopf auf Einsatzniveau. Station verlegen kostet das Dreifache des Stationspreises und dauert 8 Stunden',
      'Invasion: Flaggschiff und Kreuzer werden zerstört (Neubau nach Bauplan zum halben Preis), die Station bleibt beschädigt im Heimatsystem und muss repariert werden. Neue Zwischensequenzen für Ausbau und Reparatur',
      'Fix: Wer in Zone 1 eines Gebiets immer wieder verliert, zieht sich jetzt ins vorige Gebiet zurück statt ohne Einnahmen festzuhängen. Die Festung auf Kepler-7 bleibt beim Flug nach Hyperion erhalten',
    ],
  },
  {
    version: '0.9.78',
    date: '2026-12-10',
    changes: [
      'Bollwerk: Ein ganz gehaltenes System (Systembonus aktiv) hilft jetzt auch gegen die Invasion: je System +5 % Siegchance bei Wellen und +25 % Bastion-Punkte (höchstens 2 Systeme), dazu 1 Überlebender mehr (mindestens die Hälfte fällt weiterhin)',
      'Kettenreaktion beim Sternbruch: In der Invasion bricht der bedrohte Planet ein und reißt sein System mit. Der Planet fällt ganz an den Gegner, jeder andere Planet im System verliert ein Gebiet von dir (das HQ fällt ohne Mehrheit), Garnisonen dort kämpfen erschüttert (−30 %), und der Systembonus samt Bollwerk ist bis Saisonende weg. Ab den Vorboten warnt die Karte',
    ],
  },
  {
    version: '0.9.77',
    date: '2026-12-10',
    changes: [
      'Funkstille: Jede Saison beginnt mit 2 Tagen Ruhe. Die Sprungnetze werden wiederhergestellt, niemand verlässt sein Heimatsystem, Spieler können sich nicht angreifen. Die Story erzählt erst danach, wie die letzte Saison ausging',
      'Die Arten des Saison-Ereignisses kommen jetzt in zufälliger Folge (für alle gleich, nie zweimal hintereinander). Kehrt eine Art wieder, trägt sie einen eigenen Namen (z. B. „Die Brutnacht“, „Der Aschenwinter“), und jede Saison hat einen Anführer der Gegner',
      'Spielleiter: Anleitung docs/spielleiter.md für einen KI-Lauf (von Hand, geplant oder in Antigravity), der die Weltgeschichte aus den Online-Daten fortschreibt, die nächste Art wählt und neue Arten erschaffen kann (mit Sicherheitsgrenzen)',
    ],
  },
  {
    version: '0.9.76',
    date: '2026-12-10',
    changes: [
      'Sternbruch bekommt Animationen: Der Planet bebt, Risse glühen, dann zerbirst er, und aus dem Staub wächst eine neue Welt',
      'Langes Ende jeder Invasion: In den letzten 12 Stunden läuft eine Zwischensequenz mit eigener Geschichte je Art (Crew fällt, Basen gehen verloren, dann Übergang ins neue Jahr). Abschaltbar in den Optionen, überspringbar',
    ],
  },
  {
    version: '0.9.75',
    date: '2026-12-10',
    changes: [
      'Mehr Zwischensequenzen, aber nur bei seltenen Momenten und je einmal: Lager-Ausbau (Außenposten, Festung, später Raumschiff und Station), erste Relikt-Funde (erster, epischer, legendärer) und der erste epische Rekrut',
    ],
  },
  {
    version: '0.9.74',
    date: '2026-12-10',
    changes: [
      'Planetentypen: Jeder Planet ist jetzt eine Wüsten-, Lava-, Eis-, Dschungel-, Ozean-, Industrie- oder Kristallwelt oder ein Gasriese mit Ringen (Myrr). Jeder Typ hat eine Eigenheit im Krieg, z. B. Gasriese: längerer Anflug, aber +50 % Beute und +20 % Bonus; Eiswelt: Verteidiger +15 %',
      'Monde: Fünf Monde mit je einem Gebiet und eigenem kleinen Bonus. Wer einen Mond hält, hat Orbitalhoheit: Der Mutterplanet wehrt sich nur mit 80 %, die eigene Garnison dort hält 15 % besser. Monde zählen nicht zur Überdehnung',
      'Neue Invasions-Art „Der Sternbruch“: Die Kernfresser zerreißen einen Planeten (Trümmergürtel oder Kollapskern mit viel Beute), aus einer Staubwolke entsteht eine junge Welt, frühere Trümmer verdichten sich zu neuen Planeten. Die Karte ändert sich für alle gleich; welcher Planet bebt, zeigt die Karte ab den Vorboten',
    ],
  },
  {
    version: '0.9.73',
    date: '2026-12-10',
    changes: [
      'Neuer Tab Lager: Dein Lager als große Pixelansicht, die mit dem Fortschritt wächst (Feldlager, Außenposten, Festung; Raumschiff und Raumstation als Vorschau). Wachen und Fahrzeuge stehen sichtbar im Lager. Gebäude antippen: Kommando (Missionen), Wache, Hangar, Labor (Forschung), Aufträge',
    ],
  },
  {
    version: '0.9.72',
    date: '2026-12-10',
    changes: [
      'Anflugwarnung: Feindliche Flotten fliegen jetzt 4 bis 8 Minuten an (Aufklärung verlängert die Vorwarnzeit). Du siehst Ziel und Countdown im Krieg-Tab und bekommst in der APK eine Meldung. Mit „Alarm“ bekommt die Garnison +30 %, und du kannst sie vor der Ankunft noch umbauen. Ist das Ziel bis dahin weg, dreht die Flotte ab',
      'Reisezeit: Ein Angriff in ein neues System braucht 2 Minuten Anflug extra (zählt als „Anflug“ in der Operationsleiste); im eigenen System entfällt sie',
    ],
  },
  {
    version: '0.9.71',
    date: '2026-12-10',
    changes: [
      'Zwischensequenzen: Kurze Pixelszenen mit Text zu Story-Momenten (Spielstart, Vorboten und Ausbruch je Art des Ereignisses, Ausgang der Vorsaison, erster Boss, erster Planet). Tippen für weiter, jederzeit überspringbar, in den Optionen abschaltbar oder erneut ansehbar',
    ],
  },
  {
    version: '0.9.70',
    date: '2026-12-10',
    changes: [
      'Systembonus: Wer in einem System alle Planeten besetzt (HQ und Gebietsmehrheit), bekommt einen eigenen Bonus je System (Heimatwerften, Handelsroute, Lebensnetz, Rüstungsring). Sichtbar auf Galaxie- und Systemkarte; ein Stern markiert gehaltene Systeme',
      'Fairness: Kampfanteile des Systembonus zählen im Spielerkampf nicht, im Rest gilt weiter der Deckel von +50 % Schaden und Leben',
    ],
  },
  {
    version: '0.9.69',
    date: '2026-12-10',
    changes: [
      'Invasion: Beitragsstufen bei 300/600/950 Punkten, Galaxie-Stufen bei 500/950, Bastion bringt 0,6 Punkte pro Figur und Stunde. Wer nur die Bastion besetzt, erreicht Stufe 1, Gelegenheitsspieler Stufe 2, aktive Spieler Stufe 3',
      'Basis-Überfälle sind stärker (Festung am meisten): Bei einer Niederlage geht mehr verloren, nämlich 70 % abholbereiter Missionsbeute und 2 % der Credits',
      'Jagdbike: jeder 5. Abschuss bringt 50 % mehr Credits (vorher doppelt). Kanonenboot: Flieger +12 % Schaden (vorher +25 %)',
    ],
  },
  {
    version: '0.9.68',
    date: '2026-12-10',
    changes: [
      'Späteinsteiger holen auf: Das Kriegsarchiv schenkt Neuen (und allen, die weniger verdient haben) einen Sockel an Kommandopunkten, der mit jeder Saison wächst; Leih-Ausbilder geben jeder Klasse einen Ausbilder-Sockel',
      'Frontzulage: Wer später einsteigt, bekommt 14 Tage lang mehr Credits (+25 % je verpasster Saison, höchstens +100 %, läuft aus)',
      'Schonfrist: Wer weniger als 10 Tage vor der Verheerung kam, bekommt das volle Überlebens-Kontingent, die Überlebenden behalten ihr Level. Wer erst während des Ereignisses einsteigt, braucht anteilig weniger Beitragspunkte',
      'Im Kampf gegen andere Spieler zählen ewige Boni nur gedeckelt (Kommando, Forschung und Relikte zusammen höchstens +25 %, höchstens 3 Ausbilder je Klasse)',
    ],
  },
  {
    version: '0.9.67',
    date: '2026-12-10',
    changes: [
      'Story und Chronik: Die Galaxie hat eine Zeitrechnung (Saison 1 = Jahr 412 NZ, „nach dem Zusammenbruch“). Jede Saisonphase erzählt ein Kapitel, die Rückeroberung erzählt, wie die letzte Saison ausging (überrannt, gehalten, zurückgeschlagen)',
      'Fünf Arten des Saison-Ereignisses mit eigenem Gegner und eigener Regel: Verheerung, Glutsturm (Bastion zählt mehr), Große Stille (Funkdienst zählt dreifach), Wiederkehr (Gefallene kehren zurück, Spenden zählen mehr) und Treibjagd (härtere Wellen, mehr Punkte). Bei Wiederholung heißt es „Die Zweite …“',
      'Chronik der Galaxie im Saison-Fenster mit Lagebericht; neue Spieler erfahren, welches Jahr ist und wie lange die letzte Verheerung her ist. Gelber Punkt am Saison-Chip bei neuem Kapitel',
    ],
  },
  {
    version: '0.9.66',
    date: '2026-12-10',
    changes: [
      'Invasions-Abwehr: Pro Tag zählen höchstens 12 Wellen (3 voll, 3 halb, 6 zu einem Viertel), danach „Tageslimit erreicht“. Vorher holte Dauertippen alle Stufen in etwa 2 Stunden',
      'Nach der Invasion verschwinden gefallene Figuren auch aus den Basis-Wachen',
    ],
  },
  {
    version: '0.9.65',
    date: '2026-12-10',
    changes: [
      '🔬 Neu: Forschung. Acht dauerhafte Projekte (Schaden, Leben, Heilung, Credits, Offline u. a.), ein Projekt gleichzeitig, läuft auch offline und bleibt nach der Invasion. Daten gibt es für Erfolge, Bosse und Tagesaufträge',
      '🏺 Neu: Relikte. Bosse lassen 16 seltene Funde fallen (Sammelbuch, Stufen durch Doppelfunde). Alles im neuen 🔬-Knopf der Crew-Leiste, dort auch die Erfolge',
      '🏆 Mehr Erfolge (10 Zähler, bis 40 Stufen): +0,1 % Credits und +0,05 % Schaden je Erfolg, dazu 2 Forschungsdaten',
    ],
  },
  {
    version: '0.9.64',
    date: '2026-12-10',
    changes: [
      'Geführter Einstieg: Nach Kampf, Upgrade, Anwerben und Sturmbefehl weisen die Hinweise jetzt auch auf den ersten Tagesauftrag und den Hangar hin',
    ],
  },
  {
    version: '0.9.63',
    date: '2026-12-10',
    changes: [
      'Android-APK: Benachrichtigungen, wenn eine Basis-Mission fertig ist oder die Basis überfallen wird (in den Optionen abschaltbar). Braucht die neue APK, im Browser ändert sich nichts',
    ],
  },
  {
    version: '0.9.62',
    date: '2026-12-10',
    changes: [
      'Ton: kurze Effekte (Upgrade, Anwerben, Sturmbefehl, Boss, Abholen, Boss-Sieg) und ruhige Hintergrundmusik, alles selbst erzeugt. In den Optionen getrennt schaltbar (Effekte an, Musik aus)',
    ],
  },
  {
    version: '0.9.61',
    date: '2026-12-10',
    changes: [
      'Willkommen zurück: Nach längerer Pause lässt sich die Offline-Beute einmal alle 12 Std. mit ✨ verdoppeln',
      'Optionen: Zahlen-Schreibweise wählbar (1,2M, 1,2e6 oder voll ausgeschrieben); die Kaufmenge ×1/×10/×100/Max im Crew-Tab bleibt gespeichert',
    ],
  },
  {
    version: '0.9.60',
    date: '2026-12-10',
    changes: [
      'Die APK aktualisiert sich selbst (OTA): Sie sucht beim Start und alle 30 Minuten nach einem neuen Stand und lädt ihn im Hintergrund. Neu geladen wird erst auf Tipp bei „Update bereit“. In den Optionen gibt es „Nach Updates suchen“',
    ],
  },
  {
    version: '0.9.59',
    date: '2026-12-10',
    changes: [
      'Drei weitere Fahrzeuge mit eigener Mechanik: 🏍️ Jagdbike (jeder 5. Abschuss bringt doppelte Credits), ☄️ Schwebe-Artillerie (unter halbem Teamleben Deckungsfeuer, −30 % Schaden), 🛰️ Drohnenträger (Köderdrohne fängt alle 6 s einen Treffer ab)',
      'Neue Basis-Missionen: Kopfgeldjagd (2 zusätzliche Anwerbungen), Feuerleitung (nächste Niederlage ohne Rückzugszeit), Logistikflug (andere Missionen 2 Std. schneller)',
      'Fraktions-Lackierung: Alle Läufer, Gleiter und Panzer tragen die Farben der häufigsten Fraktion im Trupp (Legion, Androiden, Xeno, Piraten, Orden, Helix)',
    ],
  },
  {
    version: '0.9.58',
    date: '2026-12-10',
    changes: [
      'Android: Workflow für eine signierte Release-APK mit festem Schlüssel (nur von Hand, braucht die Repo-Secrets). Die Web-App ist unverändert',
    ],
  },
  {
    version: '0.9.57',
    date: '2026-12-10',
    changes: [
      'Vier neue Fahrzeuge, jedes mit eigener Mechanik: 🦏 Stampfer (vierbeiniger Kolossläufer, Stampfschlag lässt Gegner taumeln), 🔆 Prisma-Panzer (Dauerstrahl bündelt sich auf demselben Gegner), 🧨 Minenraupe (Kettenfahrzeug, Minenfeld unter jedem neuen Gegner), 🛩️ Landungsschiff (Truppen-Kanonenschiff, Landungswelle zu jedem Boss, +1 Bodenplatz)',
      'Neue Basis-Missionen: Stellungsbau (nächster Überfall schwächer), Zielübung (Besatzung steigt eine Stufe auf), Pionierkonvoi (nächstes Fahrzeug-Upgrade günstiger), Anwerbeflug (zusätzliche Markt-Wechsel)',
      'Alle Fahrzeuge groß und animiert in der Kampfszene; Hangar sortiert nach Boden und Luft, Missionswahl bricht am Handy um',
    ],
  },
  {
    version: '0.9.56',
    date: '2026-12-10',
    changes: [
      'Basis: Wachen lassen sich jetzt schon im Feldlager einteilen (📌 fest eingeteilt, 🛡️ hält automatisch Wache, 💤 Reserve). Eingeteilte Wachen verteidigen zuerst und werden nicht für Missionen vorgeschlagen',
    ],
  },
  {
    version: '0.9.55',
    date: '2026-12-10',
    changes: [
      'Das Saison-Ereignis gibt es nur in den letzten 7 Tagen der Saison: 23 Tage normaler Krieg, 4 Tage Vorboten mit Abwehr, 3 Tage Invasion. In der Invasion sind keine Kämpfe zwischen Spielern mehr möglich',
    ],
  },
  {
    version: '0.9.54',
    date: '2026-12-10',
    changes: [
      'Die Weltkarte ist jetzt ein runder, drehbarer Planet: mit dem Finger wischen, Gebiet antippen dreht es in die Mitte',
      'Auf dem Globus: Gebietsgrenzen, Befreiungsstand, 🚩 gehaltene Gebiete, Gebietsbosse und deine Basis (⛺ Feldlager, 🏗️ Außenposten, 🏰 Festung)',
      'Kriegsplaneten zeigen ebenfalls einen Globus: Besitzer jedes Gebiets, Hauptquartier und Verheerer-Nester',
      'Basis jetzt auch auf Gebietskarte (an der Landezone) und Sonnensystem-Karte sichtbar',
    ],
  },
  {
    version: '0.9.53',
    date: '2026-12-10',
    changes: [
      'Das Saison-Ereignis ist nicht mehr von Anfang an da: 20 Tage normaler Krieg, dann 7 Tage Vorboten (Gegner taucht auf, Abwehr beginnt) und 3 Tage Invasion',
      'Vor den Vorboten zeigt das Saison-Sheet nur die Saison, danach Ereignis, Erwartete Verluste und Bunker',
    ],
  },
  {
    version: '0.9.52',
    date: '2026-12-10',
    changes: [
      'Neue Läufer: echte zweibeinige Panzer mit Gelenkbeinen und Schrittzyklus (Kampfläufer, Sturmläufer, Belagerungsläufer), eigenes Design statt hochskalierter Kämpfer',
      'Der Truppentransporter ist jetzt ein schwebender Gleiter: neigt sich beim Fahren, Schubflamme, Repulsor-Pads, patrouilliert leicht',
      'Vier neue Fahrzeug-Varianten mit je eigener Mechanik: Späh-Gleiter (Gegner erscheinen 30 % schneller), Bunker-Transporter (+1 Bodenplatz, Rüstung), Sturmläufer (Hinterhalt: +80 % Schaden in den ersten 3 s je Gegner), Belagerungsläufer (Mörserschuss alle 9 s)',
    ],
  },
  {
    version: '0.9.51',
    date: '2026-12-10',
    changes: [
      'Basis in der Kampfszene: Feldlager, Außenposten und Festung als feste Gebäude hinter dem Trupp. Überfälle laufen als Animation: Angreifer rennen auf die verschanzten Verteidiger zu, die Verteidiger schießen vom Wall, bei Niederlage glüht die Basis',
      'Planetenbasis: Auf deinem Planeten steht jetzt eine feste Basis. Feldlager zu Beginn, Außenposten nach Gebiet 1, die große Festung erst, wenn alle Gebiete des Planeten erobert sind (Chip ⛺/🏗️/🏰 in der Crew-Leiste)',
      'Missionen ersetzen die Expeditionen: Aufklärung zu Fuß, Versorgungsfahrt (Transporter, bis 3 Figuren), Vorstoß (Läufer, schwächt den nächsten Gebietsboss), Rettungseinsatz (Sanitätsgleiter, bringt eine seltene oder epische Figur) und Luftschlag (Kanonenboot, 12 Std. keine Überfälle). Fahrzeug-Level macht Missionen kürzer. Höchstens 2 Credit-Missionen gleichzeitig, die weiteren Plätze (Außenposten 3, Festung 4) sind für Sondermissionen',
      'Überfälle ab dem Außenposten: Alle 4 Std. greifen Gegner die Basis an. Wer nicht im Trupp, in einer Garnison oder auf Mission ist, verschanzt sich und verteidigt. Angreifer müssen anlaufen und stehen dabei unter Beschuss (Festung: längster Anlauf). Abgewehrt gibt Beute, verloren plündert die Hälfte der nicht abgeholten Missionsbeute',
      'Das Sheet zeigt, wie stark die Basis verteidigt bleibt, wenn eine Crew losfährt. Fährt der eingesetzte Wagen los, fehlt er dem Trupp bis zur Rückkehr',
    ],
  },
  {
    version: '0.9.50',
    date: '2026-12-10',
    changes: [
      'Die Brut-Gegner erscheinen in den Abwehr-Wellen: Das Saison-Sheet zeigt vor und nach jeder Welle die Aufstellung (Brutlinge, Sporenwerfer, Wüter, Panzerträger, alle sechs Wellen der Nestkönig)',
      'Android-Hülle (Capacitor) mit zwei schlichten Homescreen-Widgets: Lauf (Gebiet, Zone, Kader) und Krieg (Planeten und Gebiete). Die APK entsteht per GitHub Actions, die Web-App ist unverändert',
    ],
  },
  {
    version: '0.9.49',
    date: '2026-12-10',
    changes: [
      'Neue Grafiken fürs Saison-Event: Brut des Schwarms (5 Gegner im Figuren-Rig, Boss Nestkönig), Pixel-Symbole für Nest, Ehrenmal, Bunker und Emblem, Nest-Markierung auf der Systemkarte, Banner im Saison-Sheet',
      'Absturzmeldungen: Abstürze und Fehler werden anonym an Sentry gemeldet (keine Spielstände, keine Konto- oder Personendaten), damit sie schneller behoben werden. Bei einem Absturz erscheint statt eines leeren Bildschirms ein Hinweis mit „Neu laden“',
    ],
  },
  {
    version: '0.9.48',
    date: '2026-12-10',
    changes: [
      'Fahrzeuge sind jetzt große Maschinen: doppelt so groß wie die Figuren, fahren oder laufen im Hintergrund der Kampfszene, das Team steht davor',
      'Gebietswechsel mit Fahrzeug: die alte Szene schiebt sich weg, das Fahrzeug rollt staubend in die neue Szene und das Team steigt aus',
      'Test-Modus: Button Fahrzeug-Ankunft zeigen',
    ],
  },
  {
    version: '0.9.47',
    date: '2026-12-10',
    changes: [
      'Saison-Ereignis ausgebaut: etwa ein Monat pro Saison (16 Tage Rückeroberung, 10 Tage Vorboten, 4 Tage Invasion). Name von Ereignis und Gegner im Spiel sind pro Saison einstellbar (Platzhalter: „Die Verheerung“)',
      'Abwehr in den Vorboten und in der Invasion: Wellen bekämpfen (auf deinen Trupp zugeschnitten, 3 volle pro Tag), Bastion besetzen (Punkte pro Stunde, auch offline), Nachschub spenden (Wurzel, Tagesdeckel), täglicher Funkdienst. Beitragsstufen senken die Verluste',
      'Nester der Gegner werden jeden Tag schwächer. Belohnungen nach der Invasion: Titel, Banner, Trophäe, Kommandopunkte, Rückblick',
      'Jede Saison lässt sich über SEASON_PLAN anpassen, die Telemetrie meldet Beteiligung und Verluste pro Saison (Auswertung im Analyse-Skript). Test-Modus: +1 Tag',
    ],
  },
  {
    version: '0.9.46',
    date: '2026-12-10',
    changes: [
      'Kampfszene im Hochformat nicht mehr gestaucht: Figuren haben wieder Platz wie im Querformat',
    ],
  },
  {
    version: '0.9.45',
    date: '2026-12-10',
    changes: [
      'In den Optionen steht jetzt die OTA-Nummer (Version + Build-Kennung + Zeit) des geladenen Web-Stands',
      'Grundstein für Homescreen-Widgets (Lauf-Fortschritt, Stand des Galaxiekriegs): Datenschnittstelle fertig, die Android-Widgets selbst folgen mit der APK',
    ],
  },
  {
    version: '0.9.44',
    date: '2026-12-10',
    changes: [
      'Die Invasion kommt: Saisons mit festem Plan (4 Wochen Rückeroberung, 2 Wochen Vorboten, 1 Woche Invasion). Am Ende fällt mindestens die Hälfte der Crew, wer mehr hat verliert mehr',
      'Überlebende: höchstens 4 plus Beitrag und Galaxie-Ergebnis (bis 9), Bunkerplätze zählen dazu, der Kommandant überlebt immer. Level-Deckel für alle gleich, Fahrzeuge zerstört (Baupläne bleiben, Neubau 25 %), Kampagne befallen außer Kepler-7 Gebiet 1',
      'Neue Saison: Karte aus Invasions-Nestern und KI, Wiederaufbau-Bonus auf Credits, Ehrenmal der Gefallenen, Ausbilder ab Level 25',
      'Neuer Chip in der Kopfzeile mit Saisonphase, Erwarteten Verlusten und Bunkerwahl. Im Test-Modus: Phase springen, Invasion jetzt auslösen, Beitrag setzen',
      'Spielstand-Version 5: bisheriger Fortschritt bleibt, es geht nichts verloren. Behoben: Laden aus der Cloud schlug fehl (fehlende Funktion)',
      'Kriegsbeute und Maut wachsen mit dem Fortschritt (10 Kills der vordersten Zone, je Planetenstufe verdoppelt) statt an einer festen frühen Boss-Belohnung zu hängen: die Maut kostet jetzt grob 2 bis 7 % des Einkommens einer Operation',
    ],
  },
  {
    version: '0.9.42',
    date: '2026-12-10',
    changes: [
      'Expeditionen sind ein Zusatzeinkommen, kein Ersatz für den Trupp: Hochstufige Bankfiguren brachten bis zu 73 % des Trupp-Einkommens, jetzt höchstens etwa ein Drittel',
      'Der Level-Bonus einer Expedition steigt nur bis Level 100, die Grundbelohnung ist halbiert',
    ],
  },
  {
    version: '0.9.41',
    date: '2026-12-10',
    changes: [
      'Auto-Upgrade ist jetzt schon nach den ersten zwei Gebietsbossen frei (statt erst über das Kommando) und hat einen Schalter 🤖 in der Crew-Leiste',
    ],
  },
  {
    version: '0.9.40',
    date: '2026-12-10',
    changes: [
      'Offline-Einkommen stimmt jetzt: Wer die App schließt, verdient 75 % des Online-Einkommens (vorher nur ca. 60 %, weil die Offline-Simulation zu grob rechnete)',
      'Das hilft vor allem Gelegenheits- und Idle-Spielern, ca. 25 % mehr Credits für die Zeit, in der du nicht spielst',
    ],
  },
  {
    version: '0.9.39',
    date: '2026-12-10',
    changes: [
      'Fehler behoben: Bei Ruckeln oder wieder aktivem Tab (lange Ticks) ging bis zu 35 % Einkommen verloren; das Spiel rechnet lange Schritte jetzt in kleinen Teilschritten',
      'Fehler behoben: Stellte man die Geräteuhr zurück, zeigte die Expedition negativen Fortschritt',
      'Playtest Runde 5: Proben für Zeitdehnung, Auto-Upgrade, Expeditionen, Doppel-Abholungen; neue Bots Gelegenheitsspieler mit Auto-Upgrade und Chaos im Endspiel',
    ],
  },
  {
    version: '0.9.38',
    date: '2026-12-10',
    changes: [
      'Galaxiekrieg: 24-h-Vergeltungsrecht. Wer ein Gebiet an einen Spieler verliert, darf genau dieses Gebiet 24 Stunden lang auch dann zurückfordern, wenn der Gegner schwächer ist (Underdog-Bonus des Verteidigers bleibt)',
    ],
  },
  {
    version: '0.9.37',
    date: '2026-12-10',
    changes: [
      'Anonyme Spieldaten (freiwillig, nur online): einmalige Nachfrage und Schalter in den Optionen, hilft Engpässe im Spiel zu finden',
    ],
  },
  {
    version: '0.9.36',
    date: '2026-12-10',
    changes: [
      'Balancing: Levelkurve leicht angepasst, damit Meilensteine, Erfolge und Aufträge die Spielzeit nicht verkürzen (aktiv ca. 8-9 h bis Kepler-7)',
    ],
  },
  {
    version: '0.9.35',
    date: '2026-12-10',
    changes: [
      'Statistik-Fenster in den Optionen: Spielzeit, Gegner, Bosse, Zonen, Crew, Veteranen und Rekord-Credits mit Symbolen',
    ],
  },
  {
    version: '0.9.34',
    date: '2026-12-10',
    changes: [
      'Zwei neue Fraktionen: Aschenorden (Kriegermönche mit Glutklingen, Synergie Klingentanz: ausweichen und zurückschlagen) und Helix-Konzern (Elite-Konzernsöldner, Synergie Zielrechner: kritische Treffer, die Panzerung durchschlagen)',
      'Fraktionsring mit sechs Fraktionen: Legion > Xeno > Helix > Androiden > Piraten > Orden > Legion',
    ],
  },
  {
    version: '0.9.33',
    date: '2026-12-10',
    changes: [
      'Fraktionen sehen jetzt unverwechselbar aus: Legion mit Kammhelm und Messing, Androiden mit Leuchtbalken und Antenne, Xeno mit Schädelkamm und Chitin, Piraten mit Kopftuch und Atemmaske',
      'Steckbriefe mit Rang, Spruch, Rolle, Stärken und Schwächen (inkl. Konter im Krieg) und Hintergrund zum Aufklappen',
      'Neue Rekruten tragen Namen passend zu ihrer Fraktion',
    ],
  },
  {
    version: '0.9.32',
    date: '2026-12-10',
    changes: [
      'Gelber Hinweispunkt an den Tabs: Crew (Auftrag oder Expedition abholbar) und Markt (Anwerbung möglich)',
    ],
  },
  {
    version: '0.9.31',
    date: '2026-12-10',
    changes: [
      'Auto-Team: der ✨-Knopf in der Crew-Leiste stellt den Trupp mit einem Tipp neu auf (füllt freie Plätze, tauscht Bankfiguren ein, vor einem Boss zählt die Boss-Aussicht)',
    ],
  },
  {
    version: '0.9.30',
    date: '2026-12-10',
    changes: [
      'Willkommen-zurück-Fenster sagt, wenn das Offline-Limit erreicht war',
    ],
  },
  {
    version: '0.9.29',
    date: '2026-12-10',
    changes: [
      'Willkommen-zurück-Fenster erinnert an abholbare Tagesaufträge und zurückgekehrte Expeditionen',
    ],
  },
  {
    version: '0.9.28',
    date: '2026-12-10',
    changes: [
      'Handy-Leistung: Crew, Markt, Karte und Optionen zeichnen nur noch alle 0,5 s oder sofort nach einer Aktion neu, der Kampf läuft weiter live. Kampfszene am Handy mit 30 Bildern/s, Leuchtknöpfe ohne Neuzeichnen',
    ],
  },
  {
    version: '0.9.27',
    date: '2026-12-10',
    changes: [
      'Boss-Zermürbung stärker: jede verlorene Bossschlacht kostet den Boss 6 % Leben (max. 70 %) und bis zu 42 % Angriff. Schwächere Teams kommen so sicher durch die Gebietsbosse, ohne dass starke Teams etwas merken',
    ],
  },
  {
    version: '0.9.26',
    date: '2026-12-10',
    changes: [
      'Aufträge und Erfolge liegen jetzt hinter einem Knopf 📅 in der Crew-Leiste (Fenster), statt den Crew-Tab zu füllen. Erfolge zeigen nur das jeweils nächste Ziel',
    ],
  },
  {
    version: '0.9.25',
    date: '2026-12-10',
    changes: [
      'Kommando-Skill Auto-Upgrade (⭐ 4 Punkte): ein kleiner Schalter im Kommando-Tab gibt Credits über einer Rücklage von 20 % automatisch ins günstigste Teammitglied',
    ],
  },
  {
    version: '0.9.24',
    date: '2026-12-10',
    changes: [
      'Expeditionen: Figuren auf der Bank (nicht im Trupp) schickst du für 1, 4 oder 8 Stunden los. Zwei Plätze, läuft auch offline, Belohnung in Credits (Crew-Tab)',
    ],
  },
  {
    version: '0.9.23',
    date: '2026-12-10',
    changes: [
      'Zeitdehnung: neues Kommando-Upgrade (6 / 14 Skillpunkte) schaltet Kampf-Tempo x2 und x4 frei, umschaltbar im Kampf-Tab (⏩). Galaxiekrieg, Sturmbefehl, Versorgungsabwürfe und Offline-Fortschritt laufen unverändert in echter Zeit',
    ],
  },
  {
    version: '0.9.22',
    date: '2026-12-10',
    changes: [
      'Erfolge (Crew-Tab): 25 Ziele für Abschüsse, Bosse, Zonen, Level, Sturmbefehle, Abwürfe, Rekruten und Tagesaufträge',
      'Jeder Erfolg gibt +0,1 % Credits dauerhaft (höchstens +4 %)',
    ],
  },
  {
    version: '0.9.21',
    date: '2026-12-10',
    changes: [
      'Einstiegshilfe: in den ersten Minuten zeigt ein Hinweis den nächsten sinnvollen Schritt (Upgrade, Anwerben, Sturmbefehl). Mit ✕ dauerhaft ausblendbar',
    ],
  },
  {
    version: '0.9.20',
    date: '2026-12-10',
    changes: [
      'Versorgungsabwürfe: alle paar Minuten landet eine Kiste, antippen (25 s Zeit) gibt Credits. Nur bei aktivem Spiel, offline entstehen keine',
    ],
  },
  {
    version: '0.9.19',
    date: '2026-12-10',
    changes: [
      'Tagesaufträge: jeden Tag drei neue Aufgaben (Gegner, Zonen, Boss, Level, Sturmbefehl, Rekruten) im Crew-Tab',
      'Jeder erledigte Auftrag gibt Credits und einen kleinen Dauerbonus (+0,5 % Credits, höchstens +20 %)',
    ],
  },
  {
    version: '0.9.18',
    date: '2026-12-10',
    changes: [
      'Weniger Akkuverbrauch: im Hintergrund wird nicht mehr gerendert, Oberfläche aktualisiert sich etwas seltener',
    ],
  },
  {
    version: '0.9.17',
    date: '2026-12-09',
    changes: [
      'Level-Meilensteine: bei Level 25, 50 und 100 verdoppelt sich der Schaden einer Figur',
      'Steckbrief zeigt den nächsten Meilenstein; Levelkurve angepasst, damit die Spielzeit gleich bleibt',
    ],
  },
  {
    version: '0.9.16',
    date: '2026-12-09',
    changes: [
      'Online-Spielstand: Anmeldung mit Google oder als Gast unter Optionen',
      'Spielstand wird online gesichert, auf Handy und PC derselbe Fortschritt',
      'Beim ersten Anmelden wird der bisherige Stand übernommen, bei zwei Ständen kannst du wählen',
      'Gastkonto lässt sich später mit Google verknüpfen, ohne Fortschritt zu verlieren',
    ],
  },
  {
    version: '0.9.15',
    date: '2026-12-09',
    changes: [
      'Kriegskämpfe sind jetzt echte Gefechte: Teamwerte, Konter, Synergien und Fahrzeuge zählen wie im Planetenkampf',
      'Jede Fraktion hat ihren Kampfstil (Rostklingen: Salven und Sturmangriff, Schwarm: Säure und Gift, Eisenkonzern: Raketen, Panzerung und Orbitalschlag). Die Planetenkarte zeigt ihn an',
      'Ein passend aufgestellter Trupp gewinnt deutlich öfter als ein gleich starker ohne Konter. Garnisonen verteidigen mit denselben Regeln',
      'Maut durch fremde Tore: jetzt die Hälfte der Beute pro Operation (vorher kaum spürbar)',
    ],
  },
  {
    version: '0.9.14',
    date: '2026-12-09',
    changes: [
      'Handy: neuer Tab Kampf mit großer Szene; in den anderen Tabs nur ein schmaler Kampfstreifen oben',
      'Crew und Markt als Kacheln mit Porträt, Stufe und Preis; Details, Team und Entlassen im Steckbrief auf Tippen',
      'Synergien, Hangar und Synergie-Übersicht als kleine Knöpfe mit Fenster statt langer Listen',
      'Optionen kompakt, Changelog zeigt nur die neueste Version',
    ],
  },
  {
    version: '0.9.13',
    date: '2026-12-09',
    changes: [
      'Neu: Spielstand exportieren und importieren (Optionen > Spielstand). Der Code lässt sich sichern oder auf ein anderes Gerät mitnehmen',
      'Große Zahlen: nach T (Billionen) geht es mit Qa, Qi, Sx … weiter statt mit „2400T“, ganz große Werte in e-Schreibweise',
    ],
  },
  {
    version: '0.9.12',
    date: '2026-12-09',
    changes: [
      'Kriegsdoktrin: Piraten, Androiden und Xeno bekommen im Galaxiekrieg einen Ausgleich, weil ihre Boni teils Beute statt Kampfkraft bringen. Im Bot-Test gewinnen jetzt alle Fraktionen etwa gleich oft (vorher Piraten 22 %, Legion 71 %)',
      'Sturmsoldaten-Spam abgeschwächt: Techniker-Geschütze und Bollwerke stoppen Sturmangriffe stärker, ein gemischter Trupp ist wieder überlegen',
    ],
  },
  {
    version: '0.9.11',
    date: '2026-12-09',
    changes: [
      'Bonus-Effekte weich und in voller Auflösung statt grober Pixel: Schild, Barriere-Blasen, Strahlen, Ranken, Banner, Fadenkreuz',
      'Überlappungen aufgeräumt: Symbole über dem Kopf in einer festen Leiste (max. 3), Bodenglühen teilt sich ein Band, Gegner-Markierungen an getrennten Plätzen',
      'Viele Boni gleichzeitig: Dauer-Effekte werden automatisch zurückhaltender, Barriere-Blasen unter dem großen Schild leiser',
      'Neue Kampf-Ereignisse sichtbar: Barriere-Treffer, Barriere gebrochen, Sturmangriff',
    ],
  },
  {
    version: '0.9.10',
    date: '2026-12-09',
    changes: [
      'Gefechtsvorteile im Galaxiekrieg: Fraktionen schlagen sich im Ring (Legion > Xeno > Androiden > Piraten > Legion), bis ±20 %',
      'Klassen kontern sich gegenseitig: Scharfschützen durchschlagen Bollwerke, Soldaten überrennen Scharfschützen, Bollwerke halten Soldaten auf, Jäger erwischen Techniker, bis ±35 %',
      'Reines Bollwerk-Spam oder eine andere Monokultur hat immer einen klaren Konter, und ein gemischtes Team hält gegen jede Monokultur mit',
      'Die Planetenkarte zeigt deinen Vorteil gegen jede Fraktion samt Grund, auch Garnisonen profitieren davon',
    ],
  },
  {
    version: '0.9.9',
    date: '2026-12-09',
    changes: [
      'Galaxiekrieg: Jeder Planet hat ein 🏛️ Hauptquartier. Angreifbar erst, wenn du die Mehrheit der Gebiete hältst, und doppelt so stark verteidigt',
      'Wer das HQ hält, besitzt den Planeten. Der Bonus kommt zur Hälfte vom HQ, der Rest anteilig pro Gebiet (auch ohne HQ gibt es schon Teilboni)',
      'Siegchance weicher: gleich stark = 50 %, deutlich stärker = fast sicher. Kein Würfelpech mehr bei knappen Kämpfen',
      'Tor-Kontrolle: Wer ein Sprungtor baut, freikämpft oder besetzt, reist frei. Alle anderen zahlen Maut (10 % der Torkosten) und brauchen 50 % länger',
      'Fremde Tore kannst du besetzen. Die Fraktionen besetzen deine Tore, wenn ihnen ein Endplanet gehört und dort keine starke Garnison steht. Tore am Heimatplaneten bleiben immer deins',
    ],
  },
  {
    version: '0.9.8',
    date: '2026-12-09',
    changes: [
      'Jeder Bonus wirkt jetzt anders, keine zwei tun mehr dasselbe',
      'Schildgenerator: Barriere-Kuppel schluckt Schaden und lädt nach einer Pause auf. Abfangdrohne holt Geschosse aus Salven',
      'Androiden: Reaktivpanzer wirft Treffer auf den Gegner zurück. Schildwall halbiert Ladeangriffe',
      'Sanitäter-Synergie: Notfall-Stim lässt das Team einen tödlichen Treffer überleben. Jäger-Synergie: Exekution angeschlagener Gegner',
      'Anführer: Sturmangriff zu Beginn jedes Bosskampfs. Überladung: großer Schuss alle 6 s. Sabotage: Gegner holen langsamer aus',
      'Scharfschützen: Bosse taumeln doppelt so lange. Soldaten: stärker gegen normale Gegner. Flieger: mehr Unterbrechung. Gemischter Trupp: stärkere Konter',
      'Händlerkontakte (früher Plünderer): Markt billiger und eine Neuauswahl mehr. Kopfgeld: nur noch Boss-Credits',
      'Fahrzeuge: Kampfläufer durchschlägt Panzerung und deckt gegen Flächenschläge, Sanitätsgleiter verkürzt den Rückzug, Kanonenboot stärkt Flieger',
    ],
  },
  {
    version: '0.9.7',
    date: '2026-12-09',
    changes: [
      'Gebietsbosse sind keine Grind-Wand mehr: Vor dem Boss musste man in späten Gebieten bis zu 1,5 Std. farmen, jetzt meist unter 15 Min.',
      'Bosse haben weniger Leben und Angriff (10x statt 20x Leben, 2,5x statt 3,6x Angriff), spätere Gebiete etwas weniger',
      'Konter bleiben entscheidend: Ein passendes Team schlägt den ersten Boss schon mit Level 3, reine Feuerkraft braucht Level 9',
    ],
  },
  {
    version: '0.9.6',
    date: '2026-12-09',
    changes: [
      'Jeder Bonus hat einen eigenen, deutlichen Effekt in der Szene: Bollwerk-Schild, Kriegsbanner der Legion, Stahlnetz der Androiden, Xeno-Ranken, Lazarett-Kreuz mit Heilwelle, Fadenkreuz, Jagdmarken, Werkstatt-Funken, Jäger-Überflug mit Bomben, Formationsabzeichen',
      'Eigenschaften an der Figur: Barriere-Blasen (zerspringen bei 0), Schirm der Schilddrohne, Blitze und gelbe Schüsse bei Überladung, Laservisier, Panzerplatten, Wimpel und Stern, Münzmagnet, Steckbrief über dem Boss, EMP-Blitze, Drohnenschüsse und Heilstrahlen',
      'Ereignisse aus dem Kampf sichtbar: abgefangene Geschosse, Überladungsschuss, Reaktivpanzer, Notfall-Stim, Exekution',
    ],
  },
  {
    version: '0.9.5',
    date: '2026-12-09',
    changes: [
      'Neu: ⚡ Sturmbefehl unter der Kampfszene. 90 Sekunden lang +30 % Schaden und +50 % Credits gegen normale Gegner, danach 90 Sekunden Abklingzeit',
      'Der Sturmbefehl wirkt nur in Kämpfen auf den Planeten, nicht bei Bossen und nicht im Galaxiekrieg',
      'Offline gibt es jetzt 75 % der Credits. Wer aktiv spielt, kommt etwa doppelt so schnell voran',
      'Upgrades steigen um 10 % pro Level (vorher 9,5 %), damit die Zielkurve für aktive Spieler gleich bleibt (Kepler-7 ~9 Std.)',
      'Zermürbung: Jede verlorene Bossschlacht kostet den Gebietsboss dauerhaft 4 % Leben (bis −40 %). So bleibt niemand ewig vor einem Boss hängen',
    ],
  },
  {
    version: '0.9.4',
    date: '2026-12-09',
    changes: [
      'Galaxiekrieg nachbalanciert nach Bot-Test: Planeten höherer Stufe sind deutlich stärker besetzt (x5 pro Stufe statt x2,5), Stufe 3 eher an Tag 2 als nach wenigen Stunden',
      'Operationen dauern länger: 4 Minuten pro Planetenstufe (Stufe 5: 20 Minuten)',
      'Prestige: Aufgeben bringt erst nach 6 Std. Haltezeit Punkte, wer denselben Planeten innerhalb von 7 Tagen erneut aufgibt, bekommt jeweils die Hälfte (keine Aufgeben-Zurückerobern-Schleife)',
      'Blockaden an Sprungpunkten sind härter, Sprungtore dafür halb so teuer: Bauen lohnt sich jetzt als Alternative zum Freikämpfen',
    ],
  },
  {
    version: '0.9.3',
    date: '2026-12-09',
    changes: [
      'Planet aufgeben: Team-Leben bleibt im neuen Maximum, wenn ein Leben-Bonus wegfällt',
      'Intern: Playtest-Bots nutzen jetzt auch Prestige (Ruhestand, Planet aufgeben) und Sprungpunkte, Fairness-Tabelle mit Underdog-Bonus und Zielsperre',
    ],
  },
  {
    version: '0.9.2',
    date: '2026-12-09',
    changes: [
      'Schild neu: leuchtender Viertelkreis von oben links bis vor das vorderste Teammitglied, mit Lichtreflex und Trefferwelle',
      'Schadensboni als warmes Glühen mit Funken unter den Füßen statt Streifen',
      'Herrschafts- und Kommandoboni aus dem Galaxiekrieg erscheinen in der Bonus-Leiste und als Effekte im Kampf',
    ],
  },
  {
    version: '0.9.1',
    date: '2026-12-09',
    changes: [
      'Auto-Weiter kann dich nicht mehr festsetzen: Verliert dein Team 3-mal hintereinander ohne Abschuss, zieht es sich eine Zone zurück, farmt dort und versucht es nach 15 Abschüssen erneut (auch offline)',
      'Team-Leben springt nach gewonnenen oder verlorenen Planeten im Krieg nicht mehr kurz über das Maximum',
      'Intern: automatischer Playtest mit vier Bot-Spielern (npm run playtest), findet Hänger, kaputte Spielstände und Balancing-Ausreißer',
    ],
  },
  {
    version: '0.9.0',
    date: '2026-12-09',
    changes: [
      'Der Galaxiekrieg ist jetzt Teil der Karte: Galaxien > Nova-Galaxie (Systeme und Sprungpunkte) > System > Planet. Der eigene Krieg-Tab entfällt',
      'Du startest im Nova-System. Glutwelt und Eisrand sind dort umkämpft, nur Kepler-7 ist nie angreifbar',
      'Angreifen kannst du nur Nachbarplaneten von Planeten, auf denen du schon Fuß gefasst hast',
      'Ins nächste System kommst du über Sprungpunkte: Sprungtor bauen (Credits) oder Blockade freikämpfen. Du musst dafür nicht alle Planeten des Systems besitzen',
      'Dein Heimatsystem ist abgegrenzt, bis du den Sprungpunkt öffnest. Danach können Feinde hinein',
      'Schutz bei großem Kraftunterschied: Underdog-Bonus für deine Garnison (bis +100 %), weniger Beute gegen viel schwächere Ziele',
      'Fairness: KI greift nie stärker an als deine eigene Teamstärke, und dein letztes Gebiet nimmt dir niemand',
      'Test-Modus: Glutwelt erobern, alle Sprungpunkte öffnen',
    ],
  },
  {
    version: '0.8.1',
    date: '2026-12-09',
    changes: [
      'Neues Balancing für Kepler-7: keine Upgrade-Wand mehr in Gebiet 3. Zielkurve aktiv: Gebiet 1 ~25 Min., 2 ~45 Min., 3 ~1,5 Std., 4 ~2,5 Std., 5 ~4,5 Std.',
      'Gegner werden pro Zone um 15 % stärker, jedes neue Gebiet macht einen zusätzlichen Sprung',
      'Upgrades: Grundpreis höher, dafür steigen die Kosten nur noch um 9,5 % pro Level (vorher 25 %)',
      'Anwerbungen, Neuauswahl und Luftfahrzeuge kosten im späteren Spiel mehr, damit Credits nie wertlos werden',
      'Bosse bleiben Taktik-Prüfungen: Mit passenden Kontern klappt es meist beim ersten Versuch, reine Feuerkraft braucht einige Level mehr',
      'Hinweis: In alten Spielständen sind Gegner ab Gebiet 2 stärker. Falls es hakt, ein paar Zonen zurück und farmen',
    ],
  },
  {
    version: '0.8.0',
    date: '2026-12-09',
    changes: [
      'Neuer Tab Krieg: Nach ganz Kepler-7 ziehst du in den Orion-Grenzsektor mit 8 Planeten, die drei KI-Fraktionen halten',
      'Operationen: Dein Einsatzteam greift einzelne Gebiete an. Die Siegchance steht am Knopf, Beute gibt es pro erobertem Gebiet',
      'Komplett eroberte Planeten geben Herrschaftsboni (z. B. Credits, Schaden, Marktrabatt). Jeder weitere Planet zählt etwas weniger',
      'Fraktionen greifen deine Gebiete an (höchstens 4-mal am Tag). Garnisonen aus deinem Kader verteidigen, verlorene Gebiete schwächen den Bonus',
      'Überdehnung: Mehr Planeten als dein Kommandolimit schwächen die Garnisonen',
      'Prestige ohne Reset: Planet aufgeben (eine Fraktion übernimmt ihn befestigt) oder Veteran ab Level 25 in den Ruhestand schicken. Beides gibt Skillpunkte',
      'Kommando-Baum mit 8 dauerhaften Skills. Ausbilder im Ruhestand stärken ihre Klasse',
      'Test-Modus: Krieg freischalten, Skillpunkte, Operation sofort fertig, KI-Angriff auslösen, Planeten erobern, Haltezeit',
    ],
  },
  {
    version: '0.7.8',
    date: '2026-12-09',
    changes: [
      'Fehler behoben: Nach dem Entlassen konnte man oft niemanden mehr anheuern, weil das Kontingent der Runde schon verbraucht war. Entlassen gibt jetzt eine Anwerbung zurück',
      'Der Anheuern-Knopf sagt, was fehlt: Kader voll, Kontingent leer oder schon rekrutiert',
    ],
  },
  {
    version: '0.7.7',
    date: '2026-12-09',
    changes: [
      'Boni sind im Kampf sichtbar: Schildkuppel über dem Team (Bollwerk, Schildgenerator, Schilddrohne, Stahlverbund), glühender Boden bei Schadensboni, grüne Pluszeichen bei Heilung und Regeneration, Goldfunken bei Beuteboni',
      'Zielerfassung auf Bossen, Sabotage-Funken am Gegner, Stern über dem Anführer, Blitze bei Überladung, Panzerplatten bei Panzerhaut',
      'Bonus-Leiste oben links in der Kampfszene: zeigt alle aktiven Eigenschaften, Synergien, Fraktions- und Fahrzeugboni; antippen erklärt den Bonus',
    ],
  },
  {
    version: '0.7.6',
    date: '2026-12-09',
    changes: [
      'Handy hochkant aufgeräumt: Kampfszene bleibt oben fest sichtbar, darunter scrollt nur der Inhalt des Tabs',
      'Nichts liegt mehr über der Tab-Leiste; Ort, Welle und Teamwerte sind auf je eine Zeile verdichtet',
      'Ein großer Haupt-Knopf unter der Szene (Boss angreifen oder Weiter ins nächste Gebiet), daneben kleine Knöpfe für Boss-Aufklärung und Kampflog',
      'Boss-Aufklärung und Kampflog öffnen sich am Handy als Fenster von unten; die neueste Log-Zeile läuft in der Szene mit',
      'Am PC (quer) bleibt alles nebeneinander sichtbar wie bisher',
    ],
  },
  {
    version: '0.7.5',
    date: '2026-12-09',
    changes: [
      'Nach dem Gebietsboss gibt es einen großen Weiter-Knopf: Bodenfahrzeug holen und direkt ins nächste Gebiet',
      'Fehlt das Geld fürs Fahrzeug, zeigt der Knopf, wie viele Credits noch fehlen',
      'Mit Fahrzeug und Auto-Weiter geht es nach dem Bosssieg automatisch ins nächste Gebiet',
      'Boss-Aufklärung verschwindet nach der Eroberung, erneut herausfordern ist nur noch ein kleiner Knopf',
    ],
  },
  {
    version: '0.7.4',
    date: '2026-12-09',
    changes: [
      'Test-Modus zum Ausprobieren: mit ?dev=1 in der Adresse (oder 7x auf die Versionsnummer tippen) erscheint unten links ein 🛠-Knopf',
      'Cheats: Credits (+1 Mio, +1 Mrd, unendlich), Spielgeschwindigkeit x2 bis x50, direkt in jede Zone springen, alles freischalten, Boss sofort',
      'Außerdem: Crew-Level, Fahrzeuge, Kaderplätze, Markt gratis neu würfeln, Offline-Zeit simulieren, Spielstand exportieren/importieren',
      'Im normalen Spiel unsichtbar; ?dev=0 schaltet den Test-Modus wieder aus',
    ],
  },
  {
    version: '0.7.3',
    date: '2026-12-09',
    changes: [
      'Neue Einsatzkarte statt Menü: Galaxien, Sonnensystem, Weltkarte und Gebietskarte',
      'Gebietskarte: taktische Karte mit Raster, Höhenlinien, Frontlinien je Abschnitt, Marschroute, Landezone und Boss-Festung, Nebel über unerkundeten Zonen',
      'Einsatzbericht je Zone: Gegner, Bedrohung für deinen Trupp, Beute und Wellen, Trupp direkt verlegen',
      'Weltkarte: Planet als Kugel aus Sektoren, Gebiete färben sich mit der Befreiung von Rot zu Blau',
      'Sonnensystem: Planeten kreisen auf Umlaufbahnen um ihren Stern, dazu Asteroidengürtel und unerforschte Welten; Hyperion bleibt gesperrt, bis Kepler-7 erobert ist',
      'Galaxienkarte als oberste Ebene: weitere Galaxien sind sichtbar, aber erst später mit Hyperantrieb erreichbar',
      'Karte als Vollbild, am PC quer, am Handy hochkant',
    ],
  },
  {
    version: '0.7.2',
    date: '2026-12-09',
    changes: [
      'Gegnerangriffe folgen jetzt genau der Kampflogik: Ausholen, Geschoss und Treffer passen zum echten Schaden',
      'Ladeangriffe mit Warnsymbol, Aufladen und Strahl; Panzer-Schimmer, Taumeln nach Unterbrechung, Säurepfützen und Gift-Tropfen',
      'Rückmeldung im Kampf: Geblockt, Abgeschwächt, Unterbrochen, Ausgewichen',
    ],
  },
  {
    version: '0.7.1',
    date: '2026-12-09',
    changes: [
      'Gegner und Bosse verursachen Schaden nur noch über ihre Angriffe: Erst ausholen, dann Treffer, kein Lebensverlust mehr ohne sichtbaren Angriff',
      'Sechs Angriffsarten mit Kontern: Salven (Schilde), Nahkampf (Bollwerk blockt), Gift (Sanitäter reinigen), Flächenschläge (Flieger weichen aus), Ladeangriffe und Panzerung',
      'Bosse kündigen Ladeangriffe an: Scharfschützen, Saboteure, Fallensteller und Grenadiere können sie unterbrechen, dann taumelt der Boss und nimmt mehr Schaden',
      'Panzerung: Bosse nehmen zeitweise kaum Schaden, außer von Scharfschützen, Kopfgeldjägern und Sabotage',
      'Jeder Gebietsboss hat eine eigene Angriffsfolge; mit passendem Trupp deutlich leichter, mit reiner Feuerkraft schwerer',
      'Boss-Aufklärung in Zone 20: zeigt die Angriffe des Bosses, welche dein Trupp kontert und ob er reicht',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-12-09',
    changes: [
      'Upgrades in Mengen: +1, +10, +100 oder Max',
      'Kaderplätze begrenzt: 8 zu Beginn, +2 für jedes eroberte Gebiet',
      'Rekrutierungsmarkt: 3 Anwerbungen und 3 Neuauswahlen pro Runde, damit man nicht endlos würfelt',
      'Entlassen mit Bestätigung, 30 % der Upgrade-Kosten kommen als Abfindung zurück',
    ],
  },
  {
    version: '0.6.2',
    date: '2026-12-09',
    changes: ['Alle Figuren haben eine Ladepose und einen Spezialangriff; Bosse holen sichtbar aus, bevor sie zuschlagen'],
  },
  {
    version: '0.6.1',
    date: '2026-12-09',
    changes: [
      'Gegner greifen sichtbar an: Ansturm im Nahkampf, Schuss, Salve und Granate im Bogen; Schaden erscheint erst beim Treffer',
      'Bosse wechseln zwischen mehreren Angriffen, laden sichtbar auf, markieren das Ziel am Boden und kündigen den Angriff an',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-12-09',
    changes: [
      'Jedes Gebiet hat jetzt 20 Zonen, in Zone 20 wartet der Gebietsboss',
      'Kepler-7 hat 5 Gebiete: Rostwüste, Kristallebene, Säuresümpfe, Ascheberge, Fabrikruinen',
      'Gegner wechseln alle 5 Zonen und werden stärker, jedes Gebiet hat eigene Gegnertypen',
      'Karte mit Zonen-Raster: Reise in jede eroberte Zone, automatisches Vorrücken abschaltbar',
      'Hangar mit Bodenfahrzeugen nach Gebiet 1; ohne Bodenfahrzeug geht es nicht in weitere Gebiete',
      'Luftfahrzeuge nach Gebiet 3, weitere Planeten erst mit Raumschiffen nach dem ganzen Planeten',
      'Truppentransporter (+1 Bodenplatz), Kampfläufer (Schaden und Panzerung), Sanitätsgleiter (Heilung), Kanonenboot (+1 Luftplatz)',
      'Fahrzeuge aufrüsten bis Level 10, ein Fahrzeug gleichzeitig im Einsatz',
    ],
  },
  {
    version: '0.5.2',
    date: '2026-12-09',
    changes: [
      'Jedes Gebiet hat eigenen Himmel, Landschaft, Boden, Wetter und Gefechtsfarben: Rostwüste, Kristallebene, Säuresümpfe, Ascheberge, Fabrikruinen',
      'Alle 5 Zonen wird es später am Tag, rauchiger und heftiger; Zone 20 bekommt einen roten Bosshimmel',
      '20 neue Gegnerfiguren (4 pro Gebiet) und 5 Gebietsbosse',
    ],
  },
  {
    version: '0.5.1',
    date: '2026-12-09',
    changes: ['Fahrzeuge in der Kampfszene: Truppentransporter, Kampfläufer, Sanitätsgleiter und Kanonenboot fahren, schweben und feuern mit'],
  },
  {
    version: '0.5.0',
    date: '2026-12-09',
    changes: [
      'Rekrutierungsmarkt statt Zufallsrekrutierung: 5 Kandidaten zur Auswahl, gezielt anheuern',
      'Markt erneuert sich alle 10 Minuten, gegen Credits sofort neu auswählbar',
      'Eigenschaften wie Schildgenerator, Überladung, Großwildjäger, Panzerhaut, Anführer, Plünderer',
      'Team-Synergien ab 2 gleichen Fraktionen oder Klassen, dazu Allrounder-Bonus',
      'Crew-Mitglieder außerhalb des Teams können entlassen werden',
      'Alte Spielstände werden übernommen',
      'Steckbrief zeigt Herkunft und Eigenschaften',
      '6 Klassen mit je 2 Unterklassen, neu: Kopfgeldjäger (Jetpack-Jäger, Fallensteller) und Techniker (Geschützbauer, Saboteur)',
      'Einsatztrupp mit 4 Bodenplätzen und 1 Luftplatz für Flieger, Kader bis 20 Figuren',
      'Drohnen (Kampf-, Heil-, Schilddrohne) und Geschütze kämpfen mit, ohne einen Platz zu belegen',
      'Kriegerischer Ton: Fraktionen Terranische Legion, Kriegsandroiden, Xeno-Söldner, Randwelt-Piraten',
      'Neue Synergien: Jagdrudel, Feldwerkstatt, Luftunterstützung, Gemischter Trupp; Fraktionsboni bis 4',
      'Boss Kriegsherr Varok ist zäher und bringt Kopfgeld',
    ],
  },
  {
    version: '0.4.1',
    date: '2026-12-09',
    changes: [
      'Kriegerischer Look: Söldner-Rüstungen mit Gefechtsspuren, rostige Plünderer-Droiden',
      'Schlachtfeld mit Rauchsäulen, Ruinen, Kratern, fernen Explosionen und Leuchtspurfeuer',
      'Schwebende Figuren mit Jetpack, Drohnen-Begleiter und Geschütztürme',
      'Grafik für Kopfgeldjäger, Techniker und alle Unterklassen vorbereitet',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-09',
    changes: [
      'Jede Klasse hat eine eigene Silhouette: breiter Wächter mit Turmschild, schlanke Sanitäterin mit Drohne, große Scharfschützin mit Umhang',
      'Neue frontale Pixel-Porträts für alle Klassen',
      'Steckbrief: Tippe in der Crew-Liste auf ein Porträt',
    ],
  },
  {
    version: '0.3.1',
    date: '2026-12-09',
    changes: ['Figuren mit Licht- und Schattenkanten und farbigen Umrissen', 'Soldat trägt jetzt einen Rucksack'],
  },
  {
    version: '0.3.0',
    date: '2026-12-09',
    changes: [
      'Neues Baukasten-System für Figuren: Kopf, Körper, Rüstung und Waffe auf einem gemeinsamen Skelett',
      'Größere, detailliertere Figuren mit echten Animationen: Laufen, Angriff, Treffer und Umfallen',
      'Neuer Gegner Schrott-Bot läuft herein, der Boss ist ein gehörnter Plünderer',
      'Mündungsfeuer, Laser und Treffer kommen jetzt direkt aus den Waffen',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-09',
    changes: [
      'Neue Pixelart-Kampfszene: deine Crew läuft und kämpft live in der Rostwüste',
      'Eigene Pixelart-Figuren für Soldat, Wächter, Sanitäter, Scharfschütze, Drohne und Boss',
      'Schadenszahlen, Heil-Effekte, Explosionen und Boss-Auftritt mit Bildschirmwackeln',
      'Pixelart-Porträts in der Crew-Liste',
      'Team verschnauft kurz zwischen zwei Gegnern',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-09',
    changes: [
      'Erste spielbare Version von Nova Vanguard',
      'Crew rekrutieren und upgraden, Team mit bis zu 4 Mitgliedern',
      'Kampf in Kepler-7 › Rostwüste › Zone 1 inklusive Boss',
      'Lokaler Spielstand mit bis zu 8 Stunden Offline-Fortschritt',
    ],
  },
];
