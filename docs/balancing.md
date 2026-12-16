# Balancing-Nachjustierungen

Messung jeweils lokal mit `node tools/playtest/run.js --bots casualAuto,optimizer --seeds 1 --hours 48`.

## 0.9.146 (Befunde aus dem Flotten-Lauf 0.9.143)

| Thema | Vorher | Nachher | Änderung |
|---|---|---|---|
| Bossmauer Kepler-7 / Fabrikruinen (casualAuto, Boss bei 10 % HP) | Boss besiegt bei 27,0 h | 21,5 h | `engine.BOSS_WEAR` step 0,06 -> 0,07, max 0,7 -> 0,8 |
| Optimierer, gleiche Stelle | ca. 3,9 h | 3,6 h | unverändert wirksam, keine Verschiebung der Zielkurve |
| Überfälle verloren | 2 % Credits | 4 % Credits | `base.RAID.steal`; Abwehrchance unverändert (Probe: 18 abgewehrt, 24 verloren in 7 Tagen) |
| 5× Techniker/Scharfschütze/Sturmsoldat gegen gemischten Referenztrupp | +8 % / +6 % / +3 % | keine Befunde mehr | `matchup.MIX_BONUS` 0,09 (je Klasse mehr 2,25 %, ab 5 Klassen voll) |

Hinweis: Die Bossmauer bleibt der Hebel für Gelegenheitsspieler. Weiter senken nur, wenn Idle/Casual-Spieler dauerhaft über 24 h in Kepler-7 hängen; LATE_SCALE (ab Gebiet 5) ist sehr empfindlich und wurde nicht angefasst.
