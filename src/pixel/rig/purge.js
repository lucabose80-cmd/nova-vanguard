// Die Brut des Purge (Spielintern: Fraktion `purge`, "Purge-Nester"). Fremde Invasoren aus violettem Chitin
// mit grünem Leuchtgift: bewusst anders als die Gebiets-Gegner, damit man sie auf der Karte und im Kampf
// sofort erkennt. Gleiches Rig wie alle Figuren, nur eigene Teile und Paletten.
import { registerCharacter } from './rig.js';
import { HEADS, WEAPONS, PAULDRONS, BACKS } from './parts.js';

// Fresskopf: breites Maul mit Zahnreihe, drei Augen
HEADS.maw = {
  anchor: [4, 9],
  rows: [
    '..2..2....',
    '.121.12...',
    '.1331311..',
    '13311111e.',
    '1311e1e1ee',
    '131111111.',
    '12wwwwww1.',
    '.1wmwmwm1.',
    '..1mmmm1..',
    '...2222...',
  ],
};
// Königskrone: Hornkranz um ein leuchtendes Gehirn
HEADS.hivecrown = {
  anchor: [4, 9],
  rows: [
    '3.3.3.3.3.',
    '313131313.',
    '.1aaaaa11.',
    '.1a3aaa31.',
    '13111e1e11',
    '131eeeeee1',
    '13111111w1',
    '.1wmwmwm1.',
    '..1mmmm1..',
    '...2222...',
  ],
};

PAULDRONS.chitin = { anchor: [1, 1], rows: ['3.3.', '3333', '3311', '1112', '.22.'] };
// Sporensack auf dem Rücken, glimmt grün
BACKS.sporesac = { anchor: [3, 0], rows: ['..3a..', '.3aaa2', '31aaa12', '31a1a12', '3111122', '.22222.'] };

WEAPONS.stinger = {
  grip: [0, 1],
  tip: [7, 1],
  rows: ['..22....', '1111113w', '..22....'],
  pal: { 1: '#5a2a8a', 2: '#2e1250', 3: '#d9a0ff', w: '#ffffff' },
};
WEAPONS.sporeCannon = {
  grip: [2, 2],
  tip: [10, 1],
  rows: ['..333.....', '2111113aaw', '21aa1.....', '22........'],
  pal: { 1: '#5a2a8a', 2: '#2e1250', 3: '#9a5ae0', a: '#b6ff3d', w: '#eaffb0' },
};

const limbs = (arm, armShade, leg, legShade, boot, bootShade) => ({
  arm, armShade, hand: arm, handShade: armShade, leg, legShade, boot, bootShade,
});
const SK = { armW: 2, legW: 2, thigh: 5, shin: 6 };

const ROSTER = {
  // Brutling: flink, nah am Boden, beißt
  purgeBrood: {
    head: 'maw', torso: 'robot', weapon: 'stinger', stance: 'melee', tilt: 6,
    pal: { 1: '#6a2ea8', 2: '#3e1a70', 3: '#a874e8', a: '#b6ff3d', e: '#b6ff3d', w: '#f4ffd0', m: '#1a0a2e', p: '#3e1a70', b: '#3e1a70' },
    limbs: limbs('#5a248f', '#36185e', '#5a248f', '#36185e', '#2a1248', '#1a0a2e'),
    skeleton: SK,
  },
  // Sporenwerfer: schießt Giftkugeln, Sack auf dem Rücken
  purgeSpitter: {
    head: 'maw', torso: 'robot', back: 'sporesac', weapon: 'sporeCannon', stance: 'ranged',
    pal: { 1: '#7a38c0', 2: '#4a2090', 3: '#c8a0ff', a: '#b6ff3d', e: '#ffe03d', w: '#f4ffd0', m: '#1a0a2e', p: '#4a2090', b: '#4a2090' },
    limbs: limbs('#6a2eaa', '#42207a', '#6a2eaa', '#42207a', '#2a1248', '#1a0a2e'),
    skeleton: SK,
  },
  // Wüter: Muskelberg mit Hornschultern
  purgeRavager: {
    head: 'maw', torso: 'brute', pauldron: 'chitin', weapon: 'claw', weaponPal: { 1: '#4a2080', 3: '#d9a0ff' }, stance: 'melee',
    pal: { 1: '#5a248f', 2: '#36185e', 3: '#9a5ae0', a: '#b6ff3d', e: '#ff4dc8', w: '#f4ffd0', m: '#1a0a2e', b: '#1a0a2e', p: '#2a1248' },
    limbs: limbs('#4a1e7a', '#2e1450', '#3a1a62', '#241040', '#1a0a2e', '#10061c'),
    skeleton: { armW: 3, legW: 3, thigh: 5, shin: 5 },
  },
  // Panzerträger: gepanzert, mit Chitinschild
  purgeCarapace: {
    head: 'maw', torso: 'bulwark', pauldron: 'chitin', shield: 'energy', weapon: 'stinger', stance: 'melee', tilt: 4,
    pal: { 1: '#4a2a78', 2: '#2e1a52', 3: '#8a64d0', a: '#b6ff3d', e: '#ff4dc8', w: '#f4ffd0', m: '#1a0a2e', b: '#1a0a2e', p: '#2a1248', s: '#7a38c0', S: '#4a2090' },
    limbs: limbs('#3e2468', '#281650', '#3e2468', '#281650', '#1a0a2e', '#10061c'),
    skeleton: { armW: 2, legW: 3, thigh: 5, shin: 5 },
  },
  // Nestkönig: Boss der Purge-Nester
  purgeOverlord: {
    head: 'hivecrown', torso: 'brute', pauldron: 'chitin', back: 'cape', weapon: 'sporeCannon', stance: 'ranged',
    pal: { 1: '#3e1a70', 2: '#240e48', 3: '#a874e8', a: '#b6ff3d', e: '#ff4dc8', w: '#f4ffd0', m: '#10061c', b: '#10061c', p: '#1a0a2e' },
    limbs: limbs('#34166a', '#1e0c40', '#34166a', '#1e0c40', '#10061c', '#08030e'),
    skeleton: { armW: 3, legW: 3, thigh: 6, shin: 6 },
  },
};

for (const [id, def] of Object.entries(ROSTER)) registerCharacter(id, def);
export const PURGE_ENEMY_IDS = Object.keys(ROSTER);
