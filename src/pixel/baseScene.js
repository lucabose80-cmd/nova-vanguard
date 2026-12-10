// Planetenbasis in der Kampfszene: feste Gebäude je Stufe (Feldlager, Außenposten, Festung) hinter dem Trupp
// und die Überfall-Animation. Rein optisch: das Ergebnis liefert die Spiellogik (state.base.lastRaid).
import { Bitmap } from './rig/bitmap.js';
import { getRig, frameAt, hasCharacter, rigFor } from './rig/rig.js';
import './rig/enemies.js';
import { hash } from './biomes.js';

const C = {
  bag: '#8a7a5a', bagD: '#5e5238', bagL: '#b09c74',
  steel: '#6a7284', steelD: '#3e4454', steelL: '#98a2b8', dark: '#1a1e28',
  conc: '#7c8496', concD: '#4c5262', concL: '#a8b0c2',
  tent: '#6a7a58', tentD: '#45523a', tentL: '#8a9a74',
  lamp: '#3ee0ff', flag: '#3ee0ff', flagD: '#1f8aa0', warn: '#ffcf3d', wood: '#5a4632',
};
const rect = (bm, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) bm.set(x + i, y + j, c); };
const bags = (bm, x, y, w, rows = 2) => {
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? 3 : 0;
    for (let i = -off; i < w; i += 6) {
      const bx = Math.max(0, x + i);
      const bw = Math.min(6, x + w - bx, x + i + 6 - bx);
      if (bw <= 0) continue;
      rect(bm, bx, y + r * 3, bw, 3, C.bag);
      rect(bm, bx, y + r * 3, bw, 1, C.bagL);
      rect(bm, bx, y + r * 3 + 2, bw, 1, C.bagD);
    }
  }
};
const tent = (bm, cx, apexY, baseY, half, c, cd, cl) => {
  for (let y = apexY; y <= baseY; y++) {
    const k = (y - apexY) / Math.max(1, baseY - apexY);
    const hw = Math.round(1 + k * half);
    for (let x = -hw; x <= hw; x++) bm.set(cx + x, y, x > hw * 0.35 ? cd : x < -hw * 0.5 ? cl : c);
  }
  rect(bm, cx - 1, baseY - 4, 3, 5, C.dark);
};
const flag = (bm, x, y, len) => {
  rect(bm, x, y, 1, len, C.steelL);
  rect(bm, x + 1, y, 5, 3, C.flag);
  rect(bm, x + 1, y + 2, 5, 1, C.flagD);
};
const tower = (bm, x, top, ground, w, roofC = C.steelD) => {
  rect(bm, x, top + 5, 2, ground - top - 5, C.steelD);
  rect(bm, x + w - 2, top + 5, 2, ground - top - 5, C.steelD);
  for (let y = top + 8; y < ground - 2; y += 6) { rect(bm, x + 2, y, w - 4, 1, C.steelD); }
  rect(bm, x - 2, top + 2, w + 4, 5, C.steel);
  rect(bm, x - 2, top + 2, w + 4, 1, C.steelL);
  rect(bm, x - 2, top + 6, w + 4, 1, C.steelD);
  rect(bm, x + 1, top + 3, w - 2, 2, C.dark);
  rect(bm, x - 3, top, w + 6, 2, roofC);
  rect(bm, x + w - 2, top + 3, 1, 2, C.lamp);
};
const wall = (bm, x, y, w, h) => {
  rect(bm, x, y, w, h, C.conc);
  rect(bm, x, y, w, 1, C.concL);
  rect(bm, x, y + h - 2, w, 2, C.concD);
  for (let j = y + 4; j < y + h - 2; j += 4) { rect(bm, x, j, w, 1, C.concD); for (let i = x + ((j - y) % 8 ? 3 : 7); i < x + w; i += 8) bm.set(i, j + 1, C.concD); }
};
const crenel = (bm, x, y, w) => { for (let i = 0; i < w; i += 6) { rect(bm, x + i, y, 4, 3, C.conc); rect(bm, x + i, y, 4, 1, C.concL); } };
const turret = (bm, x, y) => {
  rect(bm, x, y, 7, 3, C.steel); rect(bm, x, y, 7, 1, C.steelL);
  rect(bm, x + 2, y - 2, 4, 2, C.steelD);
  rect(bm, x + 5, y - 2, 6, 1, C.dark);
};

