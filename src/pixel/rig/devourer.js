// Die Kernfresser (Purge-Art Sternbruch, Kollapskern-Planeten). Brut aus Schlacke und Schwerkraft: tiefschwarzer
// Panzer mit glühenden Magmarissen in Orange und Weißglut, ein offenes Leuchten im Brustkorb. Bewusst anders als
// die violette Purge-Brut (purge.js), die Gebiets-Gegner und alle Fraktionen. Gleiches Rig, eigene Teile und Paletten.
import { registerCharacter } from './rig.js';
import { HEADS, WEAPONS, PAULDRONS, BACKS } from './parts.js';

// Bohrschädel: kegelförmig, Glutschlitz statt Augen
HEADS.coreDrill = {
  anchor: [4, 9],
  rows: [
    '....22....',
    '...2112...',
    '..211312..',
    '..113311..',
    '.1311aa11.',
    '.131aeea1.',
    '.11aaaaa1.',
    '.1w1w1w1w.',
    '..1mmmm1..',
    '...2222...',
  ],
};
// Kernmaul: breiter Schlund, aus dem Magma leuchtet
HEADS.coreMaw = {
  anchor: [4, 9],
  rows: [
    '.2..22..2.',
    '.21.11.12.',
    '.1131131..',
    '13311111e.',
    '131e11e1ee',
    '1311aaa11.',
    '12waaaaw1.',
    '.1waaaaw1.',
    '..1mmmm1..',
    '...2222...',
  ],
};
// Weltenkrone: Zackenkranz um einen offenen Glutkern, Gesicht in Weißglut
HEADS.coreCrown = {
  anchor: [4, 9],
  rows: [
    '3a3.3a3.3a',
    '313131313.',
    '.1aaaaaa1.',
    '.1awwwwa1.',
    '13aweewa11',
    '131awwa111',
    '13111111e1',
    '.1wmwmwm1.',
    '..1mmmm1..',
    '...2222...',
  ],
};

// Schlackeplatten: schwere Schultern mit Glutfuge
PAULDRONS.slag = { anchor: [1, 1], rows: ['3.3.', '3333', '33a1', '1a12', '.22.'] };
// Kernschlot auf dem Rücken: bläst Glut und Staub
BACKS.corevent = { anchor: [3, 0], rows: ['.a.a..', '.3aa3.', '3aaaa2', '31aea12', '3111122', '.22222.'] };

WEAPONS.coreLance = {
  grip: [0, 1],
  tip: [8, 1],
  rows: ['..22.....', '11111a3ww', '..22.....'],
  pal: { 1: '#1c1424', 2: '#0c0612', 3: '#ff8a3d', a: '#ff5a1f', w: '#fff2c0' },
};
WEAPONS.coreCannon = {
  grip: [2, 2],
  tip: [10, 1],
  rows: ['..333.....', '2111113aaw', '21aa1.....', '22........'],
  pal: { 1: '#241830', 2: '#0c0612', 3: '#5a3a70', a: '#ff7a1f', w: '#fff2c0' },
};

const limbs = (arm, armShade, leg, legShade, boot, bootShade) => ({
  arm, armShade, hand: arm, handShade: armShade, leg, legShade, boot, bootShade,
});
const SK = { armW: 2, legW: 2, thigh: 5, shin: 6 };
// Gemeinsame Glutpalette: 1/2/3 = Panzer (schwarz bis Violettgrau), a = Magma, e = Weißglut, w = Zähne/Glut
const base = { 1: '#241830', 2: '#10081a', 3: '#6a4a88', a: '#ff7a1f', e: '#ffd24d', w: '#fff2c0', m: '#0a0410', p: '#10081a', b: '#10081a' };

const ROSTER = {
  // Kernlarve: flink, klein, glimmt in den Rissen
  coreLarva: {
    head: 'coreDrill', torso: 'robot', weapon: 'coreLance', stance: 'melee', tilt: 7,
    pal: base,
    limbs: limbs('#1c1224', '#0c0612', '#1c1224', '#0c0612', '#10081a', '#06030c'),
    skeleton: SK,
  },
  // Bohrer: frisst sich durch Gestein, Muskelberg mit Schlackeschultern
  coreBurrower: {
    head: 'coreDrill', torso: 'brute', pauldron: 'slag', weapon: 'claw', weaponPal: { 1: '#241830', 3: '#ff8a3d' }, stance: 'melee',
    pal: { ...base, 3: '#8a5ab0', e: '#ff4d1f' },
    limbs: limbs('#1a0f26', '#0c0612', '#160c20', '#0a0410', '#0c0612', '#06030c'),
    skeleton: { armW: 3, legW: 3, thigh: 5, shin: 5 },
  },
  // Glutspeier: schleudert Magmakugeln, Schlot auf dem Rücken
  coreSpewer: {
    head: 'coreMaw', torso: 'robot', back: 'corevent', weapon: 'coreCannon', stance: 'ranged',
    pal: { ...base, 1: '#2c1c3a', 3: '#7a5a98' },
    limbs: limbs('#241830', '#10081a', '#241830', '#10081a', '#10081a', '#06030c'),
    skeleton: SK,
  },
  // Schwerkraftpanzer: gepanzert, Glutschild, lenkt Treffer ab
  coreHusk: {
    head: 'coreMaw', torso: 'bulwark', pauldron: 'slag', shield: 'energy', weapon: 'coreLance', stance: 'melee', tilt: 4,
    pal: { ...base, 1: '#2a1c38', 3: '#7a5a98', s: '#ff7a1f', S: '#a83a10' },
    limbs: limbs('#1e1428', '#0c0612', '#1e1428', '#0c0612', '#0c0612', '#06030c'),
    skeleton: { armW: 2, legW: 3, thigh: 5, shin: 5 },
  },
  // Kernmutter: Boss der Sternbruch-Welten, Krone aus Weißglut
  coreMother: {
    head: 'coreCrown', torso: 'brute', pauldron: 'slag', back: 'corevent', weapon: 'coreCannon', stance: 'ranged',
    pal: { ...base, 1: '#1c1028', 3: '#9a6ac0', a: '#ff5a1f', e: '#ffffff' },
    limbs: limbs('#160c20', '#08040e', '#160c20', '#08040e', '#08040e', '#040208'),
    skeleton: { armW: 3, legW: 3, thigh: 6, shin: 6 },
  },
};

for (const [id, def] of Object.entries(ROSTER)) registerCharacter(id, def);
export const DEVOURER_ENEMY_IDS = Object.keys(ROSTER);
