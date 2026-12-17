# Bild-Pipeline (Nano Banana / Gemini API)

Vorbereitet, noch nicht benutzt. Konzept und Antworten: `docs/bildgenerierung.md`.

| Schritt | Befehl | Kostet |
|---|---|---|
| Menge und Preis anzeigen | `node tools/imagegen/plan.mjs [--batch]` | nichts |
| Prompts ansehen (Probelauf) | `node tools/imagegen/generate.mjs --style stil2 --group crew --limit 3` | nichts |
| Erzeugen | dasselbe mit `--live`, Schlüssel nur als `GEMINI_API_KEY` in der Umgebung (in der Claude-Umgebung stattdessen `NODE_USE_ENV_PROXY=1 … --proxy-key`, sonst geht Node am Proxy vorbei) | ja, mit Bremse |
| Fraktions-Stilblätter (Prompts für AI Studio) | `node tools/imagegen/stilblatt.mjs [--style stil2] [legion]` | nichts |
| Zerschneiden, freistellen, WebP | `python3 tools/imagegen/slice.py [crew/]` | nichts |
| Freigeben ins Spiel | `node tools/imagegen/approve.mjs crew/vanguard-terran` | nichts |

- Solange ein Stil nicht `"freigegeben": true` hat, erzeugt `generate.mjs` nur seine 4 Stilproben.
- Ausgabenbremse: `IMAGEGEN_MAX_RUN_USD` (Standard 3 $) und `IMAGEGEN_MAX_TOTAL_USD` (Standard 35 $), Protokoll in `out/ledger.json`.
- `out/` (Rohbilder, Prüfordner, Protokoll) ist nicht im Repo. Ins Spiel kommt nur `public/art/` nach Freigabe.
- Bilder, die von Hand (z. B. in Antigravity) entstehen, als `out/raw/<job-id>.png` ablegen; `node tools/imagegen/plan.mjs --json` listet alle IDs.
- Stil-Anker: 2-3 freigegebene Bilder als `styles/<stil>/anker-1.png` usw. ablegen; sie gehen bei jedem Auftrag als Referenz mit.
- Fraktions-Stilblätter vor der Stilwahl mit `--style konzept` (neutraler Konzeptblatt-Look). Erster Lauf 2026-12-16: Ergebnisse im Projektordner `nova-vanguard/stilblaetter/`.
- Grafik-Pilot: `NODE_USE_ENV_PROXY=1 node tools/imagegen/pilot.mjs --live --proxy-key --stage 1` (dann `--stage 2`), danach `python3 tools/imagegen/pilot_build.py` (braucht `opencv-python-headless`). Ansehen: `npm run dev`, dann `/pilot.html`.
