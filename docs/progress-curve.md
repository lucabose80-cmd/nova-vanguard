# Zielkurve nach dem Startplaneten (v0.9.107)

Wünsche des Owners (2026-12-11):

1. Man soll stetig Fortschritt spüren. Drei Tage aktive Spielzeit für den zweiten Planeten (Hyperion) sind zu viel.
2. Dauerfortschritt (Prestige/Kommando, Forschung, Relikte, Saisons) macht spürbar schneller und erlaubt mehr:
   nach 1-2 Saisons mit mittlerer Aktivität 2 bis evtl. 3 Systeme komplett.
3. Spieler sind nicht ewig weit voneinander entfernt. Kampf um Systeme ist möglich, aber nie Pflicht: Niemand muss
   um das letzte freie System kämpfen, und wer Spielern ausweicht, wird im Fortschritt nicht behindert.
4. Angriffe auf Spieler lohnen sich (Planeten erbeuten, Beute), Abwehren und Zurückerobern ebenso.

## Spielertypen (Bots in tools/playtest/bots.js)

| Typ | Bot | Online |
|---|---|---|
| aktiv | `optimizer` | dauernd |
| mittel | `casual` | 30 Min. alle 3 h (~4 h am Tag) |
| idle | `idler` | 3 Min. alle 2 h |

## Zielkurve Kampagne (Spielzeit ab Neustart, erste Saison)

| Meilenstein | aktiv | mittel | idle |
|---|---|---|---|
| Kepler-7 fertig | 3-9 h | 12-18 h | 25-35 h |
| Hyperion Gebiet 1 | +2-4 h | +6-12 h | +10-20 h |
| Hyperion fertig | 18-32 h | 2,5-4,5 Tage | 5-8 Tage |
| Hyperion-Gebiete | jedes 1-2,5x so lang wie das vorige, keine Wand | | |

Gemessen (Seed 1, `node tools/playtest/curve.js`), v0.9.107:

| | Kepler-7 | H1 | H2 | H3 | H4 | H5 (fertig) |
|---|---|---|---|---|---|---|
| aktiv | 3,6 h | 5,5 h | 8,7 h | 12,2 h | 18,0 h | 23,9 h |
| mittel | 15,0 h | 24,4 h | 33,4 h | 45,5 h | 60,4 h | 87,1 h |
| idle | 30,8 h | 47,2 h | 69,7 h | 92,3 h | >121 h | (~6-7 Tage) |

Vorher (v0.9.105): aktiv H1 14,3 h, H2 38 h, H3 nach 72 h nicht erreicht; mittel H1 42 h; idle wartete 18 h aufs Raumschiff.

Hebel: `LATE_SCALE` in engine.js (Gegner ab Gebiet 5 je Zone x1,10 statt x1,15, kein Gebietssprung). Sehr
empfindlich: 1,095 -> aktiv 16,5 h, 1,10 -> 24 h, 1,11 -> 33,5 h. Ein einzelner Seed schwankt, Mittel nehmen.
Auto-Upgrade pausiert, solange der nächste Schritt ein Pflichtkauf ist (Raumschiff, Fahrzeug).

## Zielkurve Galaxiekrieg

Kriegsstufen folgen Hyperion: Kampfkraft wächst je Hyperion-Gebiet ~x6, Garnison je Stufe x5. Grob:
Stufe 1-1,5 nach Kepler-7, 2 nach H1, 3 nach H2, 4 nach H3, 5 nach H4 (gemessen mittel, Ende H1-H4: Stufe ok ca. 2,0 / 3,0 / 4,4 / 5,5).

Wie viele Systeme man hält, regelt die **Planetengrenze** (war.planetCap = Kommandolimit + overreach):

| | Kommandolimit | Grenze | heißt |
|---|---|---|---|
| Saison 1, Logistik 0 | 3 | 4 | Heimat (2) + 2 Planeten |
| Saison 1, Logistik 3 (18 Punkte) | 6 | 7 | Heimat + 1 System + Teile vom zweiten |
| Saison 2 (Veteran 1) | 7 | 8 | Heimat + 2 Systeme |
| ab Saison 3 (Veteran 2) | 8 | 9 | Heimat + 2-3 Systeme |

