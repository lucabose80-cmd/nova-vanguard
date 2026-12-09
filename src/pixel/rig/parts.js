// Baukasten-Teile für Figuren. Alle Teile schauen nach rechts.
// Farbschlüssel: 1 Grundfarbe, 2 Schatten, 3 Licht, a Akzent, v Visier, w Glanz,
// s Haut, S Hautschatten, e Auge, h Haare, H Haarschatten, p Hose, b Gürtel/Stiefel.
// Jeder Teil hat einen Anker (wo er am Skelett sitzt) und optional weitere Punkte.

export const HEADS = {
  // Raumhelm mit Visier
  helmet: {
    anchor: [4, 9],
    rows: [
      '...11111..',
      '..1333111.',
      '.133311111',
      '.13311vvvv',
      '1331vvwvvv',
      '1311vvvvvv',
      '11111vvvv2',
      '111111222.',
      '.1112222..',
      '..2ss.....',
    ],
  },
  // Schwerer Helm mit Sehschlitz
  heavy: {
    anchor: [4, 9],
    rows: [
      '..111111..',
      '.13333111.',
      '1333111111',
      '1331111111',
      '1311aaaaa1',
      '1311111112',
      '1111111122',
      '1111112222',
      '.11222222.',
      '..2ss.....',
    ],
  },
  // Gesicht mit Mütze (Sanitäter)
  medicCap: {
    anchor: [4, 9],
    rows: [
      '..111111..',
      '.11111a11.',
      '.1111aaa1.',
      '1111111a11',
      'hh2222222.',
      'hhhssssss.',
      'hhsssswes.',
      'hhssssses.',
      '.hsSsssss.',
      '..sSsss...',
    ],
  },
  // Kapuze mit Schutzbrille (Scharfschütze)
  hood: {
    anchor: [4, 9],
    rows: [
      '..1111....',
      '.133311...',
      '13331111..',
      '1331111ss.',
      '131vvvvvv.',
      '131vwvvvv.',
      '1311sssss.',
      '1111ssSss.',
      '.111sSss..',
      '..22ss....',
    ],
  },
  // Roboterkopf mit rotem Auge
  robot: {
    anchor: [4, 9],
    rows: [
      '.....3....',
      '.....2....',
      '..111111..',
      '.13311111.',
      '.1311aaa12',
      '.131awwa12',
      '.1311aaa12',
      '.11111112.',
      '..222222..',
      '...2.2....',
    ],
  },
  // Gehörnter Plünderer (Boss)
  raider: {
    anchor: [4, 9],
    rows: [
      'w.......w.',
      '3w.....w3.',
      '.3111113..',
      '.1333111..',
      '1331111ss.',
      '1311sssss.',
      '11ssssese.',
      '11sssssss.',
      '.1sSmmmS..',
      '..sSSss...',
    ],
  },
};

export const TORSOS = {
  armor: {
    anchor: [3, 8],
    shoulder: [3, 1],
    neck: [3, 0],
    rows: [
      '.11111.',
      '1331111',
      '1331a12',
      '1311112',
      '1111122',
      '.11122.',
      'bbbbbbb',
      '.ppppp.',
      '.ppppp.',
    ],
  },
  coat: {
    anchor: [3, 8],
    shoulder: [3, 1],
    neck: [3, 0],
    rows: [
      '.11111.',
      '1331a11',
      '133aaa1',
      '1311a12',
      '1311112',
      '1111122',
      'bbbbbbb',
      '1ppppp2',
      '1ppppp2',
    ],
  },
  robot: {
    anchor: [3, 8],
    shoulder: [3, 1],
    neck: [3, 0],
    rows: [
      '.11111.',
      '1333112',
      '13aaa12',
      '13awa12',
      '13aaa12',
      '1111122',
      '.2222..',
      '..pp...',
      '.pppp..',
    ],
  },
  brute: {
    anchor: [4, 9],
    shoulder: [4, 1],
    neck: [4, 0],
    rows: [
      '..11111..',
      '.1333111.',
      '133311112',
      '1331a1112',
      '131aaa112',
      '13111a122',
      '111111122',
      'bbbbbbbbb',
      '.ppppppp.',
      '.ppppppp.',
    ],
  },
};

