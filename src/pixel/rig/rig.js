// Baukasten-Rig: Figuren aus Teilen auf einem gemeinsamen Skelett.
// Ein Skelett, viele Figuren: neue Figuren entstehen nur aus Teilen + Palette.
import { Bitmap, rotateGrid, rotatePoint } from './bitmap.js';
import { HEADS, TORSOS, PAULDRONS, WEAPONS, SHIELDS, BACKS, TAILS, COMPANIONS } from './parts.js';
import { shadeLayer, selOutline, tint } from './shading.js';
import { applyOriginLook } from './factionLooks.js';

// Gefechtsspuren: ein paar helle Kratzer und dunkle Flecken an festen Stellen
function wear(bm, n) {
  const pts = [];
  for (let i = 0; i < bm.px.length; i++) if (bm.px[i]) pts.push(i);
  if (!pts.length) return;
  for (let k = 0; k < n; k++) {
    const i = pts[Math.floor(((k * 7919 + 104729) % 1000) / 1000 * pts.length)];
    bm.px[i] = tint(bm.px[i], k % 2 ? -0.35 : 0.3);
  }
}

const OUTLINE = '#1a1028';
// Grundmaße bei Auflösung 1; Figuren mit res 2 bekommen alles doppelt
const BASE = { W: 44, H: 46, GROUND: 42, CX: 20 };
let W = BASE.W;
let H = BASE.H;
let GROUND = BASE.GROUND;
let CX = BASE.CX;

const rad = (d) => (d * Math.PI) / 180;
const dir = (deg, len) => [Math.sin(rad(deg)) * len, Math.cos(rad(deg)) * len];

