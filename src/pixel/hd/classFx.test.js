// Klasseneffekte: jede Unterklasse hat einen Effekt, der von der Figur ausgeht, und jede Fraktion hat Figuren für alle Klassen.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createCfx, cfxFire, cfxStep, cfxVehicle, CFX_CLASSES } from './classFx.js';
import { SUBCLASSES, ORIGINS } from '../../game/data.js';

const env = (cls) => ({ cls, x: 40, y: 90, size: 40, mx: 60, my: 70, hx: 52, hy: 74, cx: 42, cy: 68, tx: 140, ty: 70, groundY: 96, boss: false, team: [{ x: 40, y: 90, cx: 40, cy: 68 }, { x: 55, y: 90, cx: 55, cy: 68 }] });

describe('Klasseneffekte', () => {
  it('deckt alle Unterklassen ab', () => {
    expect([...CFX_CLASSES].sort()).toEqual(Object.keys(SUBCLASSES).sort());
  });
  it.each(CFX_CLASSES)('%s: erzeugt sichtbare Effekte und läuft sauber aus', (cls) => {
    const c = createCfx();
    const r = cfxFire(c, env(cls));
    expect(c.items.length + c.parts.length, cls).toBeGreaterThan(0);
    expect(r.shake).toBeGreaterThanOrEqual(0);
    const hits = { shake: 0, stop: 0 };
    for (let i = 0; i < 60; i++) cfxStep(c, 0.03, { shake: (v) => { hits.shake = Math.max(hits.shake, v); }, stop: (v) => { hits.stop = Math.max(hits.stop, v); } });
    expect(c.items.length, 'Effekte enden').toBe(0);
  });
});

describe('Fraktions-Figuren', () => {
  const meta = JSON.parse(readFileSync(new URL('../../../public/art/h2/figuren.json', import.meta.url), 'utf8'));
  const origins = Object.keys(ORIGINS).filter((o) => o !== 'terran');
  it.each(origins)('%s hat Figuren für alle Unterklassen', (o) => {
    for (const s of Object.keys(SUBCLASSES)) expect(Object.keys(meta), `${o}-${s}`).toContain(`${o}-${s}`);
  });
});

describe('Fraktions-Effekte', () => {
  const pairs = [['terran', 'vanguard'], ['xeno', 'marksman'], ['xeno', 'fieldmedic'], ['android', 'marksman'], ['android', 'saboteur'], ['helix', 'grenadier'], ['helix', 'trapper'], ['pirate', 'grenadier'], ['order', 'vanguard'], ['guild', 'turret'], ['militia', 'vanguard'], ['syndicate', 'saboteur'], ['terran', 'jetpack']];
  it.each(pairs)('%s-%s: erzeugt Effekte und läuft aus', (origin, cls) => {
    const c = createCfx();
    cfxFire(c, { ...env(cls), origin });
    expect(c.items.length).toBeGreaterThan(0);
    for (let i = 0; i < 80; i++) cfxStep(c, 0.03, { shake() {}, stop() {} });
    expect(c.items.length).toBe(0);
  });
});

describe('Fahrzeug-Angriffe', () => {
  const ids = ['transport', 'walker', 'scout', 'bunker', 'striker', 'titan', 'bike', 'artillery', 'stomper', 'miner', 'medevac', 'gunship', 'carrier', 'dropship'];
  it.each(ids)('%s: eigener Angriffseffekt, läuft aus', (id) => {
    const c = createCfx();
    cfxVehicle(c, { id, x: 60, y: 80, mx: 80, my: 60, tx: 190, ty: 70, groundY: 96, boss: false, size: 40, team: [{ x: 30, y: 90 }] });
    expect(c.items.length, id).toBeGreaterThan(0);
    for (let i = 0; i < 80; i++) cfxStep(c, 0.03, { shake() {}, stop() {} });
    expect(c.items.length, 'Effekte enden').toBe(0);
  });
});
