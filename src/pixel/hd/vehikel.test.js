import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { VEHICLES } from '../../game/data.js';

describe('Fahrzeug-Bilder (neue Grafik)', () => {
  const meta = JSON.parse(fs.readFileSync('public/art/h2/vehikel.json', 'utf8'));
  it('jedes Fahrzeug hat Bild und Maße', () => {
    for (const id of Object.keys(VEHICLES)) {
      expect(meta[id], id).toBeTruthy();
      expect(fs.existsSync(`public/art/h2/veh-${id}.webp`), id).toBe(true);
    }
  });
});