/** Setzt eine Pose zu einem Bild zusammen. Pose-Winkel in Grad: 0 = nach unten, positiv = nach vorn. */
export function compose(def, pose, opts = {}) {
  const res = def.res ?? 1;
  W = BASE.W * res;
  H = BASE.H * res;
  GROUND = BASE.GROUND * res;
  CX = BASE.CX * res;
  const detail = opts.detail ?? def.detail ?? 2;
  const main = new Bitmap(W, H);
  // Jedes Teil wird auf eine eigene Ebene gezeichnet, schattiert und dann eingefügt
  let bm = main;
  const layer = (fn) => {
    bm = new Bitmap(W, H);
    fn();
    if (detail >= 2) shadeLayer(bm, res > 1 ? 0.8 : 1);
    for (let i = 0; i < bm.px.length; i++) if (bm.px[i]) main.px[i] = bm.px[i];
    bm = main;
  };
  const r = (v) => v * res;
  const sk0 = { thigh: 5, shin: 5, upper: 4, fore: 4, legW: 3, armW: 2, ...def.skeleton };
  const sk = { ...sk0, thigh: sk0.thigh * res, shin: sk0.shin * res, upper: sk0.upper * res, fore: sk0.fore * res, legW: Math.round(sk0.legW * (res > 1 ? res * 0.75 : 1)), armW: sk0.armW * res };
  const pal = def.pal;
  const lm = def.limbs;

  // Beine: Hüfthöhe so wählen, dass der tiefste Fuß den Boden berührt
  const leg = ([hip, knee]) => {
    const k = dir(hip, sk.thigh);
    const f = dir(hip - knee, sk.shin);
    return { knee: k, foot: [k[0] + f[0], k[1] + f[1]] };
  };
  const legs = def.hover && !pose.grounded ? { front: [18, 40], back: [-4, 48] } : pose.legs;
  const lf = leg(legs.front);
  const lb = leg(legs.back);
  const hipX = CX + (pose.dx ?? 0) * res;
  const hipY = GROUND - Math.max(lf.foot[1], lb.foot[1]) - res;

  const torso = TORSOS[def.torso];
  const head = HEADS[def.head];
  const lean = (pose.lean ?? 0) * res;
  const tx = hipX + Math.round(lean / 2);
  const shoulder = [tx + torso.shoulder[0] - torso.anchor[0] + Math.round(lean / 2), hipY + torso.shoulder[1] - torso.anchor[1]];
  const neck = [tx + torso.neck[0] - torso.anchor[0] + Math.round(lean / 2), hipY + torso.neck[1] - torso.anchor[1]];

  const drawLeg = (L, ox, shade) => {
    const hx = hipX + ox;
    const hy = hipY;
    const kx = hx + L.knee[0];
    const ky = hy + L.knee[1];
    const fx = hx + L.foot[0];
    const fy = hy + L.foot[1];
    const pants = shade ? lm.legShade : lm.leg;
    const boot = shade ? lm.bootShade : lm.boot;
    bm.line(hx, hy, kx, ky, sk.legW, () => pants);
    bm.line(kx, ky, fx, fy, sk.legW, (t) => (t > 0.45 ? boot : pants));
    // Fuß nach vorn
    for (let dx = -res; dx <= 2 * res; dx++) for (let dy = 1; dy <= res; dy++) bm.set(fx + dx, fy + dy, boot);
    if (res > 1) for (let dx = 0; dx <= 2 * res + 1; dx++) bm.set(fx + dx, fy + res, shade ? lm.bootShade : lm.sole ?? lm.bootShade);
  };

  const arm = ([sh, el], origin) => {
    const e = dir(sh, sk.upper);
    const hnd = dir(sh + el, sk.fore);
    const elbow = [origin[0] + e[0], origin[1] + e[1]];
    const hand = [elbow[0] + hnd[0], elbow[1] + hnd[1]];
    return { elbow, hand, foreAngle: sh + el };
  };
  const drawArm = (A, origin, shade) => {
    const sleeve = shade ? lm.armShade : lm.arm;
    const fore = shade ? lm.foreShade ?? lm.armShade : lm.fore ?? lm.arm;
    bm.line(origin[0], origin[1], A.elbow[0], A.elbow[1], sk.armW, () => sleeve);
    bm.line(A.elbow[0], A.elbow[1], A.hand[0], A.hand[1], sk.armW, () => fore);
  };
  const drawHand = (A, shade) => {
    const c = shade ? lm.handShade : lm.hand;
    const n = res > 1 ? 3 : 2;
    for (let dx = 0; dx < n; dx++) for (let dy = 0; dy < n; dy++) bm.set(A.hand[0] + dx - (n > 2 ? 1 : 0), A.hand[1] + dy - (n > 2 ? 1 : 0), c);
  };

  const backOrigin = [shoulder[0] - res, shoulder[1] + res];
  const frontOrigin = [shoulder[0] + res, shoulder[1] + res];
  const ab = arm(pose.arms.back, backOrigin);
  const af = arm(pose.arms.front, frontOrigin);

  // Hinten
  layer(() => { drawArm(ab, backOrigin, true); drawHand(ab, true); });
  layer(() => drawLeg(lb, -res, true));
  layer(() => drawLeg(lf, res, false));
  const phase = pose.phase ?? 0;
  const companions = [].concat(def.companion ?? []);
  companions.forEach((name, ci) => {
    const cp = COMPANIONS[name];
    if (!cp || cp.pos === 'ground') return;
    const bob = (phase + ci * 2) % 4 < 2 ? 0 : 1;
    layer(() => bm.blit(cp.rows, cp.pal, shoulder[0] - (7 + ci * 6) * res, shoulder[1] - (7 - ci * 2) * res + bob, cp.anchor));
  });
  if (def.back) {
    const bk = BACKS[def.backFlap && phase % 2 ? def.backFlap : def.back];
    const bx = def.backX ?? -3;
    const bpx = shoulder[0] + bx * res;
    const bpy = shoulder[1] + res;
    layer(() => bm.blit(bk.rows, pal, bpx, bpy, bk.anchor));
    if (bk.nozzles && def.hover && !pose.noFlame) {
      const len = 3 + (phase % 2);
      for (const [nx, ny] of bk.nozzles) {
        const fx = bpx - bk.anchor[0] + nx;
        const fy = bpy - bk.anchor[1] + ny + 1;
        for (let k = 0; k < len; k++) {
          const c = k === 0 ? '#ffffff' : k === 1 ? '#ffe066' : k === 2 ? '#ff9e3d' : '#e8452a';
          main.set(fx, fy + k, c);
          if (k < 2) main.set(fx + 1, fy + k, c);
        }
      }
    }
  }
  // Körper
  layer(() => {
    bm.blit(torso.rows, pal, tx, hipY, torso.anchor);
    if (def.wear) wear(bm, 3);
  });
  if (def.tail) {
    const tl = TAILS[def.tailFlap && phase % 2 ? def.tailFlap : def.tail];
    layer(() => bm.blit(tl.rows, pal, tx, hipY + res, tl.anchor));
  }
  layer(() => {
    bm.blit(head.rows, pal, neck[0] + Math.round(lean / 2), neck[1] + res, head.anchor);
    if (def.wear) wear(bm, 2);
  });

  // Waffe in der vorderen Hand
  let muzzle = null;
  if (def.weapon) {
    const wp = WEAPONS[def.weapon];
    const angle = 90 - af.foreAngle + (pose.tilt ?? def.tilt ?? 0);
    layer(() => {
      for (const [x, y, c] of rotateGrid(wp.rows, { ...wp.pal, ...def.weaponPal }, angle, wp.grip)) bm.set(af.hand[0] + x, af.hand[1] + y, c);
    });
    const t = rotatePoint(wp.tip, wp.grip, angle);
    muzzle = [af.hand[0] + t[0], af.hand[1] + t[1]];
  }
  layer(() => { drawArm(af, frontOrigin, false); drawHand(af, false); });
  if (def.pauldron) layer(() => bm.blit(PAULDRONS[def.pauldron].rows, pal, frontOrigin[0], frontOrigin[1], PAULDRONS[def.pauldron].anchor));
  if (def.shield) {
    const sd = SHIELDS[def.shield];
    layer(() => bm.blit(sd.rows, { ...sd.pal, ...def.shieldPal }, ab.hand[0] + 3 * res, ab.hand[1], sd.anchor));
  }
  if (pose.flash && muzzle) {
    const [mx, my] = muzzle;
    for (const [dx, dy, c] of [[1, 0, '#ffffff'], [2, 0, '#ffe066'], [3, 0, '#ffb13d'], [1, -1, '#ffe066'], [1, 1, '#ffe066'], [2, -1, '#ffb13d'], [2, 1, '#ffb13d']]) {
      for (let a2 = 0; a2 < res; a2++) for (let b2 = 0; b2 < res; b2++) bm.set(mx + dx * res + a2, my + dy * res + b2, c);
    }
  }

  companions.forEach((name) => {
    const cp = COMPANIONS[name];
    if (!cp || cp.pos !== 'ground') return;
    layer(() => bm.blit(cp.rows, cp.pal, hipX + 9 * res, GROUND, cp.anchor));
  });

  if (detail >= 2) selOutline(bm);
  else bm.outline(OUTLINE);
  return { bm, anchor: [CX, GROUND], muzzle: muzzle ? [muzzle[0] - CX, muzzle[1] - GROUND] : null };
}

