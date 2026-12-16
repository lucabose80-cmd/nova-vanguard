import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { RIGS, SEQ, LOOP, pose, shipPose, shipLayout, finishRigs, hitStops } from './rigs.js';

const meta = JSON.parse(fs.readFileSync(new URL('../../public/pilot/art/rig.json', import.meta.url), 'utf8'));

describe('Grafik-Pilot', () => {
  it('jedes Teil im Rig hat ein Bild, jeder Elternteil existiert', () => {
    for (const [id, R] of Object.entries(RIGS)) {
      for (const [name, d] of Object.entries(R.parts)) {
        expect(meta[id]?.[name], `${id}-${name}`).toBeTruthy();
        expect(fs.existsSync(new URL(`../../public/pilot/art/${id}-${name}.webp`, import.meta.url))).toBe(true);
        if (d.parent) expect(R.parts[d.parent], `${id}.${name} -> ${d.parent}`).toBeTruthy();
      }
    }
  });

  it('Hüfte und Höhe werden aus den Teilgrößen berechnet', () => {
    finishRigs(meta);
    for (const id of ['bollwerk', 'koloss', 'fallensteller', 'varok']) {
      expect(RIGS[id].hip).toBeGreaterThan(200);
      expect(RIGS[id].height).toBeGreaterThan(RIGS[id].hip);
    }
  });

  it('Posen und Schiff liefern über die ganze Schleife endliche Werte', () => {
    for (let T = 0; T < LOOP; T += 0.05) {
      for (const id of ['bollwerk', 'koloss', 'fallensteller', 'varok']) {
        for (const q of Object.values(pose(id, T))) {
          if (typeof q !== 'object' || Array.isArray(q)) continue;
          for (const k of ['r', 'x', 'y']) if (q[k] !== undefined) expect(Number.isFinite(q[k])).toBe(true);
        }
      }
      for (const q of Object.values(shipPose(T))) expect(Object.values(q).every(Number.isFinite)).toBe(true);
      const s = shipLayout(T, 1280, 720, { ground: 620, figH: 280 });
      if (s) expect(Number.isFinite(s.x) && Number.isFinite(s.y)).toBe(true);
    }
  });

  it('Ablauf: Falle schnappt während des Ladeangriffs zu, Hit-Stop ist kurz', () => {
    expect(SEQ.trapSnap).toBeGreaterThan(SEQ.charge0);
    expect(SEQ.trapSnap).toBeLessThan(SEQ.charge0 + SEQ.chargeLen);
    expect(SEQ.trapRelease + SEQ.trapFly).toBeLessThan(SEQ.charge0);
    const T = SEQ.cannon + SEQ.cannonFly + 1;
    expect(T - hitStops(T).crew).toBeCloseTo(0.07, 5);
  });
});
