// Gegner pro Gebiet. Jedes Gebiet hat vier Abschnitts-Gegner (Zonen 1-5, 6-10,
// 11-15, 16-20) und einen Gebietsboss. Alle nutzen das Figuren-Rig, nur mit
// eigenen Köpfen, Waffen und Farben, damit jedes Gebiet sofort erkennbar ist.
import { registerCharacter } from './rig.js';
import { HEADS, TORSOS, WEAPONS } from './parts.js';

// ---------- Neue Teile ----------

// Kristallwesen: Zacken auf dem Kopf, leuchtende Augen
HEADS.crystal = {
  anchor: [4, 9],
  rows: [
    '....3..3..',
    '...31.31..',
    '..311311..',
    '.3111111..',
    '.31111aa1.',
    '.3111aww1.',
    '.11111aa2.',
    '.1111112..',
    '..11222...',
    '...22.....',
  ],
};
// Insektoide aus den Sümpfen: Fühler, Facettenauge, Mandibel
HEADS.bug = {
  anchor: [4, 9],
  rows: [
    '..2.......',
    '...2......',
    '...11111..',
    '..1333111.',
    '.13311eee.',
    '.1311eewe.',
    '.11111ee12',
    '.1111111.a',
    '..112221a.',
    '...22..a..',
  ],
};
// Aschekultist: Kapuze mit Gasmaske und glühenden Augen
HEADS.gasmask = {
  anchor: [4, 9],
  rows: [
    '..1111....',
    '.133311...',
    '13331111..',
    '1331222222',
    '131222ee22',
    '13122222a.',
    '1311222aa.',
    '1111222aa.',
    '.11122....',
    '..22......',
  ],
};
// Kriegsschmiede (Boss Fabrikruinen): Cockpit-Kopf und Mech-Rumpf. Lagen früher in vehicles.js und fehlten nach dem Umbau
// (0.9.52), dadurch stürzte die Szene beim Boss ab.
HEADS.cockpit = {
  anchor: [5, 9],
  rows: [
    '..........',
    '..111111..',
    '.13333111.',
    '13gggg1111',
    '13gwgg1112',
    '1311111122',
    '1111111222',
    '.11122222.',
    '..2222....',
    '..2222....',
  ],
};
TORSOS.mech = {
  anchor: [6, 11],
  shoulder: [6, 2],
  neck: [6, 0],
  rows: [
    '...1111111...',
    '.11333311111.',
    '1333311111112',
    '1331aa1111122',
    '1311aa1111122',
    '1311111a11122',
    '1111111111222',
    '.11111112222.',
    '..1111222....',
    '..22222222...',
    '..2ssssss2...',
    '...222222....',
  ],
};

// Fabrikdroide: Antenne, durchgehender Sehschlitz, Lüftungsschlitze
HEADS.droid = {
  anchor: [4, 9],
  rows: [
    '.3........',
    '.2........',
    '.2111111..',
    '.13333111.',
    '1331111111',
    '131aaaaaaa',
    '1311111112',
    '1311w1w112',
    '.11111122.',
    '..2222....',
  ],
};

WEAPONS.spike = {
  grip: [0, 1],
  tip: [8, 1],
  rows: ['...33....', '1113333ww', '...33....'],
  pal: { 1: '#4a3f6b', 3: '#7fe8ff', w: '#ffffff' },
};
WEAPONS.flamer = {
  grip: [2, 2],
  tip: [11, 1],
  rows: ['..aa........', '21111111122w', '2211aa......', '22..........'],
  pal: { 1: '#5a4a3a', 2: '#2e241c', a: '#ff7a2a', w: '#ffcf5c' },
};
WEAPONS.acidGun = {
  grip: [2, 2],
  tip: [9, 1],
  rows: ['..aaa.....', '211111aaw.', '21aa1.....', '22........'],
  pal: { 1: '#4a5a2a', 2: '#2a3318', a: '#b6ff3d', w: '#eaffb0' },
};

// ---------- Hilfen ----------
const limbs = (arm, armShade, leg, legShade, boot = '#1d1a17', bootShade = '#141210', hand = arm, handShade = armShade) => ({
  arm, armShade, hand, handShade, leg, legShade, boot, bootShade,
});

