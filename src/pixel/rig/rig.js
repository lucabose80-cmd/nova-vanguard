// Baukasten-Rig: Figuren aus Teilen auf einem gemeinsamen Skelett.
// Ein Skelett, viele Figuren: neue Figuren entstehen nur aus Teilen + Palette.
import { Bitmap, rotateGrid, rotatePoint } from './bitmap.js';
import { HEADS, TORSOS, PAULDRONS, WEAPONS, SHIELDS, BACKS, TAILS, COMPANIONS } from './parts.js';
import { shadeLayer, selOutline } from './shading.js';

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
  const lf = leg(pose.legs.front);
  const lb = leg(pose.legs.back);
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
  if (def.companion) {
    const cp = COMPANIONS[def.companion];
    layer(() => bm.blit(cp.rows, cp.pal, shoulder[0] - 7 * res, shoulder[1] - 7 * res + (phase % 4 < 2 ? 0 : 1), cp.anchor));
  }
  if (def.back) {
    const bk = BACKS[def.backFlap && phase % 2 ? def.backFlap : def.back];
    const bx = def.backX ?? -3;
    layer(() => bm.blit(bk.rows, pal, shoulder[0] + bx * res, shoulder[1] + res, bk.anchor));
  }
  // Körper
  layer(() => bm.blit(torso.rows, pal, tx, hipY, torso.anchor));
  if (def.tail) {
    const tl = TAILS[def.tailFlap && phase % 2 ? def.tailFlap : def.tail];
    layer(() => bm.blit(tl.rows, pal, tx, hipY + res, tl.anchor));
  }
  layer(() => bm.blit(head.rows, pal, neck[0] + Math.round(lean / 2), neck[1] + res, head.anchor));

  // Waffe in der vorderen Hand
  let muzzle = null;
  if (def.weapon) {
    const wp = WEAPONS[def.weapon];
    const angle = 90 - af.foreAngle + (pose.tilt ?? def.tilt ?? 0);
    layer(() => {
      for (const [x, y, c] of rotateGrid(wp.rows, wp.pal, angle, wp.grip)) bm.set(af.hand[0] + x, af.hand[1] + y, c);
    });
    const t = rotatePoint(wp.tip, wp.grip, angle);
    muzzle = [af.hand[0] + t[0], af.hand[1] + t[1]];
  }
  layer(() => { drawArm(af, frontOrigin, false); drawHand(af, false); });
  if (def.pauldron) layer(() => bm.blit(PAULDRONS[def.pauldron].rows, pal, frontOrigin[0], frontOrigin[1], PAULDRONS[def.pauldron].anchor));
  if (def.shield) {
    const sd = SHIELDS[def.shield];
    layer(() => bm.blit(sd.rows, sd.pal, ab.hand[0] + 3 * res, ab.hand[1], sd.anchor));
  }
  if (pose.flash && muzzle) {
    const [mx, my] = muzzle;
    for (const [dx, dy, c] of [[1, 0, '#ffffff'], [2, 0, '#ffe066'], [3, 0, '#ffb13d'], [1, -1, '#ffe066'], [1, 1, '#ffe066'], [2, -1, '#ffb13d'], [2, 1, '#ffb13d']]) {
      for (let a2 = 0; a2 < res; a2++) for (let b2 = 0; b2 < res; b2++) bm.set(mx + dx * res + a2, my + dy * res + b2, c);
    }
  }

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
  return { legs: { front: [70, 110], back: [10, 100] }, arms: { front: [20, 20], back: [10, 10] }, lean: 1 };
}

const ANIMS = { idle: [idle, 4], walk: [walk, 8], attack: [attack, 4], hurt: [hurt, 2] };

// ---------- Figuren ----------

const SKIN = { s: '#ffd6b0', S: '#e8a987', e: '#1a1028', w: '#ffffff' };