// ---------- Animationen ----------

function holdArms(def) {
  if (def.stance === 'ranged') return { front: [55, 40], back: [38, 55] };
  if (def.stance === 'melee') return { front: [25, 55], back: [40, 50] };
  return { front: [15, 30], back: [-10, 30] };
}

function idle(def, i) {
  const breath = i % 4 < 2 ? 0 : 1;
  const arms = holdArms(def);
  return {
    phase: i,
    legs: { front: [8, 4 + breath * 22], back: [-8, 4 + breath * 22] },
    arms: { front: [arms.front[0] - breath * 3, arms.front[1]], back: arms.back },
  };
}

function walk(def, i, n = 8) {
  const p = (i / n) * Math.PI * 2;
  const legPose = (ph) => [30 * Math.sin(ph), 6 + 45 * Math.max(0, Math.cos(ph))];
  const arms = holdArms(def);
  const swing = 25 * Math.sin(p);
  return {
    phase: i,
    legs: { front: legPose(p), back: legPose(p + Math.PI) },
    arms:
      def.stance === 'ranged'
        ? { front: [arms.front[0] + Math.sin(p * 2) * 3, arms.front[1]], back: arms.back }
        : { front: [arms.front[0] - swing * 0.6, arms.front[1]], back: [arms.back[0] + swing, arms.back[1]] },
    lean: 1,
  };
}