const ROSTER = {
  // ===== r1 Rostwüste: Schrottroboter und Plünderer =====
  scrapGunner: {
    head: 'robot', torso: 'robot', weapon: 'blaster', stance: 'ranged', wear: true,
    pal: { 1: '#9a6a45', 2: '#6a4630', 3: '#c8956a', a: '#ffb13d', w: '#fff1c9', p: '#4a3a30', b: '#4a3a30' },
    limbs: limbs('#7a5440', '#553a2c', '#7a5440', '#553a2c', '#3a2d25', '#2a201a', '#a3a9bf', '#6b7290'),
    skeleton: { armW: 2, legW: 2, thigh: 5, shin: 5 },
  },
  raiderGrunt: {
    head: 'raider', torso: 'armor', weapon: 'smg', stance: 'ranged', wear: true,
    pal: { 1: '#7a3a2a', 2: '#52251b', 3: '#a85a40', a: '#e8742a', w: '#d9cfb0', s: '#c9a27a', S: '#9a7454', e: '#2a1a12', m: '#5a2a1a', b: '#2a1d16', p: '#4a3a2a' },
    limbs: limbs('#c9a27a', '#9a7454', '#4a3a2a', '#33281d'),
  },
  raiderHeavy: {
    head: 'heavy', torso: 'brute', pauldron: 'spiked', weapon: 'launcher', stance: 'ranged', wear: true,
    pal: { 1: '#6a4a2a', 2: '#463018', 3: '#9a7040', a: '#ff4d2a', w: '#d9cfb0', b: '#2a1d16', p: '#3d2a1e' },
    limbs: limbs('#5a4030', '#3d2a1e', '#3d2a1e', '#2b1d15'),
    skeleton: { armW: 3, legW: 3, thigh: 5, shin: 5 },
  },

  // ===== r2 Kristallebene: Kristallwesen =====
  shardling: {
    head: 'crystal', torso: 'robot', weapon: 'spike', stance: 'melee', wear: false,
    pal: { 1: '#4a7fa8', 2: '#2e5478', 3: '#9fe0ff', a: '#e0fbff', w: '#ffffff', p: '#2e5478', b: '#2e5478' },
    limbs: limbs('#3f6c92', '#2a4a68', '#3f6c92', '#2a4a68', '#2a4a68', '#1c3248'),
    skeleton: { armW: 2, legW: 2, thigh: 5, shin: 5 },
  },
  shardSpitter: {
    head: 'crystal', torso: 'robot', weapon: 'blaster', weaponPal: { 1: '#4a3f6b', 2: '#2e2650', a: '#7fe8ff', w: '#e0fbff' }, stance: 'ranged',
    pal: { 1: '#6a5aa8', 2: '#463a78', 3: '#c0b0ff', a: '#7fe8ff', w: '#ffffff', p: '#463a78', b: '#463a78' },
    limbs: limbs('#5a4a92', '#3a2e68', '#5a4a92', '#3a2e68', '#3a2e68', '#241c48'),
    skeleton: { armW: 2, legW: 2, thigh: 5, shin: 5 },
  },
  crystalBrute: {
    head: 'crystal', torso: 'brute', pauldron: 'spiked', weapon: 'spike', stance: 'melee',
    pal: { 1: '#3a8a9a', 2: '#22606e', 3: '#8ff0ff', a: '#e0fbff', w: '#ffffff', b: '#22606e', p: '#1a4a56' },
    limbs: limbs('#2f7482', '#1f525e', '#2f7482', '#1f525e', '#1a4a56', '#10323c'),
    skeleton: { armW: 3, legW: 3, thigh: 6, shin: 5 },
  },
  prismGuard: {
    head: 'crystal', torso: 'bulwark', shield: 'energy', weapon: 'spike', stance: 'melee', tilt: 4,
    pal: { 1: '#8a5ac8', 2: '#5e3a96', 3: '#e0b8ff', a: '#ff7fe8', w: '#ffffff', b: '#3a2468', p: '#3a2468', s: '#8a5ac8', S: '#5e3a96' },
    limbs: limbs('#7048a8', '#4a2e78', '#7048a8', '#4a2e78', '#3a2468', '#24164a'),
    skeleton: { armW: 2, legW: 3, thigh: 5, shin: 5 },
  },
  crystalTyrant: {
    head: 'crystal', torso: 'brute', pauldron: 'spiked', weapon: 'cannon', back: 'cape', stance: 'ranged',
    weaponPal: { 1: '#4a3f6b', 2: '#2e2650', 3: '#9fe0ff', a: '#ff7fe8', w: '#ffffff' },
    pal: { 1: '#5a3aa8', 2: '#3a2478', 3: '#b8a0ff', a: '#ff7fe8', w: '#ffffff', b: '#241848', p: '#241848' },
    limbs: limbs('#4a3292', '#2e1e68', '#4a3292', '#2e1e68', '#241848', '#140c30'),
    skeleton: { armW: 3, legW: 3, thigh: 6, shin: 5 },
  },

  // ===== r3 Säuresümpfe: Insektoide und Mutanten =====
  bogCrawler: {
    head: 'bug', torso: 'robot', weapon: 'claw', weaponPal: { 1: '#5a6a2a', 3: '#c8e070' }, stance: 'melee', tilt: 6,
    pal: { 1: '#5a7a2a', 2: '#3a5418', 3: '#9ac050', a: '#d8ff6a', e: '#ff3d3d', w: '#ffd0d0', p: '#3a5418', b: '#3a5418' },
    limbs: limbs('#4a6a22', '#2e4a14', '#4a6a22', '#2e4a14', '#2e4a14', '#1c300c'),
    skeleton: { armW: 2, legW: 2, thigh: 5, shin: 6 },
  },
  acidSpitter: {
    head: 'bug', torso: 'robot', weapon: 'acidGun', stance: 'ranged',
    pal: { 1: '#7a8a2a', 2: '#545e18', 3: '#c0d050', a: '#b6ff3d', e: '#ffcf3d', w: '#fff6c0', p: '#545e18', b: '#545e18' },
    limbs: limbs('#6a7a22', '#4a5414', '#6a7a22', '#4a5414', '#3a4210', '#262c0a'),
    skeleton: { armW: 2, legW: 2, thigh: 5, shin: 6 },
  },
  bogMutant: {
    head: 'raider', torso: 'brute', weapon: 'claw', weaponPal: { 1: '#4a5a2a', 3: '#b6ff3d' }, stance: 'melee', wear: true,
    pal: { 1: '#4a5a3a', 2: '#2e3a24', 3: '#7a8a5a', a: '#b6ff3d', w: '#d9e0b0', s: '#8a9a5a', S: '#5e6e3a', e: '#ffcf3d', m: '#2a3318', b: '#2a2d1a', p: '#3a3d24' },
    limbs: limbs('#8a9a5a', '#5e6e3a', '#3a3d24', '#262818'),
    skeleton: { armW: 3, legW: 3, thigh: 5, shin: 5 },
  },
  hiveGuard: {
    head: 'bug', torso: 'bulwark', pauldron: 'spiked', weapon: 'spike', weaponPal: { 1: '#3a2a1a', 3: '#d8ff6a', w: '#ffffff' }, stance: 'melee',
    pal: { 1: '#6a4a22', 2: '#463014', 3: '#a87a40', a: '#d8ff6a', e: '#b6ff3d', w: '#eaffb0', s: '#6a4a22', S: '#463014', b: '#2e200e', p: '#2e200e' },
    limbs: limbs('#5a3e1c', '#3a2810', '#5a3e1c', '#3a2810', '#2e200e', '#1c1408'),
    skeleton: { armW: 2, legW: 3, thigh: 5, shin: 6 },
  },
  hiveQueen: {
    head: 'bug', torso: 'brute', pauldron: 'spiked', weapon: 'acidGun', back: 'cape', stance: 'ranged',
    pal: { 1: '#6a2a5a', 2: '#461838', 3: '#a85a90', a: '#b6ff3d', e: '#b6ff3d', w: '#eaffb0', b: '#2e1024', p: '#2e1024' },
    limbs: limbs('#5a224a', '#3a1430', '#5a224a', '#3a1430', '#2e1024', '#1c0816'),
    skeleton: { armW: 3, legW: 3, thigh: 6, shin: 6 },
  },

  // ===== r4 Ascheberge: Kultisten der Glut =====
  ashCultist: {
    head: 'gasmask', torso: 'coat', tail: 'coat', weapon: 'baton', weaponPal: { 2: '#2e241c', a: '#ff7a2a', w: '#ffcf5c' }, stance: 'melee', wear: true,
    pal: { 1: '#4a4040', 2: '#2e2828', 3: '#6e6260', a: '#ff7a2a', e: '#ffb13d', w: '#fff1c9', b: '#1d1a17', p: '#2e2828' },
    limbs: limbs('#3a3232', '#262020', '#2e2828', '#1e1a1a'),
  },
  flamer: {
    head: 'gasmask', torso: 'armor', back: 'pack', weapon: 'flamer', stance: 'ranged', wear: true,
    pal: { 1: '#5a3a2a', 2: '#3a2418', 3: '#8a5a40', a: '#ff4d2a', e: '#ffcf5c', w: '#fff1c9', b: '#1d1a17', p: '#3a2a22' },
    limbs: limbs('#4a3a32', '#2e2420', '#3a2a22', '#261c16'),
  },
  magmaBrute: {
    head: 'heavy', torso: 'brute', pauldron: 'spiked', weapon: 'baton', weaponPal: { 2: '#2e241c', a: '#ff7a2a', w: '#ffe08a' }, stance: 'melee', wear: true,
    pal: { 1: '#3a3030', 2: '#241e1e', 3: '#5e5050', a: '#ff6a1a', w: '#ffcf5c', b: '#1d1a17', p: '#2a2222' },
    limbs: limbs('#4a2a1a', '#2e1a10', '#2a2222', '#1a1414'),
    skeleton: { armW: 3, legW: 3, thigh: 5, shin: 5 },
  },
  ashPriest: {
    head: 'gasmask', torso: 'slimCoat', tail: 'coatFlap', back: 'cape', weapon: 'blaster', weaponPal: { 1: '#3a2a22', 2: '#1e1612', a: '#ff4d2a', w: '#ffcf5c' }, stance: 'ranged',
    pal: { 1: '#6a1a1a', 2: '#461010', 3: '#a03a2a', a: '#ffb13d', e: '#ffcf5c', w: '#fff1c9', b: '#1d1a17', p: '#2e1414' },
    limbs: limbs('#4a1414', '#2e0c0c', '#2e1414', '#1e0c0c'),
  },
  emberLord: {
    head: 'raider', torso: 'brute', pauldron: 'spiked', back: 'cape', weapon: 'flamer', stance: 'ranged', wear: true,
    pal: { 1: '#2a2222', 2: '#1a1414', 3: '#4a3a3a', a: '#ff6a1a', w: '#ffcf5c', s: '#8a3a2a', S: '#5e2418', e: '#ffcf3d', m: '#ff6a1a', b: '#1a1414', p: '#2a1e1a' },
    limbs: limbs('#8a3a2a', '#5e2418', '#2a1e1a', '#1a1210'),
    skeleton: { armW: 3, legW: 3, thigh: 6, shin: 5 },
  },

  // ===== r5 Fabrikruinen: Kriegsdroiden =====
  sentryBot: {
    head: 'droid', torso: 'robot', weapon: 'pistol', weaponPal: { 1: '#6b7080', 2: '#3a3d48', 3: '#ff3d3d', w: '#ffd0d0' }, stance: 'ranged',
    pal: { 1: '#7a808e', 2: '#4e525e', 3: '#b0b6c4', a: '#ff3d3d', w: '#ffd0d0', p: '#4e525e', b: '#3a3d48' },
    limbs: limbs('#5e6270', '#3e424e', '#5e6270', '#3e424e', '#2a2d36', '#1c1e24'),
    skeleton: { armW: 2, legW: 2, thigh: 5, shin: 5 },
  },
  assaultBot: {
    head: 'droid', torso: 'armor', pauldron: 'plate', weapon: 'rifle', weaponPal: { 1: '#3f434d', 2: '#25272e', 3: '#6b7080', a: '#ff3d3d', w: '#ffd0d0' }, stance: 'ranged',
    pal: { 1: '#a8892a', 2: '#74601c', 3: '#d8b84a', a: '#ff3d3d', w: '#fff1c9', p: '#3a3d48', b: '#2a2d36' },
    limbs: limbs('#5e6270', '#3e424e', '#3a3d48', '#2a2d36', '#2a2d36', '#1c1e24'),
  },
  heavyMech: {
    head: 'droid', torso: 'brute', pauldron: 'tower', weapon: 'cannon', stance: 'ranged',
    pal: { 1: '#5a6070', 2: '#3a3e4a', 3: '#8a92a4', a: '#ff6a1a', w: '#ffcf5c', p: '#2a2d36', b: '#1c1e24' },
    limbs: limbs('#4a4e5c', '#2e323c', '#4a4e5c', '#2e323c', '#1c1e24', '#121418'),
    skeleton: { armW: 3, legW: 4, thigh: 6, shin: 5 },
  },
  eliteDroid: {
    head: 'droid', torso: 'armor', pauldron: 'spiked', shield: 'energy', weapon: 'baton', weaponPal: { 2: '#25272e', a: '#ff3d3d', w: '#ffffff' }, stance: 'melee', tilt: 4,
    pal: { 1: '#2a2d36', 2: '#1a1c22', 3: '#5a5e6c', a: '#ff3d3d', w: '#ffd0d0', p: '#1a1c22', b: '#121418' },
    limbs: limbs('#3a3d48', '#25272e', '#2a2d36', '#1a1c22'),
  },
  warforge: {
    head: 'cockpit', torso: 'mech', weapon: 'cannon', stance: 'ranged',
    weaponPal: { 1: '#3f434d', 2: '#25272e', 3: '#6b7080', a: '#ff3d3d', w: '#ffd0d0' },
    pal: { 1: '#7a3a2a', 2: '#52251b', 3: '#a85a40', a: '#ff3d3d', w: '#ffd0d0', v: '#ff3d3d', p: '#2a2d36', b: '#1c1e24', g: '#ffb13d', k: '#1d1f24' },
    limbs: limbs('#4a4e5c', '#2e323c', '#4a4e5c', '#2e323c', '#1c1e24', '#121418'),
    skeleton: { thigh: 8, shin: 8, legW: 5, armW: 3 },
  },
};

for (const [id, def] of Object.entries(ROSTER)) registerCharacter(id, def);

export const ENEMY_IDS = Object.keys(ROSTER);