// Schulterpanzer, sitzt über dem vorderen Arm
export const PAULDRONS = {
  plate: { anchor: [1, 1], rows: ['.33.', '3311', '1112', '.22.'] },
  spiked: { anchor: [1, 1], rows: ['..w.', '.33w', '3311', '1112', '.22.'] },
};

// Waffen zeigen nach rechts. grip = Griff (an der Hand), tip = Mündung.
export const WEAPONS = {
  rifle: {
    grip: [3, 2],
    tip: [11, 1],
    rows: ['....22......', '22111111113w', '2211aa1.....', '..1.........'],
    pal: { 1: '#59607a', 2: '#3a3f55', 3: '#8d96b5', a: '#3ee0ff', w: '#ffffff' },
  },
  longRifle: {
    grip: [3, 2],
    tip: [15, 1],
    rows: ['....22.2........', '2211111111111113', '22111aa.........', '..1.............'],
    pal: { 1: '#4a3f6b', 2: '#2e2650', 3: '#3ee0ff', a: '#c46bff' },
  },
  pistol: {
    grip: [1, 2],
    tip: [6, 1],
    rows: ['.2222..', '211113w', '21.....', '2......'],
    pal: { 1: '#8d96b5', 2: '#4a4f66', 3: '#ffcf5c', w: '#ffffff' },
  },
  baton: {
    grip: [1, 1],
    tip: [10, 1],
    rows: ['.........w.', '22aaaaaaaaw', '.........w.'],
    pal: { 2: '#3a3f55', a: '#7fd8ff', w: '#ffffff' },
  },
  blaster: {
    grip: [2, 2],
    tip: [9, 1],
    rows: ['..222.....', '2111111ww.', '21aa1.....', '22........'],
    pal: { 1: '#7a4b2a', 2: '#3e2616', a: '#ff4d4d', w: '#ffcf5c' },
  },
  claw: {
    grip: [0, 1],
    tip: [5, 1],
    rows: ['..33.', '11113', '..33.'],
    pal: { 1: '#6b7290', 3: '#c7cde0' },
  },
};

export const SHIELDS = {
  energy: {
    anchor: [1, 4],
    rows: ['.33.', '3ww1', '3w11', '3111', '3111', '3112', '.12.', '..2.'],
    pal: { 1: '#3f7fe0', 2: '#284f99', 3: '#9fd0ff', w: '#e6f4ff' },
  },
};

// Rucksäcke und Rückenteile (hinter dem Körper)
export const BACKS = {
  pack: { anchor: [3, 0], rows: ['.222.', '21112', '21a12', '21112', '22222', '.222.'] },
  packHD: {
    anchor: [6, 0],
    rows: [
      '...4444....',
      '..422224...',
      '.42111124..',
      '4211111124.',
      '4213333124.',
      '421aaaa124.',
      '4211111124.',
      '4211111124.',
      '4221111224.',
      '.42222224..',
      '..444444...',
    ],
  },
};

// ---------- Detailstufe 3: doppelte Auflösung (Beispiel Soldat) ----------

HEADS.helmetHD = {
  anchor: [8, 17],
  rows: [
    '.......111111.......',
    '.....1133333311.....',
    '....133333333111....',
    '...13333331111111...',
    '..1333311111111111..',
    '..13331111111VVVVV1.',
    '.1333111111VvvvvvvV.',
    '.133111111VvwwvvvvvV',
    '.13311111VvwwvvvvvvV',
    '.1311a111VvvvvvvvvvV',
    '.1311a111VvvvvvvvvV2',
    '.131111111VvvvvvvV22',
    '.11111111112VVVVV22.',
    '.1111111111222222222',
    '..11111111122222222.',
    '..21111112222224444.',
    '...222222224444.....',
    '....44444444........',
  ],
};

TORSOS.armorHD = {
  anchor: [7, 17],
  shoulder: [7, 3],
  neck: [7, 0],
  rows: [
    '....111111....',
    '..1133333311..',
    '.133333311111.',
    '.1333311111112',
    '13333111111122',
    '1333111aa11122',
    '133111aaaa1122',
    '13311111a11122',
    '13111111111222',
    '11111111112222',
    '.111111122222.',
    '.11111222224..',
    'bbbbbbbbbbbbbb',
    'bbbBBbbbbbbbbb',
    '.pppppppppppp.',
    '.ppppppppppqq.',
    '.pppppppppqqq.',
    '.ppppppppqqqq.',
  ],
};

