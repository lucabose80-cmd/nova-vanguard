// Fraktions-Looks: jede Herkunft hat ein eigenes Rüstungsset (Helme, Torso, Schulter, Rücken),
// eigene Farben und eigene Körperproportionen. Die Klasse bleibt an Ausrüstung und Haltung
// erkennbar (Schild, Langgewehr, Drohne, Jetpack, Geschütz), die Fraktion an Silhouette und Farbe.
//
// Farbschlüssel wie in parts.js, zusätzlich: c Kamm/Tuch/Stacheln, k sehr dunkel (Fugen, Schlitze).
import { HEADS, TORSOS, PAULDRONS, BACKS, WEAPONS } from './parts.js';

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


// ---------- Aschenorden: Kutte mit Kapuze, glühende Schlitzmaske, Glutklinge ----------
HEADS.ashHood = {
  anchor: [4, 9],
  rows: [
    '...1111...',
    '..133311..',
    '.13331111.',
    '1333111kk.',
    '1331kvvvv.',
    '131kkwvvk.',
    '1311kkkkk.',
    '11111kkk2.',
    '.1111122..',
    '..122.....',
  ],
};
HEADS.ashHelm = {
  anchor: [5, 9],
  rows: [
    '.3........3.',
    '.33.1111.33.',
    '..1333311a..',
    '.1333111111.',
    '133111kkkkk1',
    '1311kvvvvvk2',
    '13111kkkkk22',
    '111111112222',
    '.1111222222.',
    '..222222....',
  ],
};
TORSOS.robe = {
  anchor: [3, 8],
  shoulder: [3, 1],
  neck: [3, 0],
  rows: ['.11111.', '133a111', '13a1112', '1a11112', 'a111122', '1111122', 'bbbabbb', '1ppppp2', '1ppppp2'],
};
PAULDRONS.ash = { anchor: [1, 1], rows: ['.33.', '3a11', '1112', '.22.'] };
WEAPONS.emberBlade = {
  grip: [1, 1],
  tip: [11, 1],
  rows: ['...........', '22awwwwwwwv', '.2.........'],
  pal: { 2: '#3a3430', a: '#ff9e3d', w: '#ffd27a', v: '#fff1c9' },
};

// ---------- Helix-Konzern: glatte weiße Panzerung, Sensorstreifen, schlanker Tornister ----------
HEADS.helix = {
  anchor: [4, 9],
  rows: [
    '...11111..',
    '..1333311.',
    '.13331111.',
    '1333111111',
    '133111vvvv',
    '13111vwvv2',
    '1311111112',
    '.1111a1122',
    '..11122...',
    '..2kk.....',
  ],
};
HEADS.helixHeavy = {
  anchor: [5, 9],
  rows: [
    '...111111...',
    '..13333111..',
    '.1333111111.',
    '133311111111',
    '1331vvvvvvv1',
    '131vvwvvvvv2',
    '131111111122',
    '1111a1a11222',
    '.1111222222.',
    '..2kk222....',
  ],
};
TORSOS.helix = {
  anchor: [3, 8],
  shoulder: [3, 1],
  neck: [3, 0],
  rows: ['.11111.', '1333112', '133a112', '13aaa12', '1311122', '.11122.', 'bbbabbb', '.ppppp.', '.ppppp.'],
};
PAULDRONS.helix = { anchor: [1, 1], rows: ['.333.', '33311', '1a112', '.122.'] };
BACKS.helixPack = { anchor: [2, 0], rows: ['.22.', '2112', '21a2', '21a2', '2112', '.22.'] };

// ---------- Freihändler-Gilde: Kappe mit Schutzbrille, Händlerweste, Frachtkiste ----------
HEADS.trader = {
  anchor: [4, 9],
  rows: [
    '...1111...',
    '..133111..',
    '.13311111.',
    '.awwaawwa.',
    '..sssssss.',
    '..Sssssess',
    '..Sssssss.',
    '...Scccccc',
    '....cccc..',
    '....sS....',
  ],
};
HEADS.traderHeavy = {
  anchor: [5, 9],
  rows: [
    '.....w......',
    '...11a111...',
    '..13333111..',
    '.1333111111.',
    '133111111111',
    '1311vvvvvvv1',
    '13111vwvv112',
    '1111aa1aa122',
    '.1111222222.',
    '..222222....',
  ],
};
TORSOS.trader = {
  anchor: [3, 8],
  shoulder: [3, 1],
  neck: [3, 0],
  rows: ['.11111.', '1c3c112', '1c11c12', '1a11a12', '1111112', '.1a1a2.', 'bbbabbb', '.ppppp.', '.ppppp.'],
};
BACKS.crate = { anchor: [3, 0], rows: ['22222', '2a3a2', '21112', '2a1a2', '22222'] };