// posts: Standplätze der Verteidiger (x, y = Fußhöhe) im Bildraum des Gebäudes; right: vorderste Kante
const BUILD = {
  camp: {
    w: 38, h: 22, right: 37,
    posts: [[5, 18], [13, 18], [21, 18], [27, 18], [32, 18]],
    paint(bm) {
      const g = 21;
      tent(bm, 9, 7, 16, 8, C.tent, C.tentD, C.tentL);
      tent(bm, 24, 11, 16, 5, C.tent, C.tentD, C.tentL);
      rect(bm, 30, 12, 4, 4, C.wood); rect(bm, 30, 12, 4, 1, '#7a6244');
      bags(bm, 0, 17, 38, 2);
      flag(bm, 35, 5, 12);
      rect(bm, 0, g, 38, 1, C.bagD);
    },
  },
  outpost: {
    w: 62, h: 36, right: 61,
    posts: [[6, 28], [14, 28], [22, 28], [30, 28], [38, 28]],
    paint(bm) {
      // Bunkerkuppel
      for (let y = 10; y <= 28; y++) {
        const k = (y - 10) / 18;
        const hw = Math.round(16 * Math.sqrt(1 - Math.pow(1 - k, 2) * 0.96));
        for (let x = -hw; x <= hw; x++) bm.set(18 + x, y, x > hw * 0.5 ? C.concD : y < 13 ? C.concL : C.conc);
      }
      rect(bm, 8, 19, 20, 3, C.dark);
      rect(bm, 10, 20, 3, 1, C.warn); rect(bm, 23, 20, 3, 1, C.warn);
      rect(bm, 14, 24, 8, 5, C.steelD); rect(bm, 17, 24, 2, 5, C.dark);
      // Wachturm
      tower(bm, 44, 6, 32, 10);
      flag(bm, 49, 0, 7);
      bags(bm, 0, 29, 42, 2);
      bags(bm, 56, 29, 6, 2);
      rect(bm, 0, 35, 62, 1, C.bagD);
    },
  },
  fortress: {
    w: 94, h: 46, right: 93,
    posts: [[22, 24], [30, 24], [38, 24], [46, 24], [54, 24], [62, 24], [70, 24], [78, 24]],
    paint(bm) {
      wall(bm, 0, 26, 94, 19);
      crenel(bm, 16, 23, 62);
      // Tor
      rect(bm, 40, 31, 14, 14, C.dark);
      for (let i = 42; i < 54; i += 3) rect(bm, i, 31, 1, 14, C.steelD);
      rect(bm, 40, 29, 14, 2, C.steel);
      rect(bm, 41, 30, 2, 1, C.warn); rect(bm, 51, 30, 2, 1, C.warn);
      // Türme mit Geschützen
      for (const tx of [1, 78]) {
        rect(bm, tx, 8, 15, 37, C.conc);
        rect(bm, tx, 8, 15, 1, C.concL); rect(bm, tx + 12, 8, 3, 37, C.concD);
        crenel(bm, tx - 1, 5, 17);
        rect(bm, tx + 4, 14, 6, 3, C.dark); rect(bm, tx + 4, 24, 6, 3, C.dark);
        rect(bm, tx + 5, 15, 2, 1, C.lamp);
      }
      turret(bm, 14, 12);
      turret(bm, 67, 12);
      // Kommandoturm und Antenne
      rect(bm, 36, 12, 22, 12, C.steel); rect(bm, 36, 12, 22, 1, C.steelL); rect(bm, 36, 23, 22, 1, C.steelD);
      for (let i = 38; i < 56; i += 5) rect(bm, i, 16, 3, 2, C.lamp);
      rect(bm, 46, 2, 1, 10, C.steelL); rect(bm, 44, 5, 5, 1, C.steelL);
      flag(bm, 8, 0, 6); flag(bm, 85, 0, 6);
      rect(bm, 0, 45, 94, 1, C.concD);
    },
  },
};

