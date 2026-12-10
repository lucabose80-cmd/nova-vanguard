// Fraktions-Looks: jede Herkunft hat ein eigenes Rüstungsset (Helme, Torso, Schulter, Rücken),
// eigene Farben und eigene Körperproportionen. Die Klasse bleibt an Ausrüstung und Haltung
// erkennbar (Schild, Langgewehr, Drohne, Jetpack, Geschütz), die Fraktion an Silhouette und Farbe.
//
// Farbschlüssel wie in parts.js, zusätzlich: c Kamm/Tuch/Stacheln, k sehr dunkel (Fugen, Schlitze).
import { HEADS, TORSOS, PAULDRONS, BACKS } from './parts.js';

// ---------- Terranische Legion: Kammhelm, Messingbesatz, breite Schulterplatten ----------
HEADS.legion = {
  anchor: [4, 9],
  rows: [
    '.ccccc....',
    'cc1111111.',
    'c133311111',
    '.1333111aa',
    '1331vvvvva',
    '131vvwvvv.',
    '1311111aa.',
    '11111aaa2.',
    '.1112222..',
    '..2ss.....',
  ],
};
HEADS.legionHeavy = {
  anchor: [5, 9],
  rows: [
    '..ccccccc...',
    '.cc1111111..',
    'c.133311111.',
    '.13331111111',
    '1331vvvvvvv1',
    '131111111112',
    '1311aa1aa122',
    '111111112222',
    '.1111222222.',
    '..222222....',
  ],
};
TORSOS.legion = {
  anchor: [3, 8],
  shoulder: [3, 1],
  neck: [3, 0],
  rows: ['.11111.', '13a1a11', '133a112', '1311112', '1111122', '.a1a22.', 'bbbbbbb', '.ppppp.', '.ppppp.'],
};
PAULDRONS.legion = { anchor: [2, 1], rows: ['.aaa.', 'a3331', '33111', '11112', '.122.'] };

// ---------- Kriegsandroiden: kantige Köpfe, Leuchtbalken, Energiezelle mit Antenne ----------
HEADS.synth = {
  anchor: [4, 9],
  rows: [
    '...3......',
    '...2......',
    '.11111111.',
    '1333111112',
    '1331111112',
    '131aaaaaaw',
    '1311111112',
    '131k1k1k22',
    '.1112222..',
    '..2kk.....',
  ],
};
HEADS.synthHeavy = {
  anchor: [5, 9],
  rows: [
    '....1111....',
    '..11333111..',
    '.1333111111.',
    '13311111111.',
    '1311111aaw1.',
    '131111aaaa12',
    '131111111122',
    '1k1k1k1k1122',
    '.1111222222.',
    '..2kk222....',
  ],
};
HEADS.synthOptic = {
  anchor: [4, 9],
  rows: [
    '.3........',
    '.2111111..',
    '13331111..',
    '1331111kkk',
    '131111aaaw',
    '1311111kkk',
    '1311111122',
    '.111112222',
    '..122222..',
    '..2kk.....',
  ],
};
PAULDRONS.synth = { anchor: [1, 1], rows: ['.333.', '3a111', '31112', '.122.'] };
BACKS.powercell = { anchor: [3, 2], rows: ['...3.', '...2.', '.222.', '21a12', '21a12', '21a12', '21112', '.222.'] };

// ---------- Xeno-Söldner: lange Schädel mit Kamm, Chitinplatten, Rückenstacheln ----------
HEADS.xeno = {
  anchor: [4, 9],
  rows: [
    'cc.........',
    '.ccsssss...',
    '..csssssss.',
    '.ccssssssss',
    'ccSssssees.',
    '.cSssssee..',
    '..SSssssss.',
    '...SSsaas..',
    '....SSsS...',
    '....sS.....',
  ],
};
HEADS.xenoHeavy = {
  anchor: [5, 9],
  rows: [
    '..........3.',
    '...1111..33.',
    '..13331133..',
    '.133311111..',
    '1331111111..',
    '131111eee1..',
    '13111aaaa12.',
    '1111111122..',
    '.11112222...',
    '..22SSS.....',
  ],
};
TORSOS.carapace = {
  anchor: [3, 8],
  shoulder: [3, 1],
  neck: [3, 0],
  rows: ['.11111.', '1333112', '1222222', '1331112', '1222222', '.13112.', '.a2a2a.', '.ppppp.', '.ppppp.'],
};
PAULDRONS.chitin = { anchor: [1, 2], rows: ['...c', '..cc', '.33c', '3311', '1112', '.22.'] };
BACKS.spines = { anchor: [4, 3], rows: ['c.....', '.c..c.', '..cc.c', '..ccc.', '..111.', '..11..'] };