function attack(def, i) {
  const base = idle(def, 0);
  if (def.stance === 'ranged') {
    const f = [
      { dx: 0, sh: 60, flash: false },
      { dx: -1, sh: 66, flash: true },
      { dx: -1, sh: 63, flash: false },
      { dx: 0, sh: 58, flash: false },
    ][i];
    return { ...base, dx: f.dx, flash: f.flash, arms: { front: [f.sh, 30], back: [44, 50] } };
  }
  const f = [
    { sh: 150, el: 20, dx: -1, tilt: 0 },
    { sh: 95, el: 10, dx: 2, tilt: 0 },
    { sh: 60, el: 15, dx: 2, tilt: 0 },
    { sh: 35, el: 40, dx: 0, tilt: 0 },
  ][i];
  return {
    ...base,
    dx: f.dx,
    tilt: f.tilt,
    legs: { front: [20, 15], back: [-20, 10] },
    arms: { front: [f.sh, f.el], back: [50, 40] },
    lean: f.dx > 0 ? 2 : -1,
  };
}

function hurt(def, i) {
  return {
    dx: -1 - i,
    lean: -3,
    legs: { front: [12, 10], back: [-14, 18] },
    arms: { front: [-20 + i * 10, 40], back: [-45, 30] },
  };
}

function kneel() {
  return {
    grounded: true, legs: { front: [70, 110], back: [10, 100] }, arms: { front: [20, 20], back: [10, 10] }, lean: 1 };
}

// Aufladen (Schleife, 2 Bilder): breitbeinig, Waffe hoch bzw. angelegt, leichtes Zittern
function charge(def, i) {
  const base = idle(def, 0);
  const shake = i % 2;
  const legs = { front: [28, 30], back: [-26, 28] };
  if (def.stance === 'ranged') {
    return { ...base, legs, dx: -1 - shake, lean: -2, arms: { front: [72 + shake * 2, 24], back: [50, 46] } };
  }
  return { ...base, legs, dx: -1, lean: -2 - shake, arms: { front: [165 - shake * 6, 15], back: [120, 60] } };
}

// Spezialangriff der Bosse (4 Bilder): großer Rückstoß bzw. wuchtiger Schlag nach unten
function special(def, i) {
  const base = idle(def, 0);
  if (def.stance === 'ranged') {
    const f = [
      { dx: -1, sh: 70, flash: false, lean: -1 },
      { dx: -3, sh: 78, flash: true, lean: -3 },
      { dx: -3, sh: 74, flash: true, lean: -2 },
      { dx: -1, sh: 64, flash: false, lean: 0 },
    ][i];
    return { ...base, dx: f.dx, lean: f.lean, flash: f.flash, legs: { front: [24, 20], back: [-24, 20] }, arms: { front: [f.sh, 26], back: [46, 48] } };
  }
  const f = [
    { sh: 170, el: 10, dx: -1, lean: -2 },
    { sh: 120, el: 5, dx: 1, lean: 1 },
    { sh: 40, el: 10, dx: 3, lean: 4 },
    { sh: 30, el: 20, dx: 3, lean: 3 },
  ][i];
  return { ...base, dx: f.dx, lean: f.lean, legs: { front: [30, 30], back: [-24, 20] }, arms: { front: [f.sh, f.el], back: [60, 40] } };
}