export { C as BASE_COLORS, rect as bmRect, bags as bmBags, tent as bmTent, flag as bmFlag, tower as bmTower, wall as bmWall, crenel as bmCrenel, turret as bmTurret };

const cache = {};
/** Vorgerendertes Gebäude (Canvas) und Maße einer Stufe. */
export function baseSprite(tierId) {
  if (cache[tierId]) return cache[tierId];
  const b = BUILD[tierId] ?? BUILD.camp;
  const bm = new Bitmap(b.w, b.h);
  b.paint(bm);
  bm.outline('#0a0d14');
  const out = { canvas: bm.toCanvas(), w: b.w, h: b.h, posts: b.posts, right: b.right };
  cache[tierId] = out;
  return out;
}

const RAID_RIGS = {
  rust: ['raiderGrunt', 'scrapGunner', 'raiderHeavy'],
  swarm: ['bogCrawler', 'acidSpitter', 'hiveGuard'],
  iron: ['sentryBot', 'assaultBot', 'heavyMech'],
};
const rigsFor = (faction) => (RAID_RIGS[faction] ?? RAID_RIGS.rust).filter((id) => hasCharacter(id));

/** Gebäude ganz links, Fuß auf der Bodenlinie. Gibt die Position der Standplätze zurück. */
export function drawBase(ctx, tierId, groundY, { x = -3, shake = 0, glowRed = 0 } = {}) {
  const s = baseSprite(tierId);
  const top = groundY - s.h + 1;
  const dx = Math.round(x + (shake ? (Math.random() - 0.5) * 2 : 0));
  ctx.drawImage(s.canvas, dx, top);
  if (glowRed > 0) {
    ctx.fillStyle = `rgba(255,70,40,${glowRed * 0.3})`;
    ctx.fillRect(dx, top, s.w, s.h);
  }
  return { x: dx, top, posts: s.posts.map(([px, py]) => ({ x: dx + px, y: top + py })), right: dx + s.right };
}

const drawF = (ctx, f, x, y, flip, scale, alpha = 1) => {
  const w = f.w * scale, h = f.h * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (flip) { ctx.translate(Math.round(x + f.ax * scale), Math.round(y - f.ay * scale)); ctx.scale(-1, 1); ctx.drawImage(f.img, 0, 0, w, h); }
  else ctx.drawImage(f.img, Math.round(x - f.ax * scale), Math.round(y - f.ay * scale), w, h);
  ctx.restore();
};

export const RAID = { callout: 1.2, after: 2.6 };

/**
 * Überfall vorbereiten. result = state.base.lastRaid ({ won, faction, defenders }), defenderChars = Figuren der Basis,
 * approach = Anlauf-Stufe der Basis (Sekunden Anlauf wachsen mit ihr), seed für die Streuung.
 */
export function startRaid(result, defenderChars, approach, seed = 1) {
  const rigs = rigsFor(result.faction);
  const n = Math.max(3, Math.min(6, 3 + Math.round(approach / 4)));
  const run = 3.6 + approach * 0.3;
  const attackers = Array.from({ length: n }, (_, i) => ({
    rig: rigs[i % rigs.length],
    delay: i * 0.45,
    lane: (i % 3) * 2,
    // Gewonnen: jeder fällt vor der Mauer, verteilt über den Anlauf. Verloren: die meisten erreichen sie.
    dieAt: result.won ? 0.3 + hash(seed + i * 7) * 0.6 : (hash(seed + i * 7) > 0.78 ? 0.55 + hash(seed + i) * 0.3 : 1.2),
    dead: false,
  }));
  return { t: 0, won: !!result.won, run, attackers, shots: [], defs: defenderChars.slice(0, 8), seed, total: RAID.callout + run + RAID.after };
}

/**
 * Überfall weiterführen und zeichnen. env: { W, groundY, post (Standplätze aus drawBase), right, burst, addNumber, say }.
 * Gibt false zurück, wenn die Animation zu Ende ist.
 */
