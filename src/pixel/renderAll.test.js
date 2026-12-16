// Rendertest: jede Figur, jedes Fahrzeug, jedes Schiff und jede Szene wird einmal vollständig gebaut und gezeichnet.
// Fängt Fehler wie "Kriegsschmiede-Boss ohne Animation" (fehlendes Teil, fehlende Pose) schon im Test ab.
import { describe, it, expect, beforeAll } from 'vitest';
import { fakeCtx } from '../testing/fakeCanvas.js';
import { CHARACTERS, VARIANTS, getRig, rigFor, frameAt } from './rig/rig.js';
import { CLASSES, SUBCLASSES, ORIGINS, VEHICLES } from '../game/data.js';
import { BIOMES, sceneFor, drawBiome, enemyRigId } from './biomes.js';
import { getVehicle } from './rig/vehicles.js';
import { SKINS } from './rig/vehicleArt.js';
import { drawScene } from './cutsceneArt.js';
import { THEMES_FOR_TEST } from '../game/cutscenes.js';
import { shipGrid, dockedShipImage, SPACE_LOOKS } from './spaceScene.js';
import { SHIP_IDS, CRUISER_TYPE_IDS } from '../game/shipData.js';
import { getSprites } from './sprites.js';
import { baseSprite } from './baseScene.js';
import { campStatic } from './campScene.js';
import { getPortrait } from './rig/portraits.js';
import { ENEMY_IDS } from './rig/enemies.js';
import { PURGE_ENEMY_IDS } from './rig/purge.js';
import { DEVOURER_ENEMY_IDS } from './rig/devourer.js';

let ctx;
beforeAll(() => { ctx = fakeCtx(); });

const ANIMS = ['idle', 'walk', 'attack', 'hurt', 'dead'];
const checkAnims = (a, label) => {
  for (const n of Object.keys(a).filter((k) => Array.isArray(a[k]))) {
    expect(a[n].length, `${label}.${n}`).toBeGreaterThan(0);
    for (let t = 0; t < 3; t += 0.37) {
      const f = frameAt(a, n, t);
      expect(f, `${label}.${n}`).toBeTruthy();
    }
  }
  for (const n of ['idle', 'walk', 'attack']) expect(a[n], `${label} ohne ${n}`).toBeTruthy();
};

describe('Figuren', { timeout: 120000 }, () => {
  it('jede registrierte Figur (alle Gegner, Bosse, Klassen) hat alle Animationen', () => {
    const ids = new Set([...Object.keys(CHARACTERS), ...ENEMY_IDS, ...PURGE_ENEMY_IDS, ...DEVOURER_ENEMY_IDS]);
    for (const b of Object.values(BIOMES)) { (b.enemies ?? []).forEach((e) => ids.add(e)); if (b.boss) ids.add(b.boss); }
    for (const id of ids) checkAnims(getRig(id), id);
    expect(ids.size).toBeGreaterThan(30);
  });
  it('jede Klasse × Unterklasse × Herkunft × Flug/Drohnen-Eigenschaft baut ohne Fehler', () => {
    const traitSets = [[], ['jetpack'], ['combatDrone', 'healDrone']];
    let n = 0;
    for (const [sid, sub] of Object.entries(SUBCLASSES)) {
      for (const origin of [...Object.keys(ORIGINS), undefined]) {
        for (const traits of traitSets) { checkAnims(rigFor({ classId: sub.classId, subclassId: sid, origin, traits }), `${sid}/${origin}`); n++; }
      }
    }
    expect(n).toBeGreaterThan(50);
  });
  it('unbekannte Figuren-Ids stürzen nicht ab (Ersatzfigur)', () => {
    checkAnims(getRig('gibt-es-nicht'), 'fallback');
  });
  it('Porträts und Klassen-Sprites', () => {
    for (const id of Object.keys(CLASSES)) expect(() => getPortrait(id)).not.toThrow();
    const s = getSprites();
    expect(s.boss.frames.length).toBeGreaterThan(0);
  });
});

describe('Gebiete und Kämpfe', { timeout: 60000 }, () => {
  it('jedes Gebiet: Szene, Hintergrund, Gegner-Figur zu jeder Zone und jedem Abschnitt, Boss inklusive', () => {
    const has = (id) => !!CHARACTERS[id];
    for (const planet of ['p1', 'p2', 'p9', 'unbekannt']) {
      for (const region of [...Object.keys(BIOMES), 'r99']) {
        for (const zone of [1, 6, 11, 16, 19, 20]) {
          const sc = sceneFor({ planet, region, zone });
          drawBiome(ctx, 160, 90, 74, 12.5, 3.3, sc);
          for (const boss of [false, true]) {
            const id = enemyRigId(sc, { boss, section: sc.stage, sprite: 'gibt-es-nicht' }, has);
            checkAnims(getRig(id), `${planet}/${region}/${zone}/${id}`);
          }
        }
      }
    }
  });
});

describe('Fahrzeuge', { timeout: 60000 }, () => {
  it('jedes Fahrzeug in jedem Skin hat Bilder für alle Zustände', () => {
    for (const id of Object.keys(VEHICLES)) {
      for (const skin of ['', ...Object.keys(SKINS)]) {
        const v = getVehicle(id, skin);
        expect(v, `${id}/${skin}`).toBeTruthy();
        for (const k of ['idle', 'move', 'attack']) {
          expect(v[k]?.length, `${id}/${skin}.${k}`).toBeGreaterThan(0);
          for (const f of v[k]) expect(f.img && f.w > 0 && f.h > 0, `${id}.${k}`).toBeTruthy();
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