// ---------- Grenzsiedler-Miliz: Grubenhelm mit Stirnlampe, Arbeitsjacke, Halstuch ----------
HEADS.miner = {
  anchor: [4, 9],
  rows: [
    '...1111...',
    '..133311..',
    '.13331111w',
    '1aaaaaaaaw',
    '..sssssss.',
    '..Sssssess',
    '..Sssssss.',
    '...Scccc..',
    '....ccc...',
    '....sS....',
  ],
};
HEADS.welder = {
  anchor: [5, 9],
  rows: [
    '...111111...',
    '..13333111..',
    '.1333111111.',
    '133111111111',
    '13111kkkkkk1',
    '1311kvvvvvk2',
    '13111kkkkk12',
    '1111aa111122',
    '.1111222222.',
    '..222222....',
  ],
};
TORSOS.workwear = {
  anchor: [3, 8],
  shoulder: [3, 1],
  neck: [3, 0],
  rows: ['.11111.', '13c1112', '131c112', '1311c12', '11111c2', '.11122.', 'bbbbbbb', '.ppppp.', '.ppppp.'],
};
PAULDRONS.pad = { anchor: [1, 1], rows: ['.cc.', 'c111', '1112', '.22.'] };
BACKS.toolPack = { anchor: [3, 2], rows: ['...3.', '...3.', '.222.', '21112', '2a112', '21112', '.222.'] };