Ziel: mittel in Saison 1 Heimat + 1-2 Systeme, ab Saison 2-3 Heimat + 2-3 Systeme komplett; aktiv erreicht die
Grenze nur schneller (Tage statt Wochen) und tauscht Planeten für Kommandopunkte (Prestige-Schleife: aufgeben,
höherstufigen Planeten nehmen). Veteran = account.veteran (Saisons mit Beitrag), Späteinsteiger holen über das
Kriegsarchiv (Kommandopunkte -> Logistik) auf.

## Platz auf der gemeinsamen Karte

Angebot ohne Heimat: Altsysteme s2-s4 (8 Planeten) + Kern s5-s9 (15) + Randsysteme (3 je System).
Randsysteme je Spieler: `EDGE_PER_PLAYER` 1,5 (galaxySize.js), höchstens 12.
Leitplanke: Bis 8 Spieler reicht das Angebot, auch wenn jeder die volle Grenze (7 Planeten außerhalb der Heimat)
ausreizt (8 Spieler: 59 Planeten für 56). Über 8 Spieler braucht es weitere Blaupausen in galaxyGen.js.
Monde zählen nicht zur Grenze (zusätzliche Außenposten).

## Spielerkampf

Lohnt sich, ist aber keine Pflicht (`WAR.pvp`, war.pvpLoot): Spieler-Gebiet erobern 1,5x KI-Beute desselben
Planeten, zurückerobern (Vergeltungsrecht 24 h) 1,0x, Abwehr 0,5x als Kopfgeld. Planeten wechseln den Besitzer.
PvE allein erreicht alle Ziele oben (Angebot reicht, KI-Stufen folgen der Kampagne).

## Leitplanken-Tests

`src/game/balance.test.js` -> "Zielkurve Hyperion und Galaxiekrieg": Gegnerwachstum je Hyperion-Gebiet x5-x8,
Kepler-7 unverändert, Kriegsstufe je Gebiet +0,8 bis +1,6, Planetengrenze Saison 1/3, Platz bis 8 Spieler,
PvP-Beute-Reihenfolge. Lange Messungen: `node tools/playtest/curve.js --bot optimizer|casual|idler --hours N`
(aktiv 32 h ~3 Min., mittel 120 h ~4 Min.), Saisons: `tools/playtest/world` (Spalten "Systeme max", "Hyperion fertig").

## Frühe Gegnerhärte und Schildkuppel (0.9.115)
- Owner-Test 0.9.105: Heiler + Bollwerk = kein gefühlter Schaden, fast immer Sieg im ersten Versuch. Messung (Bot "Igel"): Heilung war ab Zone 3 das 4-5-fache des Gegner-DPS, die Lebensleiste blieb praktisch bei 100 %.
- Lösung: `engine.trashAtkMult(g)` (SCALE.trashAtk {start 16, rise 3, fade 40}) multipliziert nur den Angriff normaler Gegner: Zone 1-3 sanft, Spitze ab Zone 4 (x16), läuft bis Zone 40 (Gebiet 3) auf 1 aus. Bosse unverändert. Zeiten unverändert (Gebiet 1 ~22 Min., Gesamt Kepler-7 ~11 h), Brute-Bot verliert jetzt 5-10 Kämpfe in der ersten Stunde.
- Ein globaler Faktor (x3-x10) machte Gebiet 5 ~2-3x länger, deshalb das Ausklingen.
- Gebiet 1 in 10 Min. (Owner) ist mit Sturmbefehl, Relikten, Forschung und Aufträgen möglich; der Bot braucht 18-38 Min. Messwerkzeug: `onTick` in simulateRun.
- Schildgenerator: einzelne Kuppel 10 % Team-Leben (BARRIER.soloShare 0,5), volle 20 % mit Schildwall (2 Bollwerke), Summe höchstens 40 % (BARRIER.cap).
