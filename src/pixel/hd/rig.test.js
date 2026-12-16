// Prüft die gebaute neue Grafik (public/art/h2): jede Figur hat ein Gelenk-Gerüst, alle Teile haben Bilder,
// Posen liefern endliche Werte, und jede Unterklasse sowie jeder Gegner der Rostwüste hat eine Figur.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { buildRig, poseFor, FIG_INFO } from './rig.js';
import { ENEMY_FIG } from './hdScene.js';
import { SUBCLASSES } from '../../game/data.js';

const DIR = new URL('../../../public/art/h2/', import.meta.url);
const meta = JSON.parse(readFileSync(new URL('rig.json', DIR), 'utf8'));
const figs = Object.keys(meta).filter((k) => !k.startsWith('_'));
const STATES = ['idle', 'walk', 'attack', 'throw', 'hurt', 'death'];

describe('Neue Grafik: Figuren', () => {
  it('jede Unterklasse und jeder Rostwüsten-Gegner hat eine Figur', () => {
    for (const s of Object.keys(SUBCLASSES)) expect(figs, s).toContain(s);
    for (const f of Object.values(ENEMY_FIG)) expect(figs, f).toContain(f);
  });

  it.each(figs)('%s: Gerüst, Bilder und Posen', (id) => {
    expect(FIG_INFO[id], 'FIG_INFO').toBeTruthy();
    const R = buildRig(id, meta);
    expect(R).toBeTruthy();
    const names = Object.keys(R.parts);
    expect(names).toContain('torso');
    expect(names).toContain('kopf');
    expect(names.filter((n) => !R.parts[n].parent)).toEqual(['torso']);
    for (const n of names) {
      const d = R.parts[n];
      expect(existsSync(new URL(`${id}-${n}.webp`, DIR)), `${id}-${n}.webp`).toBe(true);
      if (d.parent) expect(names).toContain(d.parent);
      for (const v of [...d.pivot, ...(d.at ?? []), d.r0 ?? 0]) expect(Number.isFinite(v)).toBe(true);
    }
    for (const st of STATES) {
      for (const a of [0, 0.15, 0.4, 1]) {
        const p = poseFor(R, st, a, 3.7, 0.5);
        for (const q of Object.values(p)) for (const v of Object.values(q)) expect(Number.isFinite(v), `${st} ${a}`).toBe(true);
      }
    }
  });

  it('Falle hat alle drei Zustände', () => {
    for (const z of ['zu', 'offen', 'geschnappt']) expect(existsSync(new URL(`falle-${z}.webp`, DIR)), z).toBe(true);
  });
});
