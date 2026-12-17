// Prüft die Ganzfiguren (public/art/h2): jede Figur hat ihre Bilder, sinnvolle Kennpunkte und endliche Posen,
// und jede Unterklasse sowie jeder Gegner der Rostwüste hat eine Figur.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { buildFig, poseFig } from './figur.js';
import { ENEMY_FIG } from './hdScene.js';
import { SUBCLASSES } from '../../game/data.js';

const DIR = new URL('../../../public/art/h2/', import.meta.url);
const meta = JSON.parse(readFileSync(new URL('figuren.json', DIR), 'utf8'));
const figs = Object.keys(meta);
const STATES = ['idle', 'walk', 'attack', 'throw', 'hurt', 'death'];

describe('Neue Grafik: Ganzfiguren', () => {
  it('jede Unterklasse und jeder Rostwüsten-Gegner hat eine Figur', () => {
    for (const s of Object.keys(SUBCLASSES)) expect(figs, s).toContain(s);
    for (const f of Object.values(ENEMY_FIG)) expect(figs, f).toContain(f);
  });

  it.each(figs)('%s: Bilder, Kennpunkte, Posen', (id) => {
    const F = buildFig(id, meta);
    expect(F).toBeTruthy();
    expect(F.pieces).toContain('oben');
    for (const n of F.pieces) expect(existsSync(new URL(`fig-${id}-${n}.webp`, DIR)), n).toBe(true);
    expect(F.height).toBeGreaterThan(F.h * 0.6);
    // Kennpunkte liegen im Bild, Mündung in Blickrichtung vor der Mitte (außer bei Nahkampf-Ausnahmen egal)
    for (const k of ['muzzle', 'hand', 'headTop', 'center']) {
      const [, x, y] = F[k];
      expect(x + F.ax).toBeGreaterThanOrEqual(0);
      expect(x + F.ax).toBeLessThanOrEqual(F.w);
      expect(y + F.ay).toBeGreaterThanOrEqual(0);
      expect(y + F.ay).toBeLessThanOrEqual(F.h);
    }
    for (const st of STATES) {
      for (const a of [0, 0.15, 0.4, 1]) {
        const p = poseFig(F, st, a, 3.7, 0.5);
        for (const q of Object.values(p)) for (const v of Object.values(q)) expect(Number.isFinite(v), `${st} ${a}`).toBe(true);
      }
    }
  });

  it('Falle hat alle drei Zustände', () => {
    for (const z of ['zu', 'offen', 'geschnappt']) expect(existsSync(new URL(`falle-${z}.webp`, DIR)), z).toBe(true);
  });
});
