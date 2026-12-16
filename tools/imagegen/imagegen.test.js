import { describe, it, expect } from 'vitest';
import { buildJobs, estimate, buildPrompt, checkBudget, jobCost } from './plan-lib.mjs';
import { gameData } from './game-data.mjs';

describe('Bild-Pipeline (ohne Netz)', () => {
  const jobs = buildJobs(gameData());

  it('jede Job-ID ist eindeutig und hat ein gültiges Raster', () => {
    expect(new Set(jobs.map((j) => j.id)).size).toBe(jobs.length);
    for (const j of jobs) {
      expect(j.grid[0] * j.grid[1]).toBeGreaterThan(0);
      if (j.cells) expect(j.cells.length).toBe(j.grid[0] * j.grid[1]);
    }
  });

  it('deckt jede Unterklasse x Herkunft, jeden Gegner und jede Zwischensequenz ab', () => {
    const d = gameData();
    expect(jobs.filter((j) => j.group === 'crew').length).toBe(Object.keys(d.subclasses).length * Object.keys(d.origins).length);
    expect(jobs.filter((j) => j.group === 'gegner').length).toBe(Object.keys(d.enemies).length);
    expect(jobs.filter((j) => j.id.endsWith('-platte')).length).toBe(d.themes.length);
  });

  it('einmal alles erzeugen passt mit Nachbessern ins Skript-Budget', () => {
    const e = estimate(jobs);
    expect(e.withRetryUsd).toBeLessThan(35);
    expect(estimate(jobs, { batch: true }).onceUsd).toBeCloseTo(e.onceUsd / 2, 5);
  });

  it('Ausgabenbremse stoppt je Lauf und gesamt', () => {
    const b = { runUsd: 3, totalUsd: 35 };
    expect(checkBudget([], 2, b).ok).toBe(true);
    expect(checkBudget([], 4, b).ok).toBe(false);
    expect(checkBudget([{ usd: 34 }], 2, b).ok).toBe(false);
  });

  it('Prompt nennt Raster, Freisteller-Farbe und kein Text', () => {
    const crew = jobs.find((j) => j.group === 'crew');
    const p = buildPrompt({ prompt: 'STIL', light: 'LICHT', perspective: 'SICHT' }, crew);
    expect(p).toContain('4 columns x 2 rows');
    expect(p).toContain('#FF00FF');
    expect(p).toContain('No text');
    expect(jobCost(crew)).toBeGreaterThan(0.0336);
  });
});

describe('Fraktions-Stilblätter', async () => {
  const { loadFactions } = await import('./game-data.mjs');
  const { FACTION_FIELDS, buildFactionPrompt, NEUTRAL_STYLE } = await import('./plan-lib.mjs');
  const { ORIGINS } = await import('../../src/game/data.js');
  const factions = loadFactions();

  it('jede Fraktion hat alle Felder und gehört zu einer Herkunft im Spiel', () => {
    expect(factions.length).toBeGreaterThanOrEqual(4);
    for (const f of factions) {
      for (const k of FACTION_FIELDS) expect(f[k], `${f.id}.${k}`).toBeTruthy();
      expect(ORIGINS[f.origin], f.id).toBeTruthy();
      for (const c of Object.values(f.palette)) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('Prompt enthält alle vier Motive und keine Platzhalter', () => {
    for (const f of factions) {
      const p = buildFactionPrompt(NEUTRAL_STYLE, f);
      for (const w of ['infantry unit', 'ground vehicle', 'starship', 'space station', '2 columns x 2 rows']) expect(p).toContain(w);
      expect(p).not.toMatch(/undefined|\[object/);
    }
  });

  it('je Fraktion ein Stilblatt-Auftrag', () => {
    const jobs = buildJobs(gameData()).filter((j) => j.group === 'stilblatt');
    expect(jobs.map((j) => j.faction).sort()).toEqual(factions.map((f) => f.id).sort());
  });
});