PAULDRONS.plateHD = {
  anchor: [3, 2],
  rows: ['..3333..', '.333333.', '33311111', '31111112', '11111122', '.112222.', '..2222..'],
};

WEAPONS.rifleHD = {
  grip: [6, 3],
  tip: [24, 2],
  rows: [
    '........2222.............',
    '..22..22111122...........',
    '2222111111111111111133333',
    '22221111aaaa1111111112222',
    '2222111.....22...........',
    '..22........22...........',
    '............2............',
  ],
  pal: { 1: '#59607a', 2: '#3a3f55', 3: '#a9b2cf', a: '#3ee0ff', w: '#ffffff' },
};

// ---------- Klassen-Silhouetten ----------

// Wächter: breiter Panzer
TORSOS.bulwark = {
  anchor: [5, 9],
  shoulder: [5, 1],
  neck: [5, 0],
  rows: [
    '..1111111..',
    '.133333111.',
    '13333111112',
    '1331aaa1112',
    '1311a1a1122',
    '1311aaa1122',
    '11111111222',
    '.111112222.',
    'bbbbbbbbbbb',
    '.ppppppppp.',
  ],
};
HEADS.bulwark = {
  anchor: [5, 9],
  rows: [
    '...111111...',
    '..13333111..',
    '.1333111111.',
    '133111111111',
    '1311aaaaaaa1',
    '131111111112',
    '111111111122',
    '111111112222',
    '.1111222222.',
    '..222222....',
  ],
};
PAULDRONS.tower = { anchor: [2, 2], rows: ['..33...', '.3333..', '333111.', '3311112', '1111122', '.11222.', '..22...'] };
SHIELDS.tower = {
  anchor: [2, 7],
  rows: [
    '.3333.',
    '3wwww1',
    '3w3311',
    '3w3111',
    '331111',
    '3311a1',
    '311aa1',
    '3111a1',
    '311111',
    '311112',
    '311122',
    '.11222',
    '..122.',
  ],
  pal: { 1: '#3f7fe0', 2: '#284f99', 3: '#9fd0ff', w: '#e6f4ff', a: '#ffcf5c' },
};

// Sanitäter: schlanker Mantel mit Schößen
TORSOS.slimCoat = {
  anchor: [3, 8],
  shoulder: [3, 1],
  neck: [3, 0],
  rows: ['.1111.', '133a11', '13aaa1', '131a12', '131112', '131112', '111122', 'bbbbbb', '1pppp2'],
};
export const TAILS = {
  coat: { anchor: [3, 0], rows: ['1111112', '1311112', '13111.2', '131...2', '11....2'] },
  coatFlap: { anchor: [3, 0], rows: ['1111112', '1311112', '1311.12', '.31..12', '.1....2'] },
};

// Begleitdrohne des Sanitäters (schwebt hinter der Schulter)
export const COMPANIONS = {
  medDrone: {
    anchor: [3, 3],
    rows: ['..22..', '.1aa1.', '11aw11', '311113', '.2..2.'],
    pal: { 1: '#eef2f8', 2: '#b7c1d6', 3: '#ff4d6d', a: '#ff4d6d', w: '#ffffff' },
  },
};

// Scharfschütze: Umhang (zwei Flatter-Stellungen) und Schal
BACKS.cape = { anchor: [2, 0], rows: ['.11.', '1111', '1112', '1112', '1112', '1122', '1122', '1122', '1122', '.122', '.122', '..22'] };
BACKS.capeFlap = { anchor: [2, 0], rows: ['.11.', '1111', '1112', '11122', '11122', '111222', '111222', '.11222', '.11222', '..1222', '...122', '....22'] };
HEADS.hoodScarf = {
  anchor: [4, 9],
  rows: [
    '..1111....',
    '.133311...',
    '13331111..',
    '1331111ss.',
    '131vvvvvv.',
    '131vwvvvv.',
    '1311sssss.',
    '1311aaaaa.',
    '.11aaaaaa.',
    '..aaa22...',
  ],
};

// ---------- Kriegerischer Look ----------

// Jetpack (hinten) mit zwei Düsen; Flammen zeichnet das Rig dazu
BACKS.jetpack = {
  anchor: [3, 0],
  nozzles: [[1, 9], [4, 9]],
  rows: ['.2222.', '213312', '213112', '21aa12', '211112', '211112', '211112', '222222', '.2..2.', '.2..2.'],
};