// ---------- Randwelt-Piraten: Kopftuch, Atemmaske, Schrott-Rüstung, Beutesack ----------
HEADS.raiderMask = {
  anchor: [4, 9],
  rows: [
    '...cccc...',
    '..cccccc..',
    'cccc3cccc.',
    'c.chsssss.',
    'c..hsvvvv.',
    '...hsvwvv.',
    '...hs1111k',
    '....s1aa1k',
    '....S111k.',
    '...sS.....',
  ],
};
HEADS.pirateHeavy = {
  anchor: [5, 9],
  rows: [
    '.w..........',
    '.31.111111..',
    '..13333111..',
    '.1333111111.',
    '133111111112',
    '1311vvv1vv12',
    '1311111111a2',
    '1a11a11a1122',
    '.1111222222.',
    '..222222....',
  ],
};
TORSOS.scrap = {
  anchor: [3, 8],
  shoulder: [3, 1],
  neck: [3, 0],
  rows: ['.11111.', '13a1112', '131a112', '1311a12', '11111a2', '.1112a.', 'bbbbbbb', '.ppppp.', '.p.ppp.'],
};
BACKS.scrapPack = { anchor: [3, 0], rows: ['.22..', '2112.', '21a12', '21112', '2a112', '22222', '.c.c.', '.c...'] };