export function drawRaid(ctx, raid, dt, env) {
  raid.t += dt;
  const { W, groundY, posts, right, burst } = env;
  const k0 = raid.t - RAID.callout;
  if (!raid.said) { raid.said = true; env.say?.('ÜBERFALL!', 'danger'); }
  if (!raid.ended && raid.t > RAID.callout + raid.run) { raid.ended = true; env.say?.(raid.won ? 'ABGEWEHRT' : 'ÜBERRANNT', raid.won ? 'good' : 'danger'); }

  // Verteidiger auf ihren Standplätzen (verschanzt, kleiner)
  const defs = raid.defs.map((c, i) => ({ c, p: posts[i % posts.length], i }));
  const sc = 0.62;
  if (!raid.shotsAt) raid.shotsAt = defs.map((d) => hash(raid.seed + d.i) * 0.5);
  const alive = raid.attackers.filter((a) => !a.dead);
  for (const d of defs) {
    const rig = rigFor(d.c);
    const shooting = k0 > 0 && k0 < raid.run && alive.length > 0;
    const f = shooting ? frameAt(rig, 'attack', raid.t * 2 + d.i * 0.3, 6) : frameAt(rig, 'idle', raid.t + d.i, 4);
    drawF(ctx, f, d.p.x, d.p.y + 1, false, sc);
    if (shooting) {
      raid.shotsAt[d.i] -= dt;
      if (raid.shotsAt[d.i] <= 0) {
        raid.shotsAt[d.i] = 0.5 + hash(raid.seed + d.i + Math.floor(raid.t * 3)) * 0.5;
        const tgt = alive[Math.floor(hash(d.i * 3 + Math.floor(raid.t * 5)) * alive.length)];
        const ty = groundY - 12 - (tgt.lane ?? 0);
        raid.shots.push({ x: d.p.x + 7, y: d.p.y - 12, vy: (ty - (d.p.y - 12)) / 0.5, vx: 230 });
      }
    }
  }

  // Angreifer: laufen von rechts auf die Mauer zu
  const span = W + 14 - right;
  for (const a of raid.attackers) {
    const rig = getRig(a.rig);
    const kt = Math.max(0, (k0 - a.delay) / Math.max(1, raid.run - a.delay - 0.6));
    if (k0 < a.delay) continue;
    const prog = Math.min(1, kt);
    const stopAt = a.dieAt >= 1 ? 1 : a.dieAt;
    const p = Math.min(prog, stopAt);
    const ax = W + 14 - span * p * (a.dieAt >= 1 ? 0.97 : 1);
    const ay = groundY - 2 - a.lane;
    if (!a.dead && a.dieAt < 1 && prog >= a.dieAt) { a.dead = true; a.diedT = raid.t; burst?.(ax, ay - 12, ['#ffffff', '#ffd24d', '#ff8a3d'], 10, 40); }
    if (a.dead) {
      const dtd = raid.t - a.diedT;
      drawF(ctx, frameAt(rig, 'death', dtd, 8, false), ax, ay, true, 0.85, Math.max(0, Math.min(1, (1.6 - dtd) * 1.5)));
      a.x = ax;
      continue;
    }
    const arrived = prog >= 1;
    const f = arrived ? frameAt(rig, 'attack', raid.t * 1.5 + a.delay, 8) : frameAt(rig, 'walk', raid.t * 1.4 + a.delay * 3, 12);
    ctx.fillStyle = '#00000033';
    ctx.fillRect(Math.round(ax - 5), groundY - a.lane, 10, 1);
    drawF(ctx, f, ax, ay, true, 0.85);
    a.x = ax;
    if (arrived && Math.random() < dt * 6) burst?.(right + 2, groundY - 8 - Math.random() * 12, ['#ff8a3d', '#ffd24d', '#555a68'], 3, 30);
  }

  // Schüsse der Verteidiger
  raid.shots = raid.shots.filter((s) => {
    s.x += s.vx * dt; s.y += s.vy * dt;
    ctx.fillStyle = '#ffd24d';
    ctx.fillRect(Math.round(s.x) - 3, Math.round(s.y), 4, 1);
    return s.x < W + 6;
  });

  // Beim Überrennen glüht und wackelt die Basis
  const hit = !raid.won && k0 > raid.run * 0.75 ? Math.min(1, (k0 - raid.run * 0.75) / 1.5) * (raid.t < raid.total - 1 ? 1 : Math.max(0, raid.total - raid.t)) : 0;
  raid.hit = hit;
  return raid.t < raid.total;
}
