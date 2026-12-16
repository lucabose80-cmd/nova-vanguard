# Fraktions-Stilblätter

Je Fraktion eine JSON-Datei mit Formensprache, Material, Palette (aus `src/pixel/rig/factionLooks.js`), Erkennungsmerkmal und
Beschreibung von Einheit, Bodenfahrzeug, Raumschiff und Station. Daraus baut `stilblatt.mjs` fertige Prompts.

- Prompts ansehen oder zum Einfügen in Google AI Studio kopieren: `node tools/imagegen/stilblatt.mjs [--style stil2] [legion]`
- Erzeugen über die API (Ausgabenbremse wie immer): `node tools/imagegen/generate.mjs --style stil2 --group stilblatt --live`
- Neue Fraktion: JSON kopieren, alle Felder füllen, `origin` = Schlüssel aus `ORIGINS` in `src/game/data.js`. Der Test prüft die Felder.
- Grundregel (Owner 2026-12-16): Sci-Fi statt Realwelt-Vorbilder. Keine echten Armeen, Marken, Filme oder Spiele im Prompt.
- Nach dem Erzeugen: Stilblatt ansehen, Texte hier anpassen, neu erzeugen. Ein freigegebenes Stilblatt wird später als Referenzbild
  (`styles/<stil>/fraktion-<id>.png`) bei allen Bildern dieser Fraktion mitgeschickt.