// Kopfgeldjäger-Helm mit schmalem, schrägem Sehschlitz und Antenne
HEADS.hunter = {
  anchor: [4, 9],
  rows: [
    '.2........',
    '.2.11111..',
    '.213333111',
    '.1333111111',
    '1331111111',
    '131vvvvvvv',
    '1311111vv2',
    '111111a112',
    '.11112222.',
    '..2222....',
  ],
};

// Gefechtshelm des Sanitäters (statt Mütze)
HEADS.medicHelmet = {
  anchor: [4, 9],
  rows: [
    '..111111..',
    '.1333a111.',
    '.133aaa11.',
    '13311a1111',
    '1222222222',
    'hhhssssss.',
    'hhsssswes.',
    'hhssssses.',
    '.hsSsssss.',
    '..sSsss...',
  ],
};

WEAPONS.hunterPistol = {
  grip: [1, 2],
  tip: [8, 1],
  rows: ['.22222..', '21111133', '21a.....', '22......'],
  pal: { 1: '#4a4f5c', 2: '#2a2d36', 3: '#ff7a3d', a: '#ff7a3d' },
};

// ---------- Unterklassen, Techniker und Begleiter ----------

HEADS.welder = {
  anchor: [4, 9],
  rows: [
    '..111111..',
    '.13333111.',
    '1331111111',
    '1vvv1vvv11',
    '2vwv2vwv2.',
    'hhsssssss.',
    'hhsssswes.',
    'hhssssses.',
    '.hsSsssss.',
    '..sSsss...',
  ],
};

WEAPONS.launcher = {
  grip: [4, 3],
  tip: [13, 1],
  rows: ['..2222222222..', '.211111111113a', '2211111111113a', '22aa2...22....', '.2..2.........'],
  pal: { 1: '#4a5040', 2: '#2b2f25', 3: '#6b7360', a: '#e8742a' },
};
WEAPONS.cannon = {
  grip: [3, 3],
  tip: [14, 2],
  rows: ['...22222222222.', '..2111113131313', '2221111111111a3', '22211aa11313131', '.22222222222...'],
  pal: { 1: '#5a616d', 2: '#2d3038', 3: '#8f97a5', a: '#f2c230' },
};
WEAPONS.smg = {
  grip: [2, 2],
  tip: [9, 1],
  rows: ['..2222....', '2111111133', '211a2.....', '.2.2......'],
  pal: { 1: '#4a4f5c', 2: '#2a2d36', 3: '#ffb13d', a: '#ffb13d' },
};
WEAPONS.wrench = {
  grip: [1, 1],
  tip: [8, 1],
  rows: ['......33', '22111113', '......33'],
  pal: { 1: '#8f97a5', 2: '#5a3a2a', 3: '#c7cdd8' },
};

// Begleiter: 'air' schwebt hinter der Schulter, 'ground' steht vor den Füßen
COMPANIONS.medDrone.pos = 'air';
COMPANIONS.combatDrone = {
  pos: 'air',
  anchor: [3, 3],
  rows: ['.2222.', '213312', '21ee12', '222222', '.2..33'],
  pal: { 1: '#4a4f5c', 2: '#2a2d36', 3: '#8f97a5', e: '#ff3d3d' },
};
COMPANIONS.healDrone = { ...COMPANIONS.medDrone, pos: 'air' };
COMPANIONS.shieldDrone = {
  pos: 'air',
  anchor: [3, 3],
  rows: ['.3333.', '3wwww1', '31aa11', '.1111.', '..22..'],
  pal: { 1: '#3f7fe0', 2: '#284f99', 3: '#9fd0ff', w: '#e6f4ff', a: '#ffffff' },
};
COMPANIONS.turret = {
  pos: 'ground',
  anchor: [4, 9],
  rows: [
    '..2222....',
    '.2111133aa',
    '.21aa1132.',
    '.2111112..',
    '..2222....',
    '...22.....',
    '..2112....',
    '.211112...',
    '22.22.22..',
    '2..22..2..',
  ],
  pal: { 1: '#6f7784', 2: '#2d3038', 3: '#a3abb8', a: '#f2c230' },
};