const ANIMS = { idle: [idle, 4], walk: [walk, 8], attack: [attack, 4], hurt: [hurt, 2], charge: [charge, 2], special: [special, 4] };

// ---------- Figuren ----------

const SKIN = { s: '#ffd6b0', S: '#e8a987', e: '#1a1028', w: '#ffffff' };

export const CHARACTERS = {
  // Sturmsoldat: Gunmetal und Oliv, orangefarbene Warnmarkierung
  soldier: {
    head: 'helmet', torso: 'armor', pauldron: 'plate', weapon: 'rifle', back: 'pack', stance: 'ranged', wear: true,
    pal: { ...SKIN, 1: '#5d6650', 2: '#3d4436', 3: '#8a947a', a: '#e8742a', v: '#ffb13d', w: '#fff1c9', b: '#2b2620', p: '#3b4034' },
    limbs: { arm: '#5d6650', armShade: '#3d4436', hand: '#2b2620', handShade: '#1f1b17', leg: '#3b4034', legShade: '#2a2e25', boot: '#2b2620', bootShade: '#1f1b17' },
    weaponPal: { 1: '#3f434d', 2: '#25272e', 3: '#6b7080', a: '#ff7a3d', w: '#ffd2a8' },
  },
  soldierHD: {
    res: 2, head: 'helmetHD', torso: 'armorHD', pauldron: 'plateHD', weapon: 'rifleHD', back: 'packHD', stance: 'ranged',
    skeleton: { thigh: 4.5, shin: 4.5, legW: 4, armW: 2 },
    pal: { 1: '#4f8a4a', 2: '#33603a', 3: '#8fcf6a', 4: '#22402a', a: '#ffcf5c', v: '#3ee0ff', V: '#1d6f8a', w: '#e6fdff', b: '#3a2f2a', B: '#c9a24a', p: '#2f4f35', q: '#22392a' },
    limbs: { arm: '#4f8a4a', armShade: '#33603a', fore: '#2f4f35', foreShade: '#22392a', hand: '#3a2f2a', handShade: '#2a211d', leg: '#2f4f35', legShade: '#22392a', boot: '#3a2f2a', bootShade: '#2a211d', sole: '#1f1815' },
  },
  // Schwerer Wächter: Stahl mit Gefahrengelb
  guardian: {
    head: 'bulwark', torso: 'bulwark', pauldron: 'tower', weapon: 'baton', shield: 'tower', stance: 'melee', tilt: -70, wear: true,
    pal: { ...SKIN, 1: '#6f7784', 2: '#4a515c', 3: '#a3abb8', a: '#f2c230', w: '#ffe9a8', b: '#2d3038', p: '#3a3f4a' },
    limbs: { arm: '#6f7784', armShade: '#4a515c', hand: '#2d3038', handShade: '#1f2127', leg: '#4a515c', legShade: '#363b44', boot: '#2d3038', bootShade: '#1f2127' },
    skeleton: { thigh: 4, shin: 4, legW: 4, armW: 3, upper: 4, fore: 4 },
    shieldPal: { 1: '#5a616d', 2: '#3d434d', 3: '#8f97a5', w: '#c7cdd8', a: '#f2c230' },
    weaponPal: { 2: '#2d3038', a: '#ff9e3d', w: '#ffe0b0' },
  },
  // Kampfsanitäterin: dunkler Mantel, rotes Kreuz, Gefechtshelm
  medic: {
    head: 'medicHelmet', torso: 'slimCoat', tail: 'coat', tailFlap: 'coatFlap', companion: 'medDrone', weapon: 'pistol', stance: 'ranged', wear: true,
    pal: { ...SKIN, 1: '#56606e', 2: '#3b424d', 3: '#7f8a99', a: '#d63a3a', h: '#c98a4a', H: '#9a6530', b: '#2a2d33', p: '#3b424d', w: '#ffffff', e: '#1a1028' },
    limbs: { arm: '#56606e', armShade: '#3b424d', hand: '#ffd6b0', handShade: '#e8a987', leg: '#3b424d', legShade: '#2c3139', boot: '#2a2d33', bootShade: '#1d1f24' },
    skeleton: { thigh: 5.5, shin: 5.5, legW: 2, armW: 2 },
  },
  // Scharfschützin: Wüsten-Tarnumhang, dunkler Schal, rote Optik
  sniper: {
    head: 'hoodScarf', torso: 'coat', back: 'cape', backFlap: 'capeFlap', backX: -4, weapon: 'longRifle', stance: 'ranged', wear: true,
    pal: { ...SKIN, 1: '#8f7a55', 2: '#665638', 3: '#b8a37a', a: '#3a3f2f', v: '#ff5c3d', w: '#ffd2c2', b: '#3a3026', p: '#4a4236' },
    limbs: { arm: '#8f7a55', armShade: '#665638', hand: '#3a3026', handShade: '#2a231b', leg: '#4a4236', legShade: '#352f26', boot: '#3a3026', bootShade: '#2a231b' },
    skeleton: { thigh: 6.5, shin: 6.5, legW: 2, armW: 2, upper: 5, fore: 4 },
    weaponPal: { 1: '#3a3d45', 2: '#22242a', 3: '#ff5c3d', a: '#8f7a55' },
  },
  // Kopfgeldjäger mit Jetpack (Beispiel für schwebende Figuren)
  hunter: {
    head: 'hunter', torso: 'armor', pauldron: 'spiked', weapon: 'hunterPistol', back: 'jetpack', backX: -4, stance: 'ranged', hover: true, wear: true,
    pal: { ...SKIN, 1: '#7a5a46', 2: '#54392b', 3: '#a8826a', a: '#c9a24a', v: '#ff3d3d', w: '#ffd0a0', b: '#2a1f1a', p: '#3d2e26' },
    limbs: { arm: '#4a4f5c', armShade: '#33363f', hand: '#2a1f1a', handShade: '#1d1512', leg: '#3d2e26', legShade: '#2b201b', boot: '#2a1f1a', bootShade: '#1d1512' },
  },
  // Techniker mit Schweißerbrille und Geschütz
  engineer: {
    head: 'welder', torso: 'armor', weapon: 'smg', back: 'pack', companion: 'turret', stance: 'ranged', wear: true,
    pal: { ...SKIN, 1: '#a3762e', 2: '#74521e', 3: '#d4a24f', a: '#3a3f4a', v: '#5ac8ff', w: '#e6f8ff', h: '#3a2a1e', H: '#2a1d14', b: '#2b2620', p: '#4a4236' },
    limbs: { arm: '#a3762e', armShade: '#74521e', hand: '#2b2620', handShade: '#1f1b17', leg: '#4a4236', legShade: '#352f26', boot: '#2b2620', bootShade: '#1f1b17' },
  },
  // Plünderer-Droide: rostiges Metall
  scrapbot: {
    head: 'robot', torso: 'robot', weapon: 'claw', stance: 'melee', tilt: 0, wear: true,
    pal: { 1: '#8a6a55', 2: '#5e4637', 3: '#b8957a', a: '#ff3d3d', w: '#ffc2b0', p: '#4a3a30', b: '#4a3a30' },
    limbs: { arm: '#6e5444', armShade: '#4f3b30', hand: '#a3a9bf', handShade: '#6b7290', leg: '#6e5444', legShade: '#4f3b30', boot: '#3a2d25', bootShade: '#2a201a' },
    skeleton: { armW: 2, legW: 2, thigh: 5, shin: 5 },
  },
  // Kriegsherr der Plünderer (Boss)
  raider: {
    head: 'raider', torso: 'brute', pauldron: 'spiked', weapon: 'blaster', stance: 'ranged', wear: true,
    pal: { 1: '#6e1a24', 2: '#4a1018', 3: '#a33440', a: '#e8742a', w: '#d9cfb0', s: '#7f9a6a', S: '#5e7a4a', e: '#ff3d3d', m: '#2b3a1a', b: '#2a1d16', p: '#3d2a1e' },
    limbs: { arm: '#7f9a6a', armShade: '#5e7a4a', hand: '#7f9a6a', handShade: '#5e7a4a', leg: '#3d2a1e', legShade: '#2b1d15', boot: '#221712', bootShade: '#17100c' },
    skeleton: { armW: 3, legW: 3, thigh: 5, shin: 5 },
  },
};