// ---------- Schattensyndikat: glatte Maske mit Magenta-Schlitz, Mantel mit hohem Kragen ----------
HEADS.shade = {
  anchor: [4, 9],
  rows: [
    '...kkkk...',
    '..kkkkkk..',
    '.kk11111..',
    '.k1333111.',
    '.k1331111.',
    '..1vvvvvv.',
    '..1111111.',
    '..k11111..',
    '...cccc...',
    '...cc.....',
  ],
};
HEADS.shadeHeavy = {
  anchor: [5, 9],
  rows: [
    '...111111...',
    '..13333111..',
    '.1333111111.',
    '133111111111',
    '131111111111',
    '1311vvvvvvv2',
    '131111111122',
    '.c1111112222',
    '.cc11222222.',
    '..cc2222....',
  ],
};
TORSOS.coat = {
  anchor: [3, 8],
  shoulder: [3, 1],
  neck: [3, 0],
  rows: ['.ccccc.', 'c31a11c', '13a1112', '1a11112', '1111112', '1111122', 'bbbabbb', '1ppppp2', '1ppppp2'],
};
PAULDRONS.shade = { anchor: [1, 1], rows: ['.kk.', 'k111', '1112', '.22.'] };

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
  order: {
    heads: { default: 'ashHood', guardian: 'ashHelm' },
    torso: 'robe', pauldron: 'ash', robe: true,
    // Nahkämpfer tragen die Glutklinge statt Gewehr
    weapons: { soldier: 'emberBlade', guardian: 'emberBlade', hunter: 'emberBlade' },
    pal: { 1: '#6b6560', 2: '#45403c', 3: '#9a948c', a: '#ff7a2a', v: '#ff9e3d', w: '#fff1c9', c: '#3a3430', k: '#1f1b19', s: '#d9b08a', S: '#b48a66', b: '#3a3430', p: '#45403c' },
    limbs: { arm: '#6b6560', armShade: '#45403c', fore: '#3a3430', foreShade: '#2a2522', hand: '#2a2522', handShade: '#1f1b19', leg: '#45403c', legShade: '#332f2c', boot: '#2a2522', bootShade: '#1f1b19' },
    shieldPal: { 1: '#5a524a', 2: '#3a3430', 3: '#8a8278', w: '#ffd27a', a: '#ff7a2a' },
  },
  helix: {
    heads: { default: 'helix', guardian: 'helixHeavy' },
    torso: 'helix', pauldron: 'helix', back: 'helixPack',
    pal: { 1: '#d8dee6', 2: '#9aa6b4', 3: '#ffffff', a: '#2fd6c4', v: '#2fd6c4', w: '#e6fffb', k: '#2a3038', s: '#d8dee6', S: '#9aa6b4', b: '#3a4048', p: '#3a4048', e: '#2fd6c4' },
    limbs: { arm: '#d8dee6', armShade: '#9aa6b4', fore: '#3a4048', foreShade: '#2a3038', hand: '#3a4048', handShade: '#2a3038', leg: '#3a4048', legShade: '#2a3038', boot: '#d8dee6', bootShade: '#9aa6b4' },
    shieldPal: { 1: '#d8dee6', 2: '#9aa6b4', 3: '#ffffff', w: '#e6fffb', a: '#2fd6c4' },
  },
  guild: {
    heads: { default: 'trader', guardian: 'traderHeavy' },
    torso: 'trader', back: 'crate',
    pal: { 1: '#2f6b4f', 2: '#1f4a37', 3: '#5c9a78', a: '#e8b84a', v: '#ffd27a', w: '#fff4d6', c: '#e8dcc0', k: '#14261d', b: '#3a2e20', p: '#2a3a30', e: '#2a1d14' },
    limbs: { arm: '#e8dcc0', armShade: '#b8ab90', fore: '#2f6b4f', foreShade: '#1f4a37', hand: '#5a4632', handShade: '#3d2f22', leg: '#3a4a3e', legShade: '#28342b', boot: '#3a2e20', bootShade: '#271f16' },
    shieldPal: { 1: '#2f6b4f', 2: '#1f4a37', 3: '#5c9a78', w: '#fff4d6', a: '#e8b84a' },
  },
  militia: {
    heads: { default: 'miner', guardian: 'welder', sniper: 'hoodScarf' },
    torso: 'workwear', pauldron: 'pad', back: 'toolPack',
    pal: { 1: '#6b6a3a', 2: '#4a4928', 3: '#9a9660', a: '#d94a2a', v: '#ffd98a', w: '#fffbe6', c: '#c0392b', k: '#24231a', s: '#d9a87e', S: '#b0805c', b: '#4a3524', p: '#4a4632', e: '#2a1d14' },
    limbs: { arm: '#6b6a3a', armShade: '#4a4928', fore: '#8a7a5a', foreShade: '#5e533e', hand: '#5a4632', handShade: '#3d2f22', leg: '#4a4632', legShade: '#353224', boot: '#3a2a1c', bootShade: '#271c12' },
    skeleton: { legW: 1 },
    shieldPal: { 1: '#7a7468', 2: '#4f4b42', 3: '#a8a294', w: '#e6e0cf', a: '#d94a2a' },
  },
  syndicate: {
    heads: { default: 'shade', guardian: 'shadeHeavy' },
    torso: 'coat', pauldron: 'shade', robe: true,
    pal: { 1: '#3a3a46', 2: '#24242c', 3: '#62627a', a: '#ff3d9a', v: '#ff3d9a', w: '#ffd0e8', c: '#1c1c24', k: '#121218', s: '#c9b8b0', S: '#9c8a82', b: '#1c1c24', p: '#24242c', e: '#ff3d9a' },
    limbs: { arm: '#3a3a46', armShade: '#24242c', fore: '#2a2a34', foreShade: '#1c1c24', hand: '#1c1c24', handShade: '#121218', leg: '#24242c', legShade: '#1a1a20', boot: '#1c1c24', bootShade: '#121218' },
    shieldPal: { 1: '#3a3a46', 2: '#24242c', 3: '#62627a', w: '#ffd0e8', a: '#ff3d9a' },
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
  // Kutte: Schöße wie beim Sanitätermantel, außer bei Bollwerk und Fliegern
  if (look.robe && !def.tail && classId !== 'guardian' && !def.hover) { out.tail = 'coat'; out.tailFlap = 'coatFlap'; }
  const wpn = look.weapons?.[classId];
  if (wpn && WEAPONS[wpn] && ['rifle', 'baton', 'hunterPistol', 'pistol'].includes(def.weapon)) {
    out.weapon = wpn;
    out.stance = 'melee';
    out.tilt = -60;
  }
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
