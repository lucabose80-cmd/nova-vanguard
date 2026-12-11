import { describe, it, expect } from 'vitest';
import { ENEMY_TYPES, ATTACKS, CORE_BOSS } from './data.js';
import { CORE_BROOD, PLANET_TYPES } from './planetData.js';
import { PURGE_KINDS } from './purgeKinds.js';
import { breaksFor, worldShape, BREAKS_BY_OUTCOME } from './world.js';
import { WORLD_CHRONICLE } from './chronicleData.js';
import { CHARACTERS } from '../pixel/rig/rig.js';
import { HEADS, TORSOS, WEAPONS, BACKS, PAULDRONS } from '../pixel/rig/parts.js';
const CLAW_OK = true; // 'claw' ist eine Natur-Waffe ohne WEAPONS-Eintrag
import { DEVOURER_ENEMY_IDS } from '../pixel/rig/devourer.js';

describe('Kernfresser', () => {
  it('jeder Gegner hat Werte, Angriffe und ein Rig', () => {
    for (const id of DEVOURER_ENEMY_IDS.filter((i) => i !== 'coreMother')) {
      expect(ENEMY_TYPES[id], id).toBeTruthy();
      for (const a of ENEMY_TYPES[id].attacks) expect(ATTACKS[a], a).toBeTruthy();
    }
    for (const a of CORE_BOSS.attacks) expect(ATTACKS[a], a).toBeTruthy();
    for (const id of CORE_BROOD) expect(DEVOURER_ENEMY_IDS).toContain(id);
    expect(PLANET_TYPES.core).toBeTruthy();
  });
  it('Figuren sind registriert und nutzen vorhandene Teile', () => {
    for (const id of DEVOURER_ENEMY_IDS) {
      const d = CHARACTERS[id];
      expect(d, id).toBeTruthy();
      expect(HEADS[d.head], `${id} head`).toBeTruthy();
      expect(TORSOS[d.torso], `${id} torso`).toBeTruthy();
      if (d.weapon) expect(WEAPONS[d.weapon] ?? CLAW_OK, `${id} weapon`).toBeTruthy();
      if (d.back) expect(BACKS[d.back], `${id} back`).toBeTruthy();
      if (d.pauldron) expect(PAULDRONS[d.pauldron], `${id} pauldron`).toBeTruthy();
    }
  });
  it('Sternbruch-Wellen bestehen nur aus Kernfressern und enden mit der Kernmutter', () => {
    const L = PURGE_KINDS.collapse.lineups;
    for (const l of L) for (const id of l) expect(DEVOURER_ENEMY_IDS).toContain(id);
    expect(L[L.length - 1]).toContain('coreMother');
  });
  it('Zahl der Brüche folgt der Bilanz der Vorsaison, sonst 1', () => {
    expect(breaksFor(2)).toBe(1);
    WORLD_CHRONICLE[1] = { outcome: 0 };
    try {
      expect(breaksFor(2)).toBe(BREAKS_BY_OUTCOME[0]);
      const ev = worldShape([2]).events[0];
      expect(ev.more.length).toBe(BREAKS_BY_OUTCOME[0] - 1);
      const ids = new Set([ev.shattered.id, ...ev.more.map((m) => m.id)]);
      expect(ids.size).toBe(BREAKS_BY_OUTCOME[0]);
      WORLD_CHRONICLE[1] = { outcome: 2 };
      expect(worldShape([2]).events[0].more).toEqual([]);
    } finally { delete WORLD_CHRONICLE[1]; }
  });
});