// Unterklassen ändern nur einzelne Teile oder Farben der Klasse
export const VARIANTS = {
  soldier: {
    vanguard: {},
    grenadier: { weapon: 'launcher', pauldron: 'tower', pal: { a: '#f2c230' } },
  },
  guardian: {
    shieldbearer: {},
    colossus: { shield: null, weapon: 'cannon', stance: 'ranged', tilt: 0, pal: { a: '#e8742a' } },
  },
  medic: {
    fieldmedic: { companion: null, back: 'pack' },
    dronedoc: { companion: 'medDrone' },
  },
  sniper: {
    marksman: {},
    scout: { back: 'jetpack', backFlap: null, backX: -4, head: 'hood', weapon: 'smg', hover: true },
  },
  hunter: {
    jetpack: {},
    trapper: { back: 'pack', backX: -3, hover: false, weapon: 'rifle', pal: { 1: '#5e5a46', 2: '#403d2f', 3: '#8a8466' } },
  },
  engineer: {
    turret: {},
    saboteur: { companion: null, weapon: 'pistol', head: 'hood', pal: { 1: '#3f434d', 2: '#2a2d36', 3: '#6b7080', a: '#e8742a' } },
  },
};

// Herkunft färbt Haut und Augen
const ORIGIN_SKIN = {
  terran: {},
  pirate: { s: '#e8b48a', S: '#c98f6a' },
  android: { s: '#b8c4d6', S: '#8d9bb0', e: '#3ee0ff' },
  xeno: { s: '#8fc9a8', S: '#6aa386', e: '#7a1fa8' },
  syndicate: { s: '#c9b8b0', S: '#9c8a82' },
};
const DRONE_TRAITS = ['combatDrone', 'healDrone', 'shieldDrone'];

