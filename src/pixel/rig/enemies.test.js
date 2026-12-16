import { describe, it, expect } from 'vitest';
import { CHARACTERS } from './rig.js';
import { HEADS, TORSOS, PAULDRONS, WEAPONS, SHIELDS, BACKS } from './parts.js';
import { ENEMY_IDS } from './enemies.js';
import { PURGE_ENEMY_IDS } from './purge.js';
import { DEVOURER_ENEMY_IDS } from './devourer.js';
import { BIOMES } from './../biomes.js';

describe('Gegner-Figuren', () => {
  it('jede Figur nutzt nur vorhandene Teile (sonst stürzt die Kampfszene ab, z. B. Kriegsschmiede)', () => {
    for (const id of [...ENEMY_IDS, ...PURGE_ENEMY_IDS, ...DEVOURER_ENEMY_IDS]) {
      const d = CHARACTERS[id];
      expect(d, id).toBeTruthy();
      expect(HEADS[d.head], `${id} head ${d.head}`).toBeTruthy();
      expect(TORSOS[d.torso], `${id} torso ${d.torso}`).toBeTruthy();
      if (d.pauldron) expect(PAULDRONS[d.pauldron], `${id} pauldron`).toBeTruthy();
      if (d.weapon) expect(WEAPONS[d.weapon], `${id} weapon`).toBeTruthy();
      if (d.shield) expect(SHIELDS[d.shield], `${id} shield`).toBeTruthy();
      if (d.back) expect(BACKS[d.back], `${id} back`).toBeTruthy();
    }
  });
  it('alle Gebietsbosse und Gegner der Biome sind registriert', () => {
    for (const b of Object.values(BIOMES)) {
      for (const id of [...(b.enemies ?? []), b.boss].filter(Boolean)) expect(CHARACTERS[id], id).toBeTruthy();
    }
  });
});
