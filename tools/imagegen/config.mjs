// Einstellungen der Bild-Pipeline. Keine Schlüssel hier: der API-Schlüssel kommt nur aus der
// Umgebungsvariable GEMINI_API_KEY (oder GOOGLE_API_KEY) und landet nie im Repo.

// Modell-ID: vor dem ersten echten Lauf in Google AI Studio prüfen und hier eintragen.
// Stand 2026-12-16 laut Preisseiten: 'gemini-nano-banana-3' (Nano Banana 3).
export const MODEL = process.env.IMAGEGEN_MODEL || 'gemini-nano-banana-3';
export const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

// Listenpreise in US-Dollar je Bild (Gemini API, Stand 2026-12-16, ai.google.dev/pricing).
// Batch kostet die Hälfte, liefert aber erst nach Minuten bis Stunden.
export const PRICE_USD = { '1K': 0.0336, '2K': 0.0504, '4K': 0.113 };
export const BATCH_FACTOR = 0.5;
// Referenzbilder werden als Eingabe-Tokens berechnet (rund 1120 Tokens je Bild).
// Der Token-Preis ist eine vorsichtige Annahme, bitte mit der Preisseite abgleichen.
export const REF_TOKENS = 1120;
export const INPUT_USD_PER_MTOK = 2.0;

// Ausgabenbremse im Skript (zusätzlich zum Budget-Alarm in Google Cloud, der nur warnt).
// Werte per Umgebungsvariable überschreibbar.
export const BUDGET = {
  totalUsd: Number(process.env.IMAGEGEN_MAX_TOTAL_USD || 35), // Summe über alle Läufe
  runUsd: Number(process.env.IMAGEGEN_MAX_RUN_USD || 3),      // je Aufruf von generate.mjs
};

// Annahme für die Schätzung: wie oft ein Bild im Schnitt neu erzeugt wird, bis es passt.
export const RETRY_FACTOR = 2;

// Chroma-Hintergrund für Freisteller. Echte Transparenz liefern Bildmodelle nicht zuverlässig,
// daher erzeugen wir auf flachem Magenta und schneiden in slice.py frei.
export const CHROMA = '#FF00FF';