// ---------- Zuordnung ----------
// heads: Kopf je Klasse (default für alle übrigen). torso/pauldron/back ersetzen nur die
// Standardteile der Klasse (armor, plate/spiked, pack), damit Bollwerk, Mantel, Umhang und
// Jetpack als Klassenmerkmal erhalten bleiben. keepAccent: Klassen mit eigenem Signalzeichen.
export const ORIGIN_LOOKS = {
  terran: {
    heads: { soldier: 'legion', guardian: 'legionHeavy', engineer: 'legion', hunter: 'legion' },
    torso: 'legion', pauldron: 'legion',
    pal: { 1: '#3f5675', 2: '#2a3a52', 3: '#7591b8', a: '#d9a93a', v: '#ff5a3a', w: '#ffd2c2', c: '#c0302a', k: '#1a2030', b: '#2a2420', p: '#2a3a52' },
    limbs: { arm: '#3f5675', armShade: '#2a3a52', hand: '#2a2420', handShade: '#1d1915', leg: '#2a3a52', legShade: '#1f2b3d', boot: '#1f1b17', bootShade: '#15120f' },
    shieldPal: { 1: '#3f5675', 2: '#2a3a52', 3: '#7591b8', w: '#d9e4f5', a: '#d9a93a' },
  },
  android: {
    heads: { default: 'synth', guardian: 'synthHeavy', sniper: 'synthOptic' },
    torso: 'robot', pauldron: 'synth', back: 'powercell',
    pal: { 1: '#8a93a3', 2: '#565e6e', 3: '#c9d1de', a: '#3ee0ff', v: '#3ee0ff', w: '#e6fdff', k: '#1d2028', s: '#8a93a3', S: '#565e6e', b: '#3a3f4a', p: '#4a515e', h: '#565e6e', H: '#3a3f4a', e: '#3ee0ff' },
    limbs: { arm: '#565e6e', armShade: '#3a3f4a', fore: '#8a93a3', foreShade: '#5f6878', hand: '#c9d1de', handShade: '#8a93a3', leg: '#4a515e', legShade: '#333843', boot: '#2d3038', bootShade: '#1f2127' },
    skeleton: { legW: -1 },
    shieldPal: { 1: '#3a8fb0', 2: '#24607a', 3: '#8fe8ff', w: '#e6fdff', a: '#ffffff' },
  },
  xeno: {
    heads: { default: 'xeno', guardian: 'xenoHeavy', sniper: 'hoodScarf' },
    torso: 'carapace', pauldron: 'chitin', back: 'spines', backAll: true,
    pal: { 1: '#5b3f7a', 2: '#3c2856', 3: '#8f6bb8', a: '#9dff3d', v: '#9dff3d', w: '#e9ffc9', c: '#7a4fa8', k: '#1d1428', s: '#7fb89a', S: '#4f8a6e', e: '#ffe066', b: '#3c2856', p: '#3c2856' },
    limbs: { arm: '#7fb89a', armShade: '#4f8a6e', fore: '#5b3f7a', foreShade: '#3c2856', hand: '#7fb89a', handShade: '#4f8a6e', leg: '#3c2856', legShade: '#2a1c3d', boot: '#4f8a6e', bootShade: '#36614c' },
    skeleton: { thigh: 1, shin: 1, upper: 1 },
    shieldPal: { 1: '#5b3f7a', 2: '#3c2856', 3: '#8f6bb8', w: '#c9b0e8', a: '#9dff3d' },
  },
  pirate: {
    heads: { default: 'raiderMask', guardian: 'pirateHeavy', hunter: 'hunter', sniper: 'hoodScarf' },
    torso: 'scrap', pauldron: 'spiked', back: 'scrapPack',
    pal: { 1: '#8a4a2e', 2: '#5e3020', 3: '#b87050', a: '#e8c23a', v: '#ffb13d', w: '#fff1c9', c: '#b8302a', k: '#2a1a14', s: '#e8b48a', S: '#c98f6a', h: '#3a2a1e', H: '#2a1d14', b: '#3a2a1e', p: '#4a4236' },
    limbs: { arm: '#8a4a2e', armShade: '#5e3020', fore: '#5a4632', foreShade: '#3d2f22', hand: '#3a2a1e', handShade: '#2a1d14', leg: '#4a4236', legShade: '#352f26', boot: '#2a1f1a', bootShade: '#1d1512' },
    shieldPal: { 1: '#7a6a5a', 2: '#4f4338', 3: '#a8988a', w: '#d9cfb0', a: '#e8742a' },
  },
};

const STD_TORSO = ['armor'];
const STD_PAULDRON = ['plate', 'spiked'];
const STD_BACK = ['pack'];
// Klassen, deren Akzentfarbe ein Signalzeichen ist (Sanitäterkreuz)
const KEEP_ACCENT = { medic: true };

/** Wendet den Fraktions-Look auf eine fertige Klassen-/Unterklassen-Definition an. */
export function applyOriginLook(def, classId, origin) {
  const look = ORIGIN_LOOKS[origin];
  if (!look) return def;
  const out = { ...def };
  const head = look.heads[classId] ?? look.heads.default;
  if (head && HEADS[head]) out.head = head;
  if (look.torso && STD_TORSO.includes(def.torso)) out.torso = look.torso;
  if (look.pauldron && STD_PAULDRON.includes(def.pauldron)) out.pauldron = look.pauldron;
  if (look.back && (STD_BACK.includes(def.back) || (look.backAll && !def.back))) out.back = look.back;
  const pal = { ...def.pal, ...look.pal };
  if (KEEP_ACCENT[classId]) pal.a = def.pal.a;
  out.pal = pal;
  out.limbs = { ...def.limbs, ...look.limbs };
  if (look.skeleton) {
    const sk = { thigh: 5, shin: 5, upper: 4, fore: 4, legW: 3, armW: 2, ...def.skeleton };
    for (const [k, v] of Object.entries(look.skeleton)) sk[k] = Math.max(1, sk[k] + v);
    out.skeleton = sk;
  }
  if (def.shield && look.shieldPal) out.shieldPal = { ...def.shieldPal, ...look.shieldPal };
  return out;
}