export const CHARACTERS = {
  soldier: {
    head: 'helmet', torso: 'armor', pauldron: 'plate', weapon: 'rifle', back: 'pack', stance: 'ranged',
    pal: { ...SKIN, 1: '#4f8a4a', 2: '#33603a', 3: '#8fcf6a', a: '#ffcf5c', v: '#3ee0ff', b: '#3a2f2a', p: '#2f4f35' },
    limbs: { arm: '#4f8a4a', armShade: '#33603a', hand: '#3a2f2a', handShade: '#2a211d', leg: '#2f4f35', legShade: '#22392a', boot: '#3a2f2a', bootShade: '#2a211d' },
  },
  soldierHD: {
    res: 2, head: 'helmetHD', torso: 'armorHD', pauldron: 'plateHD', weapon: 'rifleHD', back: 'packHD', stance: 'ranged',
    skeleton: { thigh: 4.5, shin: 4.5, legW: 4, armW: 2 },
    pal: { 1: '#4f8a4a', 2: '#33603a', 3: '#8fcf6a', 4: '#22402a', a: '#ffcf5c', v: '#3ee0ff', V: '#1d6f8a', w: '#e6fdff', b: '#3a2f2a', B: '#c9a24a', p: '#2f4f35', q: '#22392a' },
    limbs: { arm: '#4f8a4a', armShade: '#33603a', fore: '#2f4f35', foreShade: '#22392a', hand: '#3a2f2a', handShade: '#2a211d', leg: '#2f4f35', legShade: '#22392a', boot: '#3a2f2a', bootShade: '#2a211d', sole: '#1f1815' },
  },
  guardian: {
    head: 'bulwark', torso: 'bulwark', pauldron: 'tower', weapon: 'baton', shield: 'tower', stance: 'melee', tilt: -70,
    pal: { ...SKIN, 1: '#5c86c9', 2: '#3f5d8f', 3: '#a9c8f2', a: '#7fd8ff', w: '#e6f4ff', b: '#2b3550', p: '#2b3550' },
    limbs: { arm: '#5c86c9', armShade: '#3f5d8f', hand: '#2b3550', handShade: '#1e263a', leg: '#3f5d8f', legShade: '#2b3f66', boot: '#2b3550', bootShade: '#1e263a' },
    skeleton: { thigh: 4, shin: 4, legW: 4, armW: 3, upper: 4, fore: 4 },
  },
  medic: {
    head: 'medicCap', torso: 'slimCoat', tail: 'coat', tailFlap: 'coatFlap', companion: 'medDrone', weapon: 'pistol', stance: 'ranged',
    pal: { ...SKIN, 1: '#eef2f8', 2: '#b7c1d6', 3: '#ffffff', a: '#ff4d6d', h: '#e0a35a', H: '#b07a3a', b: '#5a6378', p: '#6b7590' },
    limbs: { arm: '#eef2f8', armShade: '#b7c1d6', hand: '#ffd6b0', handShade: '#e8a987', leg: '#6b7590', legShade: '#4f576d', boot: '#3a3f55', bootShade: '#2a2e40' },
    skeleton: { thigh: 5.5, shin: 5.5, legW: 2, armW: 2 },
  },
  sniper: {
    head: 'hoodScarf', torso: 'coat', back: 'cape', backFlap: 'capeFlap', backX: -4, weapon: 'longRifle', stance: 'ranged',
    pal: { ...SKIN, 1: '#6b4bb3', 2: '#47307f', 3: '#9c7fe0', a: '#d9415c', v: '#3ee0ff', b: '#2a2142', p: '#2e2156' },
    limbs: { arm: '#6b4bb3', armShade: '#47307f', hand: '#2a2142', handShade: '#1d1730', leg: '#2e2156', legShade: '#211840', boot: '#2a2142', bootShade: '#1d1730' },
    skeleton: { thigh: 6.5, shin: 6.5, legW: 2, armW: 2, upper: 5, fore: 4 },
  },
  scrapbot: {
    head: 'robot', torso: 'robot', weapon: 'claw', stance: 'melee', tilt: 0,
    pal: { 1: '#a3a9bf', 2: '#6b7290', 3: '#d5dae8', a: '#ff4d4d', w: '#ffd2d2', p: '#4a4f66', b: '#4a4f66' },
    limbs: { arm: '#7d849e', armShade: '#5a6078', hand: '#c7cde0', handShade: '#8d96b5', leg: '#7d849e', legShade: '#5a6078', boot: '#4a4f66', bootShade: '#35394a' },
    skeleton: { armW: 2, legW: 2, thigh: 5, shin: 5 },
  },
  raider: {
    head: 'raider', torso: 'brute', pauldron: 'spiked', weapon: 'blaster', stance: 'ranged',
    pal: { 1: '#8b1e2e', 2: '#5e1220', 3: '#c9404f', a: '#ffcf5c', w: '#efe3c2', s: '#7fbf5a', S: '#5e9e3e', e: '#ff2d55', m: '#2b4a1a', b: '#3e2616', p: '#4e2f1a' },
    limbs: { arm: '#7fbf5a', armShade: '#5e9e3e', hand: '#7fbf5a', handShade: '#5e9e3e', leg: '#4e2f1a', legShade: '#3a2213', boot: '#2d1d14', bootShade: '#1f140e' },
    skeleton: { armW: 3, legW: 3, thigh: 5, shin: 5 },
  },
};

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
export function getRig(id, detail) {
  const key = id + (detail ?? '');
  if (cache[key]) return cache[key];
  const def = detail ? { ...CHARACTERS[id], detail } : CHARACTERS[id];
  const anims = {};
  for (const [name, [fn, n]] of Object.entries(ANIMS)) {
    anims[name] = Array.from({ length: n }, (_, i) => toFrame(compose(def, fn(def, i, n))));
  }
  // Tod: getroffen, auf die Knie, umfallen (gedrehtes Standbild)
  const down = compose(def, hurt(def, 1));
  const lying = down.bm.rotate90(-1);
  anims.death = [
    toFrame(compose(def, hurt(def, 0))),
    toFrame(compose(def, kneel(def))),
    toFrame({ bm: lying, anchor: groundAnchor(lying), muzzle: null }),
  ];
  cache[key] = anims;
  return anims;
}

/** Bild einer Animation zum Zeitpunkt t (Sekunden), mit fps. */
export function frameAt(anims, name, t, fps = 10, loop = true) {
  const list = anims[name];
  let i = Math.floor(t * fps);
  i = loop ? i % list.length : Math.min(i, list.length - 1);
  return list[i];
}