function merge(base, over) {
  if (!over) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (k === 'pal' || k === 'limbs') out[k] = { ...base[k], ...v };
    else out[k] = v ?? undefined;
  }
  return out;
}

/** Figur für ein Charakterobjekt: Klasse, Unterklasse, Herkunft, Fliegen und Drohnen. */
export function rigFor(c) {
  const traits = c.traits ?? [];
  const flying = ['scout', 'jetpack'].includes(c.subclassId) || traits.includes('jetpack');
  const drones = traits.filter((t) => DRONE_TRAITS.includes(t));
  const key = [c.classId, c.subclassId ?? '', c.origin ?? '', flying ? 'f' : '', ...drones].join(':');
  if (cache[key]) return cache[key];
  let def = CHARACTERS[c.classId] ?? fallbackDef(c.classId);
  def = merge(def, VARIANTS[c.classId]?.[c.subclassId]);
  if (ORIGIN_SKIN[c.origin]) def = { ...def, pal: { ...def.pal, ...ORIGIN_SKIN[c.origin] } };
  def = applyOriginLook(def, c.classId, c.origin);
  if (flying && !def.hover) def = { ...def, hover: true, back: 'jetpack', backFlap: undefined, backX: -4 };
  if (drones.length) {
    const own = [].concat(def.companion ?? []).filter((x) => x !== 'turret' || c.subclassId === 'turret' || c.classId === 'engineer');
    const extra = drones.map((d) => (d === 'healDrone' && own.includes('medDrone') ? null : d)).filter(Boolean);
    def = { ...def, companion: [...own, ...extra].slice(0, 2) };
  }
  const anims = buildAnims(def);
  anims.flying = !!def.hover;
  cache[key] = anims;
  return anims;
}

