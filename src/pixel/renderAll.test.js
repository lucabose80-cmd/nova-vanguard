// Rendertest: jedes Schiff, jede Szene und jede Zwischensequenz wird einmal vollständig gebaut und gezeichnet.
import { describe, it, expect, beforeAll } from 'vitest';
import { fakeCtx } from '../testing/fakeCanvas.js';
import { BIOMES, sceneFor, drawBiome } from './biomes.js';
import { drawScene } from './cutsceneArt.js';
import { THEMES_FOR_TEST } from '../game/cutscenes.js';
import { shipGrid, dockedShipImage, SPACE_LOOKS } from './spaceScene.js';
import { SHIP_IDS, CRUISER_TYPE_IDS } from '../game/shipData.js';
import { baseSprite } from './baseScene.js';
import { campStatic } from './campScene.js';

let ctx;
beforeAll(() => { ctx = fakeCtx(); });

describe('Gebiete', { timeout: 60000 }, () => {
  it('jedes Gebiet: Szene und Hintergrund zu jeder Zone und jedem Abschnitt', () => {
    for (const planet of ['p1', 'p2', 'p9', 'unbekannt']) {
      for (const region of [...Object.keys(BIOMES), 'r99']) {
        for (const zone of [1, 6, 11, 16, 19, 20]) {
          const sc = sceneFor({ planet, region, zone });
          expect(() => drawBiome(ctx, 160, 90, 74, 12.5, 3.3, sc)).not.toThrow();
        }
      }
    }
  });
});

describe('Schiffe, Lager, Szenen', { timeout: 60000 }, () => {
  it('jede Schiffsklasse, jeder Kreuzertyp, jede Fraktion, Stufen 1 bis 8', () => {
    for (const cls of [...SHIP_IDS, 'capital']) {
      for (const look of SPACE_LOOKS) {
        for (const lvl of [1, 3, 6, 8]) {
          for (const type of cls === 'capital' ? [null, ...CRUISER_TYPE_IDS] : [null]) {
            const g = shipGrid(cls, look, lvl, 0, type);
            expect(g.length, `${cls}/${look}`).toBeGreaterThan(0);
            expect(dockedShipImage(cls, { level: lvl, type, pal: look }).img).toBeTruthy();
          }
        }
      }
    }
  });
  it('Basis-Stufen und Lager-Szenen', () => {
    for (const t of ['camp', 'outpost', 'fortress', 'unbekannt']) expect(baseSprite(t).canvas).toBeTruthy();
    for (const s of ['camp', 'outpost', 'fortress']) expect(campStatic(s, {})).toBeTruthy();
  });
  it('jede Zwischensequenz zeichnet in mehreren Zeitpunkten, auch unbekannte Themen', () => {
    for (const th of [...THEMES_FOR_TEST, 'gibt-es-nicht', undefined]) {
      for (const t of [0, 0.4, 3.3, 9, 25]) drawScene(ctx, 160, 100, t, th);
    }
  });
});