// Unbekannte Klassen bekommen eine Figur aus einer Vorlage, eingefärbt nach ihrem Namen.
// Eigene Figuren lassen sich mit registerCharacter() ergänzen.
export const hasCharacter = (id) => Object.prototype.hasOwnProperty.call(CHARACTERS, id);

export function registerCharacter(id, def) {
  CHARACTERS[id] = def;
  for (const k of Object.keys(cache)) if (k.startsWith(id)) delete cache[k];
}

function fallbackDef(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const templates = ['soldier', 'guardian', 'medic', 'sniper', 'hunter'];
  const base = CHARACTERS[templates[h % templates.length]];
  const hue = h % 360;
  const col = (l) => `hsl(${hue} 22% ${l}%)`;
  return {
    ...base,
    pal: { ...base.pal, 1: col(42), 2: col(28), 3: col(60) },
    limbs: { ...base.limbs, arm: col(42), armShade: col(28) },
  };
}

// Anker für ein liegendes Bild: Mitte der sichtbaren Pixel, unterste Zeile
function groundAnchor(bm) {
  let minX = bm.w, maxX = 0, maxY = 0;
  for (let y = 0; y < bm.h; y++) for (let x = 0; x < bm.w; x++) if (bm.get(x, y)) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  return [Math.round((minX + maxX) / 2), maxY];
}

function toFrame({ bm, anchor, muzzle }) {
  return { img: bm.toCanvas(), white: bm.toWhiteCanvas(), w: bm.w, h: bm.h, ax: anchor[0], ay: anchor[1], muzzle };
}

const cache = {};

/** Alle Animationen einer Figur, einmal vorberechnet. */
function buildAnims(def) {
  const anims = {};
  for (const [name, [fn, n]] of Object.entries(ANIMS)) {
    anims[name] = Array.from({ length: n }, (_, i) => toFrame(compose(def, fn(def, i, n))));
  }
  // Tod: getroffen, auf die Knie, umfallen (gedrehtes Standbild)
  const down = compose(def, { ...hurt(def, 1), grounded: true, noFlame: true });
  const lying = down.bm.rotate90(-1);
  anims.death = [
    toFrame(compose(def, { ...hurt(def, 0), noFlame: true })),
    toFrame(compose(def, { ...kneel(def), noFlame: true })),
    toFrame({ bm: lying, anchor: groundAnchor(lying), muzzle: null }),
  ];
  return anims;
}

/** Alle Animationen einer Figur, einmal vorberechnet. */
export function getRig(id, detail) {
  const key = id + (detail ?? '');
  if (cache[key]) return cache[key];
  const known = CHARACTERS[id] ?? fallbackDef(id);
  const def = detail ? { ...known, detail } : known;
  const anims = buildAnims(def);
  anims.flying = !!def.hover;
  cache[key] = anims;
  return anims;
}

/** Bild einer Animation zum Zeitpunkt t (Sekunden), mit fps. */
export function frameAt(anims, name, t, fps = 10, loop = true) {
  // Fehlt eine Animation (z. B. bei einem Boss-Rig), fällt es auf idle/walk zurück statt abzustürzen
  const list = anims[name] ?? anims.idle ?? anims.walk ?? Object.values(anims).find(Array.isArray);
  if (!list?.length) return null;
  let i = Math.floor(t * fps);
  i = loop ? i % list.length : Math.min(i, list.length - 1);
  return list[i];
}
