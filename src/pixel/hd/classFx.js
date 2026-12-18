// Klasseneffekte im Kampf (neue Grafik): jeder Effekt geht von der Figur aus, die ihn auslöst.
// Reiner Code, keine Bilder, keine Spiellogik. PixelBattle ruft cfxFire beim Angriff eines Teammitglieds,
// cfxStep je Bild und cfxDraw/cfxAmbient beim Zeichnen. Wucht: Hit-Stop, Wackeln, Staub, Funken, Druckwellen.
// Koordinaten: Szenenpixel (Ursprung oben links), Figuren stehen auf (x, y) = Fußpunkt und schauen nach rechts.

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

import { T } from './theme.js';
export const createCfx = () => ({ items: [], parts: [], stop: 0, cool: 0, calm: false });

/** Alle Klassen, für die es einen Effekt gibt (Test prüft, dass jede Unterklasse dabei ist). */
export const CFX_CLASSES = ['vanguard', 'grenadier', 'shieldbearer', 'colossus', 'fieldmedic', 'dronedoc', 'marksman', 'scout', 'jetpack', 'trapper', 'turret', 'saboteur'];

function part(c, x, y, vx, vy, life, color, size = 1, g = 160, bounce = 0) {
  if (c.parts.length > 160) c.parts.shift();
  c.parts.push({ x, y, vx, vy, life, max: life, color, size, g, bounce });
}
function sparks(c, x, y, n, colors, speed = 50, g = 160, life = 0.4) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU);
    const s = speed * rnd(0.4, 1);
    part(c, x, y, Math.cos(a) * s, Math.sin(a) * s - speed * 0.3, life * rnd(0.6, 1.2), colors[i % colors.length], rnd(0.7, 1.3), g);
  }
}
function dust(c, x, y, n, dir = 0, speed = 30) {
  for (let i = 0; i < n; i++) {
    const d = dir || (i % 2 ? 1 : -1);
    part(c, x + rnd(-2, 2), y - 1, d * rnd(8, speed), -rnd(2, 14), rnd(0.35, 0.7), i % 3 ? '#c9a77a' : '#8a6a48', rnd(1.2, 2.4), 24);
  }
}
const add = (c, it) => { if (c.items.length < 60) c.items.push({ t: 0, ...it }); };

/** Zackige Linie zwischen zwei Punkten (Blitz). */
function bolt(ctx, x0, y0, x1, y1, seg, amp, seed) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  for (let i = 1; i < seg; i++) {
    const k = i / seg;
    const o = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    const j = (o - Math.floor(o) - 0.5) * 2 * amp;
    ctx.lineTo(x0 + dx * k + nx * j, y0 + dy * k + ny * j);
  }
  ctx.lineTo(x1, y1);
}
function glowLine(ctx, color, w, alpha) {
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha * 0.35;
  ctx.strokeStyle = color;
  ctx.lineWidth = w * 3;
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = w * 0.6;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.globalAlpha = alpha * 0.7;
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
}
function flash(ctx, x, y, r, color, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,255,255,${alpha})`);
  g.addColorStop(0.35, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}
function ring(ctx, x, y, rx, ry, color, w, alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  ctx.stroke();
}

/**
 * Effekt beim Angriff eines Teammitglieds auslösen.
 * e = { cls, x, y (Fuß), size, mx, my (Mündung), hx, hy (Hand), cx, cy (Körpermitte), tx, ty (Ziel), groundY, team: [{x, y, cls, cx, cy}], boss }
 * Gibt zurück: { shake, stop } (Wucht, die PixelBattle anwendet).
 */
export function cfxFire(c, e) {
  const r = { shake: 0, stop: 0 };
  const { cls, mx, my, tx, ty, groundY } = e;
  const heavy = c.cool <= 0; // Hit-Stop höchstens alle 0.5 s, sonst ruckelt es
  const stopOnce = (v) => { if (heavy && !c.calm) { r.stop = v; c.cool = 0.5; } };
  // Eigene Effekte einzelner Fraktions-Einheiten (nur bei dieser Fraktion), sonst der Effekt der Klasse
  const own = EXCLUSIVE[`${e.origin ?? 'terran'}-${cls}`];
  const n0 = c.items.length;
  const mark = () => { if (e.back) for (let i = n0; i < c.items.length; i++) c.items[i].back = true; };
  if (own) {
    own(c, e, r, stopOnce);
    mark();
    return r;
  }
  fireClass(c, e, r, stopOnce);
  mark();
  return r;
}

function fireClass(c, e, r, stopOnce) {
  const { cls, mx, my, tx, ty, groundY } = e;
  switch (cls) {
    case 'vanguard':
      add(c, { k: 'flash', x: mx, y: my, dur: 0.09, r: 5, color: '#ffd24d' });
      part(c, e.hx ?? mx, my + 2, -rnd(6, 16), -rnd(24, 44), 0.7, '#e0b040', 1.1, 220, 0.4);
      part(c, e.hx ?? mx, my + 2, -rnd(2, 10), -rnd(30, 50), 0.7, '#e0b040', 1, 220, 0.4);
      add(c, { k: 'streak', x0: mx, y0: my, x1: tx, y1: ty, dur: 0.1, color: '#ffe9a0' });
      add(c, { k: 'impact', x: tx, y: ty, delay: 0.1, dur: 0.14, r: 4, color: '#ffd24d', sparks: 4 });
      break;
    case 'grenadier':
      add(c, { k: 'flash', x: mx, y: my, dur: 0.1, r: 6, color: '#ff9a3d' });
      add(c, { k: 'grenade', x0: mx, y0: my, x1: tx, y1: groundY - 2, dur: 0.5, arc: 26 });
      add(c, { k: 'blast', x: tx, y: groundY - 2, delay: 0.5, dur: 0.5, r: e.boss ? 20 : 14, stop: 0.05, shake: 0.3 });
      break;
    case 'shieldbearer':
      // Schildstoß: das getragene Schild leuchtet auf (heldShield), Druckwelle am Boden vor dem Schild
      c.blk = 0.4;
      add(c, { k: 'ground', x: (e.sh?.x ?? e.x + e.size * 0.3) + e.size * 0.2, y: groundY, dur: 0.4, r: 12, color: T('#7fe8ff') });
      sparks(c, (e.sh?.x ?? e.x + e.size * 0.3) + e.size * 0.2, groundY - 1, 6, [T('#7fe8ff'), '#ffffff'], 36, 140, 0.35);
      break;
    case 'colossus':
      add(c, { k: 'ground', x: e.x + e.size * 0.1, y: groundY, dur: 0.6, r: 26, color: '#e6c590' });
      dust(c, e.x + 2, groundY, 12, 0, 44);
      add(c, { k: 'flash', x: e.x + e.size * 0.15, y: groundY - 2, dur: 0.12, r: 7, color: '#ffffff' });
      r.shake = 0.22;
      stopOnce(0.05);
      break;
    case 'fieldmedic':
      add(c, { k: 'ground', x: e.x, y: groundY, dur: 0.7, r: 34, color: '#5dff8f' });
      for (const o of e.team) {
        add(c, { k: 'heal', x: o.x, y: o.y, h: e.size, dur: 0.8, delay: Math.abs(o.x - e.x) / 140 });
      }
      break;
    case 'dronedoc':
      add(c, { k: 'flash', x: e.dx ?? e.cx, y: e.dy ?? e.cy, dur: 0.18, r: 5, color: '#5dff8f' });
      for (const o of e.team) add(c, { k: 'beam', x0: e.dx ?? e.cx, y0: e.dy ?? e.cy - e.size * 0.4, x1: o.cx, y1: o.cy, dur: 0.6, color: '#5dff8f', delay: Math.abs(o.x - e.x) / 220 });
      break;
    case 'marksman':
      add(c, { k: 'laser', x0: mx, y0: my, x1: tx, y1: ty, dur: 0.22 });
      add(c, { k: 'flash', x: mx, y: my, dur: 0.1, r: 5, color: '#ffffff', delay: 0.22 });
      add(c, { k: 'streak', x0: mx, y0: my, x1: tx, y1: ty, dur: 0.12, color: '#bfe8ff', delay: 0.22, wide: true });
      add(c, { k: 'headshot', x: tx, y: ty - e.size * 0.15, delay: 0.24, dur: 0.3, stop: 0.04, shake: 0.12 });
      break;
    case 'scout':
      add(c, { k: 'flash', x: mx, y: my, dur: 0.08, r: 4, color: '#9fe8ff' });
      add(c, { k: 'streak', x0: mx, y0: my, x1: tx, y1: ty, dur: 0.09, color: '#c9f3ff' });
      add(c, { k: 'impact', x: tx, y: ty, delay: 0.09, dur: 0.12, r: 3.5, color: '#9fe8ff', sparks: 3 });
      add(c, { k: 'mark', x: tx, y: ty, dur: 0.5, r: e.size * 0.3 });
      break;
    case 'jetpack':
      // Raketensalve aus dem Werfer in der Hand (Mündung): Abschussblitz, Rauch nach hinten, flacher Bogen ins Ziel
      for (let i = 0; i < 3; i++) {
        add(c, { k: 'flash', x: mx, y: my, dur: 0.08, r: 5, color: '#ffb43d', delay: i * 0.11 });
        add(c, { k: 'rocket', x0: mx, y0: my, x1: tx + (i - 1) * 3, y1: ty + (i - 1) * 4, dur: 0.42 + i * 0.04, delay: i * 0.11, lift: 6 + i * 5, color: '#ff8a3d' });
        add(c, { k: 'blast', x: tx + (i - 1) * 3, y: ty + (i - 1) * 4 + 3, delay: 0.42 + i * 0.15, dur: 0.38, r: e.boss ? 9 : 7, shake: 0.08 });
      }
      sparks(c, mx - 3, my, 5, ['#d8d0c8', '#9a948c'], 24, -10, 0.6);
      break;
    case 'trapper':
      add(c, { k: 'wire', x0: e.hx ?? mx, y0: e.hy ?? my, x1: tx, y1: groundY - 2, dur: 0.38 });
      add(c, { k: 'snap', x: tx, y: groundY - 2, delay: 0.38, dur: 0.3 });
      break;
    case 'turret': {
      const gx = e.gx ?? e.x + e.size * 0.62, gy = e.gy ?? groundY - e.size * 0.16;
      for (let i = 0; i < 3; i++) {
        add(c, { k: 'flash', x: gx, y: gy, dur: 0.07, r: 4.5, color: '#ffb43d', delay: i * 0.07 });
        add(c, { k: 'streak', x0: gx, y0: gy, x1: tx, y1: ty + (i - 1) * 3, dur: 0.07, color: '#ffe0a0', delay: i * 0.07 });
        add(c, { k: 'impact', x: tx, y: ty + (i - 1) * 3, delay: i * 0.07 + 0.07, dur: 0.1, r: 3, color: '#ffb43d', sparks: 2 });
        part(c, gx - 2, gy, -rnd(4, 12), -rnd(22, 38), 0.6, '#e0b040', 1, 220, 0.4);
      }
      break;
    }
    case 'saboteur':
      add(c, { k: 'bolt', x0: e.hx ?? mx, y0: e.hy ?? my, x1: tx, y1: ty, dur: 0.32 });
      add(c, { k: 'static', x: tx, y: ty, delay: 0.05, dur: 0.5, r: e.size * 0.28 });
      r.shake = 0.08;
      break;
    default:
      break;
  }
  return r;
}


// ---------- Eigene Effekte der Fraktionen ----------
const grenadeArc = (c, e, color, dur = 0.5) => add(c, { k: 'grenade', x0: e.mx, y0: e.my, x1: e.tx, y1: e.groundY - 2, dur, arc: 26, color });

const EXCLUSIVE = {
  // Legion: Feuerbefehl, drei Stöße hintereinander
  'terran-vanguard': (c, e) => {
    for (let i = 0; i < 3; i++) {
      add(c, { k: 'flash', x: e.mx, y: e.my, dur: 0.07, r: 5, color: '#ff6a3d', delay: i * 0.08 });
      add(c, { k: 'streak', x0: e.mx, y0: e.my, x1: e.tx, y1: e.ty + (i - 1) * 3, dur: 0.08, color: '#ffb08a', delay: i * 0.08 });
      add(c, { k: 'impact', x: e.tx, y: e.ty + (i - 1) * 3, delay: i * 0.08 + 0.08, dur: 0.1, r: 3.2, color: '#ff6a3d', sparks: 2 });
      part(c, e.hx ?? e.mx, e.my + 2, -rnd(6, 16), -rnd(26, 46), 0.7, '#e0b040', 1.1, 220, 0.4);
    }
  },
  // Xeno: Kristallsplitter, zerspringt in fallende Facetten
  'xeno-marksman': (c, e, r) => {
    add(c, { k: 'flash', x: e.mx, y: e.my, dur: 0.12, r: 6, color: '#6fd8ff' });
    add(c, { k: 'shard', x0: e.mx, y0: e.my, x1: e.tx, y1: e.ty, dur: 0.2, delay: 0.1 });
    add(c, { k: 'shatter', x: e.tx, y: e.ty, delay: 0.3, dur: 0.5 });
    r.shake = 0.1;
  },
  // Xeno: Sporenblüte über jedem Verbündeten (Heilung)
  'xeno-fieldmedic': (c, e) => {
    add(c, { k: 'ground', x: e.x, y: e.groundY, dur: 0.7, r: 34, color: '#ffd24d' });
    for (const o of e.team) add(c, { k: 'bloom', x: o.x, y: o.y, h: e.size, dur: 1.0, delay: Math.abs(o.x - e.x) / 140 });
  },
  // Androiden: Railgun mit Aufladen, Schockring und Hit-Stop
  'android-marksman': (c, e, r, stopOnce) => {
    add(c, { k: 'charge', x: e.mx, y: e.my, dur: 0.2, r: 9 });
    add(c, { k: 'rail', x0: e.mx, y0: e.my, x1: e.tx + 6, y1: e.ty, dur: 0.26, delay: 0.2 });
    add(c, { k: 'shock', x: e.tx, y: e.ty, delay: 0.22, dur: 0.4, r: 18, color: '#9fe8ff' });
    add(c, { k: 'headshot', x: e.tx, y: e.ty - e.size * 0.1, delay: 0.22, dur: 0.3, stop: 0.05, shake: 0.16 });
    stopOnce(0.0);
  },
  // Androiden: EMP-Welle, entlädt sich in Blitzen auf den Gegner
  'android-saboteur': (c, e, r) => {
    add(c, { k: 'shock', x: e.cx, y: e.cy, dur: 0.5, r: e.size * 0.9, color: '#6fc8ff' });
    add(c, { k: 'bolt', x0: e.hx ?? e.mx, y0: e.hy ?? e.my, x1: e.tx, y1: e.ty, dur: 0.34 });
    add(c, { k: 'static', x: e.tx, y: e.ty, delay: 0.05, dur: 0.6, r: e.size * 0.35 });
    add(c, { k: 'shock', x: e.tx, y: e.ty, delay: 0.3, dur: 0.45, r: e.size * 0.6, color: '#6fc8ff' });
    r.shake = 0.1;
  },
  // Helix: Giftgasgranate, grüne Wolke bleibt liegen
  'helix-grenadier': (c, e) => {
    add(c, { k: 'flash', x: e.mx, y: e.my, dur: 0.1, r: 6, color: '#9dff3d' });
    grenadeArc(c, e, '#9dff3d');
    add(c, { k: 'cloud', x: e.tx, y: e.groundY - 2, delay: 0.5, dur: 1.7, r: e.boss ? 20 : 15, color: '#8fe83a' });
    add(c, { k: 'shock', x: e.tx, y: e.groundY - 1, delay: 0.5, dur: 0.35, r: 14, color: '#c8ff7a' });
  },
  // Helix: Fangnetz, wird geworfen, breitet sich aus und fällt über den Gegner
  'helix-trapper': (c, e) => {
    add(c, { k: 'netthrow', x0: e.hx ?? e.mx, y0: e.hy ?? e.my, x1: e.tx, y1: e.ty - e.size * 0.1, dur: 0.38 });
    add(c, { k: 'net', x: e.tx, y: e.ty, delay: 0.38, dur: 1.0, r: e.size * 0.42 });
  },
  // Piraten: Brandflasche, Flammen auf dem Boden
  'pirate-grenadier': (c, e) => {
    add(c, { k: 'flash', x: e.mx, y: e.my, dur: 0.1, r: 6, color: '#ffb43d' });
    grenadeArc(c, e, '#ff9a3d', 0.46);
    add(c, { k: 'fire', x: e.tx, y: e.groundY - 1, delay: 0.46, dur: 1.5, r: e.boss ? 20 : 14 });
    add(c, { k: 'blast', x: e.tx, y: e.groundY - 2, delay: 0.46, dur: 0.35, r: 9, shake: 0.12 });
  },
  // Orden: Glutschnitt, ein leuchtender Halbmond fährt durch den Gegner
  'order-vanguard': (c, e, r) => {
    add(c, { k: 'flash', x: e.hx ?? e.mx, y: e.hy ?? e.my, dur: 0.1, r: 6, color: '#ff8a3d' });
    add(c, { k: 'slash', x: e.tx, y: e.ty, delay: 0.05, dur: 0.32, r: e.size * 0.5 });
    add(c, { k: 'impact', x: e.tx, y: e.ty, delay: 0.12, dur: 0.18, r: 5, color: '#ff8a3d', sparks: 8 });
    r.shake = 0.1;
  },
  // Handelsgilde: Münzsalve, Münzen prasseln auf den Gegner und kullern zu Boden
  'guild-turret': (c, e) => {
    const gx = e.gx ?? e.x + e.size * 0.62, gy = e.gy ?? e.groundY - e.size * 0.16;
    for (let i = 0; i < 4; i++) {
      add(c, { k: 'coin', x0: gx, y0: gy, x1: e.tx, y1: e.ty + (i - 1.5) * 3, dur: 0.14, delay: i * 0.07 });
      add(c, { k: 'impact', x: e.tx, y: e.ty + (i - 1.5) * 3, delay: i * 0.07 + 0.14, dur: 0.12, r: 3, color: '#ffd24d', cols: ['#ffd24d', '#fff1a8', '#ffffff'], sparks: 3 });
    }
  },
  // Miliz: Schrotsalve, fünf Kugeln im Fächer
  'militia-vanguard': (c, e) => {
    add(c, { k: 'flash', x: e.mx, y: e.my, dur: 0.1, r: 7, color: '#ffcf6a' });
    for (let i = 0; i < 5; i++) {
      add(c, { k: 'streak', x0: e.mx, y0: e.my, x1: e.tx, y1: e.ty + (i - 2) * 5, dur: 0.09, color: '#ffe0a0' });
      add(c, { k: 'impact', x: e.tx, y: e.ty + (i - 2) * 5, delay: 0.09, dur: 0.1, r: 2.6, color: '#ffcf6a', sparks: 2 });
    }
    dust(c, e.mx, e.groundY, 5, 0, 20);
  },
  // Schattensyndikat: Giftpfeil, die Wolke bleibt und tropft
  'syndicate-saboteur': (c, e) => {
    add(c, { k: 'flash', x: e.hx ?? e.mx, y: e.hy ?? e.my, dur: 0.08, r: 4, color: '#ff4fd8' });
    add(c, { k: 'streak', x0: e.hx ?? e.mx, y0: e.hy ?? e.my, x1: e.tx, y1: e.ty, dur: 0.12, color: '#ff8fe8' });
    add(c, { k: 'cloud', x: e.tx, y: e.ty + e.size * 0.15, delay: 0.12, dur: 1.5, r: 11, color: '#d63fc0' });
  },
};

/** Zeit weiterschalten. api = { shake(v), stop(v), burst(x, y, colors, n, speed) }. */
export function cfxStep(c, dt, api) {
  c.cool = Math.max(0, c.cool - dt);
  c.blk = Math.max(0, (c.blk ?? 0) - dt);
  for (const it of c.items) {
    const was = it.t;
    it.t += dt;
    const at = it.delay ?? 0;
    // Einmaliger Auslöser beim Erreichen von delay (Einschlag, Wucht)
    if (!it.fired && it.t >= at) {
      it.fired = true;
      if (it.k === 'blast') {
        sparks(c, it.x, it.y, 18, ['#ffffff', '#ffcf5c', '#ff7a1a', '#3a3030'], 80, 180, 0.6);
        dust(c, it.x, it.y + 2, 10, 0, 50);
        api.shake(it.shake ?? 0.2);
        if (it.stop && !c.calm && c.cool <= 0) { api.stop(it.stop); c.cool = 0.5; }
      } else if (it.k === 'headshot') {
        sparks(c, it.x, it.y, 10, ['#ffffff', '#bfe8ff', '#7fd0ff'], 70, 120, 0.45);
        api.shake(it.shake ?? 0.1);
        if (it.stop && !c.calm && c.cool <= 0) { api.stop(it.stop); c.cool = 0.5; }
      } else if (it.k === 'impact') {
        sparks(c, it.x, it.y, it.sparks ?? 3, it.cols ?? [it.color, '#ffffff'], it.sparks > 5 ? 70 : 40, 140, 0.3);
      } else if (it.k === 'shatter') {
        sparks(c, it.x, it.y, 14, ['#6fd8ff', '#ffd24d', '#ffffff'], 60, 150, 0.7);
        api.shake(0.08);
      } else if (it.k === 'snap') {
        sparks(c, it.x, it.y, 10, ['#ffd24d', '#ffffff', '#c8c8c8'], 50, 150, 0.4);
        api.shake(0.1);
      }
    }
    void was;
  }
  c.items = c.items.filter((it) => it.t < (it.delay ?? 0) + it.dur + 0.02);
  for (const p of c.parts) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.g * dt;
    if (p.bounce && p.floor != null && p.y > p.floor) { p.y = p.floor; p.vy *= -p.bounce; p.vx *= 0.6; }
  }
  c.parts = c.parts.filter((p) => p.life > 0);
}

/** Effekte und Teilchen zeichnen (nach den Figuren). groundY wird für Aufprallen der Hülsen gebraucht. */
/** Flache Schüsse, die aus hinteren Reihen hinter den vorderen Figuren entlanglaufen (Ebene 'back'). */
const BACK_KINDS = new Set(['streak', 'laser', 'rail', 'shard', 'bolt', 'beam', 'coin', 'wire', 'netthrow', 'charge']);
/**
 * Zeichnen. layer: 'back' = nur flache Schüsse hinterer Reihen (vor den Figuren aufrufen), 'front' (Standard) = alles andere.
 * So laufen Schüsse der hinteren Reihen hinter den Kameraden vorne entlang statt durch sie hindurch (Regelwerk, Ebenen).
 */
export function cfxDraw(ctx, c, groundY, layer = 'front') {
  ctx.save();
  if (layer !== 'back') for (const p of c.parts) {
    p.floor = groundY;
    const a = clamp(p.life / p.max * 1.6);
    ctx.globalAlpha = p.smoke ? a * 0.45 : a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (p.size / 2) * (p.smoke ? 1 + (1 - p.life / p.max) * 1.6 : 1), 0, TAU);
    ctx.fill();
  }
  for (const it of c.items) {
    const lt = it.t - (it.delay ?? 0);
    if (lt < 0) continue;
    if ((layer === 'back') !== !!(it.back && BACK_KINDS.has(it.k))) continue;
    const k = clamp(lt / it.dur);
    ctx.globalAlpha = 1;
    switch (it.k) {
      case 'flash': flash(ctx, it.x, it.y, it.r * (0.7 + 0.5 * k), it.color, 1 - k); break;
      case 'streak':
        ctx.beginPath();
        ctx.moveTo(it.x0 + (it.x1 - it.x0) * clamp(k * 1.6 - 0.6), it.y0 + (it.y1 - it.y0) * clamp(k * 1.6 - 0.6));
        ctx.lineTo(it.x0 + (it.x1 - it.x0) * clamp(k * 1.6), it.y0 + (it.y1 - it.y0) * clamp(k * 1.6));
        glowLine(ctx, it.color, it.wide ? 1.4 : 0.9, 1 - k * 0.4);
        break;
      case 'impact': flash(ctx, it.x, it.y, it.r * (0.6 + k), it.color, 1 - k); break;
      case 'grenade': {
        const x = it.x0 + (it.x1 - it.x0) * k;
        const y = it.y0 + (it.y1 - it.y0) * k - Math.sin(k * Math.PI) * it.arc;
        // Granate gut lesbar: kurze Glutspur entlang der Flugbahn, runder Körper mit Kontur, blinkender Zünder
        const kb = Math.max(0, k - 0.08);
        const xb = it.x0 + (it.x1 - it.x0) * kb, yb = it.y0 + (it.y1 - it.y0) * kb - Math.sin(kb * Math.PI) * it.arc;
        ctx.beginPath(); ctx.moveTo(xb, yb); ctx.lineTo(x, y);
        glowLine(ctx, it.color ?? '#ffb43d', 0.9, 0.55);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#14141a';
        ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fill();
        ctx.fillStyle = it.color ? '#4a6a2a' : '#4a4a56';
        ctx.beginPath(); ctx.arc(x - 0.3, y - 0.3, 1.8, 0, TAU); ctx.fill();
        flash(ctx, x + 0.8, y - 1.6, 2.2, it.color ?? '#ff5a3a', 0.6 + 0.4 * Math.sin(lt * 40));
        if (Math.random() < 0.3) c.parts.push({ x, y, vx: 0, vy: -4, life: 0.25, max: 0.25, color: '#c8c0b0', size: 1.2, g: 0, bounce: 0, smoke: true });
        break;
      }
      case 'blast': {
        flash(ctx, it.x, it.y - it.r * 0.4, it.r * (0.6 + k * 0.7), '#ff9a3d', (1 - k) * 0.95);
        ring(ctx, it.x, it.y + 1, it.r * 2.4 * k, it.r * 0.5 * k, '#fff2cc', 1.4, (1 - k) * 0.9);
        ring(ctx, it.x, it.y + 1, it.r * 1.8 * k, it.r * 0.35 * k, '#ff9a3d', 2.2, (1 - k) * 0.5);
        break;
      }
      case 'ripple': break; // wird in cfxAmbient auf der Kuppel gezeichnet
      case 'ground': ring(ctx, it.x, it.y, it.r * k, it.r * 0.18 * k + 0.5, it.color, 1.3, (1 - k) * 0.85); break;
      case 'pulse': {
        const R = it.r * (0.4 + 0.8 * k);
        ctx.globalAlpha = (1 - k) * 0.8;
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 1.6 * (1 - k) + 0.4;
        ctx.beginPath();
        ctx.arc(it.x, it.y, R, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
        ctx.globalAlpha = (1 - k) * 0.25;
        ctx.fillStyle = it.color;
        ctx.fill();
        break;
      }
      case 'heal': {
        // Heilung (immer grün): weiche Lichtsäule steigt an der Figur auf, ein Ring am Boden, zwei Pluszeichen
        const a = Math.sin(Math.PI * clamp(k * 1.2));
        const g = ctx.createLinearGradient(0, it.y, 0, it.y - it.h);
        g.addColorStop(0, `rgba(93,255,143,${0.32 * a})`);
        g.addColorStop(1, 'rgba(93,255,143,0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(it.x - 5, it.y - it.h * (0.4 + 0.6 * k), 10, it.h * (0.4 + 0.6 * k));
        ctx.globalCompositeOperation = 'source-over';
        ring(ctx, it.x, it.y, 5 + 4 * k, 1.4 + k, '#5dff8f', 0.8, (1 - k) * 0.8);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#c8ffd8';
        for (let i = 0; i < 2; i++) {
          const px = it.x + (i ? 3 : -3), py = it.y - it.h * (0.35 + 0.5 * clamp(k * 1.3 - i * 0.25));
          ctx.fillRect(px - 1.5, py - 0.4, 3, 0.8);
          ctx.fillRect(px - 0.4, py - 1.5, 0.8, 3);
        }
        break;
      }
      case 'beam': {
        ctx.beginPath();
        ctx.moveTo(it.x0, it.y0);
        const mx = (it.x0 + it.x1) / 2, my = Math.min(it.y0, it.y1) - 8 - Math.sin(lt * 18) * 1.5;
        ctx.quadraticCurveTo(mx, my, it.x1, it.y1);
        glowLine(ctx, it.color, 1.1, (1 - k) * 0.95);
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = '#e6ffee';
        const q = (lt * 2.2) % 1;
        const bx = (1 - q) * (1 - q) * it.x0 + 2 * (1 - q) * q * mx + q * q * it.x1;
        const by = (1 - q) * (1 - q) * it.y0 + 2 * (1 - q) * q * my + q * q * it.y1;
        ctx.beginPath(); ctx.arc(bx, by, 1.2, 0, TAU); ctx.fill();
        break;
      }
      case 'laser': {
        ctx.globalAlpha = 0.5 + 0.4 * k;
        ctx.strokeStyle = '#ff3b30';
        ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.moveTo(it.x0, it.y0); ctx.lineTo(it.x1, it.y1); ctx.stroke();
        flash(ctx, it.x1, it.y1, 2.5 + 3 * (1 - k), '#ff3b30', 0.9);
        break;
      }
      case 'headshot': {
        flash(ctx, it.x, it.y, 5 + 7 * k, '#bfe8ff', (1 - k) * 0.9);
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.7;
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4 + 0.4;
          ctx.beginPath();
          ctx.moveTo(it.x + Math.cos(a) * 3, it.y + Math.sin(a) * 3);
          ctx.lineTo(it.x + Math.cos(a) * (6 + 8 * k), it.y + Math.sin(a) * (6 + 8 * k));
          ctx.stroke();
        }
        break;
      }
      case 'mark': {
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.strokeStyle = '#9fe8ff';
        ctx.lineWidth = 0.7;
        const R = it.r * (1.5 - 0.5 * clamp(k * 3));
        ctx.beginPath(); ctx.arc(it.x, it.y, R, 0, TAU); ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4;
          ctx.beginPath();
          ctx.moveTo(it.x + Math.cos(a) * (R - 2), it.y + Math.sin(a) * (R - 2));
          ctx.lineTo(it.x + Math.cos(a) * (R + 2), it.y + Math.sin(a) * (R + 2));
          ctx.stroke();
        }
        break;
      }
      case 'flame': {
        const x1 = it.x1, y1 = it.y1;
        const L = Math.hypot(x1 - it.x, y1 - it.y);
        const a = Math.atan2(y1 - it.y, x1 - it.x);
        const reach = L * clamp(k * 3) * (1 - k * 0.3);
        const wid = 2 + reach * 0.22;
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(a);
        for (const [col, s] of [['rgba(255,90,20,0.55)', 1], ['rgba(255,170,50,0.75)', 0.65], ['rgba(255,240,170,0.9)', 0.3]]) {
          ctx.globalAlpha = 1 - k * 0.6;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          const fl = Math.sin(lt * 60) * 1.2;
          ctx.quadraticCurveTo(reach * 0.5, -wid * s + fl, reach, fl * 0.5);
          ctx.quadraticCurveTo(reach * 0.5, wid * s - fl, 0, 0);
          ctx.fill();
        }
        ctx.restore();
        break;
      }
      case 'wire': {
        const x = it.x0 + (it.x1 - it.x0) * k;
        const y = it.y0 + (it.y1 - it.y0) * k - Math.sin(k * Math.PI) * 16;
        ctx.globalAlpha = 0.8;
        ctx.strokeStyle = '#d9b860';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(it.x0, it.y0);
        ctx.quadraticCurveTo((it.x0 + x) / 2, Math.min(it.y0, y) - 6, x, y);
        ctx.stroke();
        ctx.fillStyle = '#ffd24d';
        ctx.beginPath(); ctx.arc(x, y, 1.4, 0, TAU); ctx.fill();
        break;
      }
      case 'snap': {
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = '#ffd24d';
        ctx.lineWidth = 0.8;
        const R = 3 + 6 * k;
        ctx.beginPath(); ctx.arc(it.x, it.y, R, Math.PI, TAU); ctx.stroke();
        ctx.fillStyle = '#ffd24d';
        ctx.fillRect(it.x - 0.8, it.y - 6 - 4 * k, 1.6, 1.6);
        break;
      }
      case 'bolt': {
        ctx.globalAlpha = 1;
        for (let i = 0; i < 3; i++) {
          bolt(ctx, it.x0, it.y0, it.x1, it.y1 + rnd(-2, 2), 9, 4 - i, Math.floor(lt * 40) + i * 7);
          glowLine(ctx, i ? '#9fd4ff' : '#4aa8ff', i ? 0.6 : 1.1, (1 - k) * (i ? 0.7 : 1));
        }
        break;
      }
      case 'static': {
        ctx.globalAlpha = (1 - k) * 0.9;
        for (let i = 0; i < 3; i++) {
          const a = rnd(0, TAU), r2 = it.r * rnd(0.4, 1);
          bolt(ctx, it.x + Math.cos(a) * r2 * 0.2, it.y + Math.sin(a) * r2 * 0.2, it.x + Math.cos(a) * r2, it.y + Math.sin(a) * r2, 4, 2, Math.floor(lt * 30) + i);
          glowLine(ctx, '#7fc8ff', 0.6, (1 - k) * 0.9);
        }
        break;
      }

      case 'rocket': {
        const cx1 = (it.x0 + it.x1) / 2, cy1 = Math.min(it.y0, it.y1) - it.lift;
        const at = (u) => [(1 - u) * (1 - u) * it.x0 + 2 * (1 - u) * u * cx1 + u * u * it.x1, (1 - u) * (1 - u) * it.y0 + 2 * (1 - u) * u * cy1 + u * u * it.y1];
        const [x, y] = at(k), [xb, yb] = at(Math.max(0, k - 0.04));
        const ang = Math.atan2(y - yb, x - xb);
        // Rauch: kurze, sich auflösende Spur (keine lange Perlenkette über das ganze Feld)
        if (Math.random() < 0.6) c.parts.push({ x: xb, y: yb, vx: rnd(-2, 2), vy: rnd(-5, -1), life: 0.35, max: 0.35, color: '#d8d0c4', size: rnd(1.8, 2.6), g: -4, bounce: 0, smoke: true });
        flash(ctx, xb, yb, 6, it.color, 1);
        flash(ctx, xb, yb, 2.5, '#ffffff', 1);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = '#d8dae4';
        ctx.fillRect(-3.2, -1, 6.4, 2);
        ctx.fillStyle = '#e8453a';
        ctx.fillRect(2, -1, 1.6, 2);
        ctx.fillStyle = '#7a7e8c';
        ctx.fillRect(-3.2, -1.6, 1.2, 3.2);
        ctx.restore();
        break;
      }
      case 'shard': {
        const x = it.x0 + (it.x1 - it.x0) * k, y = it.y0 + (it.y1 - it.y0) * k;
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#6fd8ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(it.x0 + (x - it.x0) * 0.4, it.y0 + (y - it.y0) * 0.4); ctx.lineTo(x, y); ctx.stroke();
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(lt * 30);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#bff3ff';
        ctx.beginPath(); ctx.moveTo(3.2, 0); ctx.lineTo(0, 1.6); ctx.lineTo(-3.2, 0); ctx.lineTo(0, -1.6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd24d';
        ctx.beginPath(); ctx.moveTo(3.2, 0); ctx.lineTo(0, -1.6); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
        flash(ctx, x, y, 5, '#6fd8ff', 0.8);
        break;
      }
      case 'shatter': {
        flash(ctx, it.x, it.y, 6 + 8 * k, '#bff3ff', (1 - k) * 0.8);
        ctx.globalAlpha = (1 - k) * 0.95;
        for (let i = 0; i < 6; i++) {
          const a = i * (TAU / 6) + 0.3, d = 3 + k * 12;
          ctx.save();
          ctx.translate(it.x + Math.cos(a) * d, it.y + Math.sin(a) * d + k * k * 8);
          ctx.rotate(a + k * 5);
          ctx.fillStyle = i % 2 ? '#bff3ff' : '#ffd24d';
          ctx.beginPath(); ctx.moveTo(2.4, 0); ctx.lineTo(0, 1.1); ctx.lineTo(-2.4, 0); ctx.lineTo(0, -1.1); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'bloom': {
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.95;
        const by = it.y - it.h * 0.55 - k * 6;
        for (let i = 0; i < 6; i++) {
          const a = i * (TAU / 6) + k * 2;
          ctx.fillStyle = i % 2 ? '#ffd24d' : '#7fe8ff';
          ctx.beginPath(); ctx.ellipse(it.x + Math.cos(a) * 3.2 * (0.5 + k), by + Math.sin(a) * 3.2 * (0.5 + k) * 0.6, 2, 1, a, 0, TAU); ctx.fill();
        }
        flash(ctx, it.x, by, 4, '#fff1a8', 0.7);
        for (let i = 0; i < 4; i++) {
          const yy = it.y - ((k * 1.2 + i * 0.25) % 1) * it.h;
          ctx.globalAlpha = (1 - k) * 0.8;
          ctx.fillStyle = '#c8ffd8';
          ctx.fillRect(it.x - 6 + i * 4 + Math.sin(k * 6 + i) * 1.5, yy, 1, 1);
        }
        break;
      }
      case 'charge': {
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#9fe8ff';
        ctx.lineWidth = 0.8;
        for (let i = 0; i < 2; i++) {
          const R = it.r * (1 - ((k + i * 0.5) % 1));
          ctx.beginPath(); ctx.arc(it.x, it.y, Math.max(0.5, R), 0, TAU); ctx.stroke();
        }
        flash(ctx, it.x, it.y, 3 + 4 * k, '#ffffff', 0.4 + 0.6 * k);
        break;
      }
      case 'rail': {
        const a = 1 - k;
        ctx.beginPath(); ctx.moveTo(it.x0, it.y0); ctx.lineTo(it.x1, it.y1);
        glowLine(ctx, '#7fe8ff', 3.4 * a + 0.8, 0.95);
        for (let i = 1; i < 5; i++) {
          const u = i / 5 + k * 0.1;
          ring(ctx, it.x0 + (it.x1 - it.x0) * u, it.y0 + (it.y1 - it.y0) * u, 1.5 + 2 * k, 4 + 3 * k, '#dff9ff', 0.6, a * 0.7);
        }
        flash(ctx, it.x0, it.y0, 7, '#ffffff', a);
        break;
      }
      case 'shock': ring(ctx, it.x, it.y, it.r * k, it.r * k * 0.8, it.color, 1.8 * (1 - k) + 0.4, (1 - k) * 0.9); ring(ctx, it.x, it.y, it.r * k * 0.7, it.r * k * 0.56, '#ffffff', 0.7, (1 - k) * 0.7); break;
      case 'cloud': {
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4 + it.x, rr = it.r * (0.35 + 0.65 * clamp(lt * 2.5)) * (0.5 + 0.35 * ((i % 3) / 2));
          const px = it.x + Math.cos(a) * rr * 0.9, py = it.y - Math.abs(Math.sin(a * 1.7)) * rr * 0.7 - k * 5 + Math.sin(lt * 2 + i) * 1;
          const al = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * 0.42;
          flash(ctx, px, py, rr * 0.8, it.color, al);
        }
        break;
      }
      case 'netthrow': {
        const x = it.x0 + (it.x1 - it.x0) * k, y = it.y0 + (it.y1 - it.y0) * k - Math.sin(k * Math.PI) * 14;
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#e6d9a0';
        ctx.lineWidth = 0.4;
        const R = 1.5 + 4 * k;
        ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.moveTo(x - R, y); ctx.lineTo(x + R, y); ctx.moveTo(x, y - R); ctx.lineTo(x, y + R); ctx.stroke();
        break;
      }
      case 'net': {
        const R = it.r * (0.7 + 0.3 * clamp(k * 3)), cy = it.y + k * k * it.r * 0.5;
        ctx.globalAlpha = (k < 0.7 ? 1 : (1 - k) / 0.3) * 0.95;
        ctx.strokeStyle = '#e6d9a0';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.moveTo(it.x, cy); ctx.lineTo(it.x + Math.cos(a) * R, cy + Math.sin(a) * R * 0.9); }
        for (const f of [0.35, 0.65, 1]) { ctx.moveTo(it.x + R * f, cy); ctx.ellipse(it.x, cy, R * f, R * f * 0.9, 0, 0, TAU); }
        ctx.stroke();
        ctx.fillStyle = '#9dff3d';
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.fillRect(it.x + Math.cos(a) * R - 0.7, cy + Math.sin(a) * R * 0.9 - 0.7, 1.4, 1.4); }
        break;
      }
      case 'fire': {
        const fade = k < 0.12 ? k / 0.12 : k > 0.75 ? (1 - k) / 0.25 : 1;
        for (let i = 0; i < 7; i++) {
          const fx = it.x + (i - 3) * it.r * 0.22, fh = (4 + (i % 3) * 2.5) * (0.7 + 0.3 * Math.sin(lt * 14 + i * 2)) * fade;
          for (const [col, s2] of [['rgba(255,90,20,0.7)', 1], ['rgba(255,190,60,0.85)', 0.65], ['rgba(255,245,180,0.95)', 0.3]]) {
            ctx.globalAlpha = 1;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(fx - 2 * s2, it.y);
            ctx.quadraticCurveTo(fx - 1.2 * s2, it.y - fh * 0.6 * s2, fx + Math.sin(lt * 9 + i) * 1, it.y - fh * s2);
            ctx.quadraticCurveTo(fx + 1.2 * s2, it.y - fh * 0.6 * s2, fx + 2 * s2, it.y);
            ctx.fill();
          }
        }
        flash(ctx, it.x, it.y - 3, it.r * 0.9, '#ff7a1a', 0.25 * fade);
        break;
      }
      case 'slash': {
        const R = it.r;
        const sw = clamp(k * 2.2);
        ctx.globalAlpha = (1 - clamp((k - 0.4) / 0.6));
        for (const [col, w] of [['#ff5a1a', 3.4], ['#ffb43d', 1.8], ['#ffffff', 0.7]]) {
          ctx.strokeStyle = col;
          ctx.lineWidth = w;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(it.x - R * 0.2, it.y + R * 0.15, R, -2.0, -2.0 + sw * 2.3);
          ctx.stroke();
        }
        break;
      }
      case 'coin': {
        const x = it.x0 + (it.x1 - it.x0) * k, y = it.y0 + (it.y1 - it.y0) * k - Math.sin(k * Math.PI) * 3;
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffd24d';
        ctx.beginPath(); ctx.ellipse(x, y, 1.6, 1.6 * Math.abs(Math.cos(lt * 40)) + 0.3, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff1a8';
        ctx.fillRect(x - 0.4, y - 0.4, 0.8, 0.8);
        flash(ctx, x, y, 3.5, '#ffd24d', 0.5);
        break;
      }
      default: break;
    }
  }
  ctx.restore();
}


/**
 * Kuppel über dem Trupp. Mit c.dome = { x1, top, gy } (PixelBattle, Regelwerk): großer Viertelkreis vom linken Bildrand
 * bis vor die Front, spannt Truppe, Flieger und Fahrzeug ein. Sonst (Galerie): Halbkuppel über den Figuren.
 */
function domeOf(team, c) {
  if (c?.dome) {
    const { x1, top, gy } = c.dome;
    return { x0: -x1, x1, mid: 0, rx: x1, H: gy - top, gy, quarter: true };
  }
  const xs = team.map((m) => m.x);
  const x0 = Math.min(...xs) - 12, x1 = Math.max(...xs) + 14;
  const gy = Math.max(...team.map((m) => m.ground ?? m.y));
  const H = Math.max(...team.map((m) => (gy - m.y) + m.size)) * 1.14 + 4;
  return { x0, x1, mid: (x0 + x1) / 2, rx: (x1 - x0) / 2, H, gy };
}
/** Pfad der Kuppel: front = vorderer Rand (Bogen oben), sonst volle Halbellipse. Der Bodenring liegt flach davor. */
function domePath(ctx, d, front) {
  ctx.beginPath();
  ctx.ellipse(d.mid, d.gy, d.rx, d.H, 0, Math.PI, TAU);
  if (front) ctx.ellipse(d.mid, d.gy, d.rx, d.rx * 0.16, 0, 0, Math.PI);
}
/** Wabenmuster auf der Kuppel (perspektivisch gestaucht zum Rand). */
function hexLattice(ctx, d, t, a) {
  ctx.globalAlpha = a * (0.7 + 0.3 * Math.sin(t * 2));
  ctx.strokeStyle = T('#bff6ff');
  ctx.lineWidth = 0.35;
  const sz = 7;
  for (let row = 0; row < d.H / (sz * 0.86) + 1; row++) {
    const x0 = Math.max(d.x0, -sz * 3);
    for (let col = -1; col < (d.x1 - x0) / (sz * 1.5) + 2; col++) {
      const cx = x0 + col * sz * 1.5 + (row % 2 ? sz * 0.75 : 0);
      const cy = d.gy - row * sz * 0.86;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const an = (i * TAU) / 6;
        const px = cx + Math.cos(an) * sz * 0.5, py = cy + Math.sin(an) * sz * 0.5;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
}

/** Aufbau der Kuppel (c.bd): läuft ab dem ersten Bild mit Schildwall, bleibt über kurze Pausen stehen, baut sich nach längerer Pause neu auf. */
function domeBuild(c, t, dt) {
  const b = (c.bd ??= { age: 0, last: -9, key: '' });
  if (t - b.last > 2) b.age = 0;
  if (b.stamp !== t) { b.age += dt; b.stamp = t; }
  b.last = t;
  b.build = clamp((b.age - 0.35) / 1.0);
  return b;
}
/** Kuppel nur bis zur aktuellen Aufbauhöhe zeigen (wird vom Boden hochgezogen). */
function buildClip(ctx, d, b) {
  if (b.build >= 1) return;
  const h = d.H * (b.build * b.build * (3 - 2 * b.build)) * 1.05;
  ctx.beginPath();
  ctx.rect(d.x0 - 8, d.gy - h, d.x1 - d.x0 + 16, h + 10);
  ctx.clip();
}

/** Dauereffekte HINTER den Figuren: Innenwand der Schildwall-Kuppel und Lichtfleck am Boden (gibt Tiefe). */
export function cfxBack(ctx, c, team, t, dt = 0.016) {
  const walls = team.filter((m) => m.cls === 'shieldbearer' || m.cls === 'colossus');
  if (walls.length < 2) { c.bd = null; c.domeGeom = null; return; }
  const d = domeOf(team, c);
  c.domeGeom = d;
  const b = domeBuild(c, t, dt);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.save();
  buildClip(ctx, d, b);
  // Lichtfleck am Boden
  ctx.globalCompositeOperation = 'lighter';
  const gg = ctx.createRadialGradient(d.mid, d.gy, 0, d.mid, d.gy, d.rx);
  gg.addColorStop(0, T(`rgba(90,200,255,${0.18 + 0.06 * pulse})`));
  gg.addColorStop(1, T('rgba(90,200,255,0)'));
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.ellipse(d.mid, d.gy + 1, d.rx, d.rx * 0.16, 0, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // Innenwand: Verlauf von transparent (Mitte) zu hell (Rand)
  const g = ctx.createRadialGradient(d.mid, d.gy, d.rx * 0.15, d.mid, d.gy, d.rx * 1.05);
  g.addColorStop(0, T('rgba(110,220,255,0)'));
  g.addColorStop(0.75, T(`rgba(110,220,255,${0.1 + 0.05 * pulse})`));
  g.addColorStop(1, T('rgba(160,240,255,0.34)'));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(d.mid, d.gy, d.rx, d.H, 0, Math.PI, TAU);
  ctx.fill();
  // hinterer Rand (dünn, schwach)
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = T('#8fe8ff');
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(d.mid, d.gy, d.rx, d.rx * 0.16, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.restore();
}

/**
 * Angriffseffekt eines Fahrzeugs (Mündung mx/my, Ziel tx/ty): jede Bauart hat ihre eigene Optik und ihren Rückstoß-Effekt.
 * e: { id, x, y, mx, my, tx, ty, groundY, boss, size, team }
 */
export function cfxVehicle(c, e) {
  const r = { shake: 0 };
  const { id, mx, my, tx, ty, groundY } = e;
  switch (id) {
    case 'titan':
      add(c, { k: 'flash', x: mx, y: my, dur: 0.14, r: 11, color: '#ffb43d' });
      dust(c, mx, my + 4, 6, 0, 30);
      add(c, { k: 'streak', x0: mx, y0: my, x1: tx, y1: ty, dur: 0.12, color: '#ffd9a0', wide: true });
      add(c, { k: 'blast', x: tx, y: ty + 4, delay: 0.12, dur: 0.45, r: e.boss ? 20 : 15, shake: 0.18, stop: 0.04 });
      r.shake = 0.12;
      break;
    case 'stomper':
      // Stampfen: Staubring läuft über den Boden zum Gegner
      for (let i = 0; i < 4; i++) add(c, { k: 'ground', x: e.x + 18 + (tx - e.x - 18) * (i / 3), y: groundY, delay: i * 0.1, dur: 0.45, r: 12 + i * 2, color: '#e6c590' });
      dust(c, e.x + 6, groundY, 12, 0, 40);
      add(c, { k: 'blast', x: tx, y: groundY - 2, delay: 0.38, dur: 0.45, r: e.boss ? 18 : 13, shake: 0.2 });
      r.shake = 0.25;
      break;
    case 'artillery':
      add(c, { k: 'flash', x: mx, y: my, dur: 0.12, r: 9, color: '#ffcf3d' });
      sparks(c, mx, my, 8, ['#ffcf3d', '#ffffff'], 40, 100, 0.4);
      add(c, { k: 'grenade', x0: mx, y0: my, x1: tx, y1: groundY - 2, dur: 0.7, arc: 54 });
      add(c, { k: 'blast', x: tx, y: groundY - 2, delay: 0.7, dur: 0.55, r: e.boss ? 24 : 18, stop: 0.05, shake: 0.28 });
      break;
    case 'miner':
      add(c, { k: 'flash', x: mx, y: my, dur: 0.1, r: 6, color: '#ff7a1a' });
      add(c, { k: 'grenade', x0: mx, y0: my, x1: tx, y1: groundY - 2, dur: 0.55, arc: 18 });
      add(c, { k: 'blast', x: tx, y: groundY - 2, delay: 0.55, dur: 0.5, r: e.boss ? 20 : 15, shake: 0.2 });
      break;
    case 'gunship':
    case 'dropship':
      for (let i = 0; i < 3; i++) {
        add(c, { k: 'rocket', x0: mx, y0: my, x1: tx + (i - 1) * 4, y1: ty + (i - 1) * 5, dur: 0.42 + i * 0.03, delay: i * 0.09, lift: 8 + i * 5, color: id === 'gunship' ? '#ff5c3d' : '#ff9a3d' });
        add(c, { k: 'blast', x: tx + (i - 1) * 4, y: ty + (i - 1) * 5 + 3, delay: 0.42 + i * 0.12, dur: 0.35, r: e.boss ? 9 : 7, shake: 0.06 });
      }
      add(c, { k: 'flash', x: mx, y: my, dur: 0.1, r: 6, color: '#ffb43d' });
      break;
    case 'carrier':
      for (let i = 0; i < 3; i++) {
        add(c, { k: 'streak', x0: mx, y0: my + i * 2, x1: tx, y1: ty + (i - 1) * 6, dur: 0.1, delay: i * 0.08, color: '#7fe8ff', wide: true });
        add(c, { k: 'impact', x: tx, y: ty + (i - 1) * 6, delay: 0.1 + i * 0.08, dur: 0.14, r: 4, color: '#3dd6e8', sparks: 3 });
      }
      add(c, { k: 'flash', x: mx, y: my, dur: 0.1, r: 6, color: '#3dd6e8' });
      break;
    case 'bike':
      for (let i = 0; i < 4; i++) {
        add(c, { k: 'streak', x0: mx, y0: my, x1: tx, y1: ty + (i % 2 ? 3 : -3), dur: 0.07, delay: i * 0.06, color: '#7fffc8' });
        add(c, { k: 'impact', x: tx, y: ty + (i % 2 ? 3 : -3), delay: 0.07 + i * 0.06, dur: 0.1, r: 3, color: '#3dffb0', sparks: 2 });
      }
      add(c, { k: 'flash', x: mx, y: my, dur: 0.08, r: 4, color: '#3dffb0' });
      break;
    case 'medevac':
      for (const o of e.team ?? []) add(c, { k: 'heal', x: o.x, y: o.y, h: e.size ?? 40, dur: 0.8, delay: Math.abs(o.x - e.x) / 160 });
      break;
    case 'scout': // Späh-Gleiter: leichte Schiene unter der Nase
      add(c, { k: 'rail', x0: mx, y0: my, x1: tx, y1: ty, dur: 0.2 });
      add(c, { k: 'impact', x: tx, y: ty, delay: 0.04, dur: 0.14, r: 4, color: '#7fe8ff', sparks: 3 });
      add(c, { k: 'mark', x: tx, y: ty, dur: 0.45, r: (e.size ?? 40) * 0.28 });
      break;
    case 'transport': // Truppengleiter: Zwillings-MG auf dem Dach, kurze Feuerstöße
      for (let i = 0; i < 4; i++) {
        add(c, { k: 'flash', x: mx, y: my + (i % 2 ? 1.5 : -1.5), dur: 0.06, r: 4, color: '#ffd24d', delay: i * 0.07 });
        add(c, { k: 'streak', x0: mx, y0: my + (i % 2 ? 1.5 : -1.5), x1: tx, y1: ty + (i % 2 ? 3 : -3), dur: 0.07, delay: i * 0.07, color: '#ffe9a0' });
        add(c, { k: 'impact', x: tx, y: ty + (i % 2 ? 3 : -3), delay: 0.07 + i * 0.07, dur: 0.1, r: 3, color: '#ffd24d', sparks: 2 });
      }
      break;
    case 'prism': // nur Begleiter (das aktive Prisma zeichnet seinen Dauerstrahl selbst): kurzer Lichtstoß
      add(c, { k: 'flash', x: mx, y: my, dur: 0.14, r: 6, color: '#ff4fd8' });
      add(c, { k: 'streak', x0: mx, y0: my, x1: tx, y1: ty, dur: 0.18, color: '#ff9ff0', wide: true });
      add(c, { k: 'impact', x: tx, y: ty, delay: 0.1, dur: 0.2, r: 6, color: '#ff4fd8', sparks: 4 });
      break;
    default: // Läufer, Bunker: Mündungsfeuer + schwere Salve
      add(c, { k: 'flash', x: mx, y: my, dur: 0.12, r: 8, color: '#ffd24d' });
      dust(c, mx, my + 3, 3, 0, 20);
      for (let i = 0; i < 2; i++) {
        add(c, { k: 'streak', x0: mx, y0: my, x1: tx, y1: ty + (i ? 4 : -2), dur: 0.1, delay: i * 0.12, color: '#ffe9a0', wide: true });
        add(c, { k: 'impact', x: tx, y: ty + (i ? 4 : -2), delay: 0.1 + i * 0.12, dur: 0.15, r: 5, color: '#ffd24d', sparks: 4 });
      }
      r.shake = 0.05;
  }
  return r;
}

/** Gegner trifft den Schild: getragene Schilde leuchten kurz auf. */
export function cfxBlock(c) { c.blk = 0.4; }

/**
 * Getragenes Energieschild (Regelwerk): der Schildträger hält seinen Schildgenerator vor sich, das Spiel projiziert davor
 * eine leicht gewölbte Energiewand. Sie beginnt direkt an der Vorderkante des Generators (m.sh aus figuren.json, mit der
 * gezeichneten Pose), reicht etwas über den Kopf bis zum Boden und ist so größer als der Träger. Fraktionsfarbe über T().
 * Bleibt stehen (kein Aufflackern), leuchtet bei Treffern und beim Schildstoß. Pixelgrafik ohne Anker: feste Lage vor dem Körper.
 */
function heldShield(ctx, m, t, k) {
  const S = m.size;
  const big = m.cls === 'colossus';
  const g0 = m.ground ?? m.y;
  const sh = m.sh;
  const x = sh ? sh.x + S * 0.07 : m.x + S * (big ? 0.34 : 0.3);
  const top = sh ? Math.min(sh.y0 - S * 0.12, g0 - S * (big ? 1.12 : 1.08)) : g0 - S * (big ? 0.92 : 0.86);
  const bot = g0 - S * 0.02;
  const bow = S * (big ? 0.13 : 0.11);
  const mid = (top + bot) / 2;
  ctx.save();
  // Projektion: feine Lichtfäden von der Generatorkante zur Wand (zeigt, woher das Schild kommt)
  if (sh) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = T('#9ff0ff');
    ctx.lineWidth = 0.5;
    for (const f of [0, 0.5, 1]) {
      const sy = sh.y0 + (sh.y1 - sh.y0) * f;
      const wy = top + (bot - top) * (0.12 + f * 0.76);
      ctx.globalAlpha = 0.35 + 0.35 * k + 0.1 * Math.sin(t * 7 + f * 3);
      ctx.beginPath(); ctx.moveTo(sh.x, sy); ctx.lineTo(x + bow * 0.9 * Math.sin(Math.PI * (0.12 + f * 0.76)), wy); ctx.stroke();
    }
    ctx.globalAlpha = 0.5 + 0.4 * k;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(sh.x, sh.y0); ctx.lineTo(sh.x, sh.y1); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + bow * 2, mid, x, bot);
    ctx.lineTo(x - bow * 0.5, bot);
    ctx.quadraticCurveTo(x + bow * 1.3, mid, x - bow * 0.5, top + 1);
    ctx.closePath();
  };
  path();
  const g = ctx.createLinearGradient(x - bow, 0, x + bow * 2, 0);
  g.addColorStop(0, T(`rgba(110,220,255,${0.1 + 0.12 * k})`));
  g.addColorStop(1, T(`rgba(170,245,255,${0.36 + 0.4 * k})`));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = T('#dffaff');
  ctx.lineWidth = 0.3;
  ctx.globalAlpha = 0.3 + 0.45 * k;
  const sz = 3.4;
  for (let r = 0; r < (bot - top) / (sz * 0.86) + 1; r++) {
    for (let cI = -1; cI < 3; cI++) {
      const cx = x - bow + cI * sz * 1.5 + (r % 2 ? sz * 0.75 : 0), cy = top + r * sz * 0.86;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const an = (i * TAU) / 6;
        const px = cx + Math.cos(an) * sz * 0.5, py = cy + Math.sin(an) * sz * 0.5;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  const sy = top + (((t * 0.6 + m.x * 0.01) % 1.3) - 0.15) * (bot - top);
  const lg = ctx.createLinearGradient(0, sy - 3, 0, sy + 3);
  lg.addColorStop(0, 'rgba(255,255,255,0)');
  lg.addColorStop(0.5, 'rgba(255,255,255,0.5)');
  lg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = lg;
  ctx.fillRect(x - bow, sy - 3, bow * 3, 6);
  ctx.restore();
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.quadraticCurveTo(x + bow * 2, mid, x, bot);
  ctx.strokeStyle = T('#dff9ff');
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.25 + 0.5 * k;
  ctx.strokeStyle = T('#6fd8ff');
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  if (k > 0) flash(ctx, x + bow, mid + Math.sin(m.x) * 4, 7 * k + 2, T('#9ff0ff'), k * 0.8);
  flash(ctx, x + bow * 0.4, bot, 4, T('#6fd8ff'), 0.2 + 0.2 * k);
  ctx.restore();
}

/**
 * Barriere (Eigenschaft Schildgenerator) ohne Schildwall: dieselbe große Kuppel, aber nur als dünner Film.
 * fill = Vorrat 0..1 (Rand und Gitter werden blasser), hit = Treffer-Aufleuchten 0..1. Mit Schildwall zeichnet die Kuppel selbst.
 */
export function cfxBarrier(ctx, c, team, t, fill, hit = 0) {
  if (!team.length || c.domeGeom) return;
  const d = domeOf(team, c);
  const k = 0.35 + 0.65 * fill;
  ctx.save();
  domePath(ctx, d, true);
  ctx.save();
  ctx.clip();
  hexLattice(ctx, d, t, 0.1 * k + 0.25 * hit);
  ctx.restore();
  ctx.globalAlpha = 0.45 * k + 0.4 * hit;
  ctx.strokeStyle = T('#bff6ff');
  ctx.lineWidth = 0.8;
  domePath(ctx, d, true);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.18 * k + 0.3 * hit;
  ctx.lineWidth = 3;
  ctx.strokeStyle = T('#6fd8ff');
  ctx.stroke();
  ctx.restore();
}

/** Einschlag auf der Kuppel (Gegner trifft den Schildwall): Welle am rechten Rand. */
export function cfxDomeHit(c, team) {
  c.blk = 0.4;
  if (team.filter((m) => m.cls === 'shieldbearer' || m.cls === 'colossus').length < 2) return;
  const d = domeOf(team, c);
  // Einschlag auf dem vorderen Rand der Kuppel (Punkt auf der Ellipse, rechte Seite)
  const h = 0.2 + Math.random() * 0.45;
  add(c, { k: 'ripple', x: d.mid + d.rx * Math.sqrt(1 - h * h) - 2, y: d.gy - d.H * h, dur: 0.5 });
}

/**
 * Dauerhafte Effekte, solange gekämpft wird: Schildwall (2 Bollwerke), Schilde, Düsen, Zielerfassung, Funken.
 * team: [{ x, y, cls, cx, cy, hx, hy, size }], target: { x, y } oder null, t = Zeit.
 */
export function cfxAmbient(ctx, c, team, target, t, groundY, opts = {}) {
  const walls = team.filter((m) => m.cls === 'shieldbearer' || m.cls === 'colossus');
  ctx.save();
  if (walls.length >= 2) {
    const d = domeOf(team, c);
    const b = c.bd ?? { age: 9, build: 1 };
    // Aufbau: Bodenring, von jedem Schild steigt ein Strahl zur Kuppelspitze, danach hält ein dünner Faden die Verbindung
    if (b.build < 1) {
      ctx.globalAlpha = 0.8 * (1 - b.build);
      ctx.strokeStyle = T('#dff9ff');
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(d.mid, d.gy + 0.5, d.rx * clamp(b.age / 0.5), 2 + d.rx * 0.05, 0, 0, TAU);
      ctx.stroke();
    }
    for (const m of walls) {
      // Strahl startet oben am getragenen Schild (Generator), nicht am Körper
      const ex = m.sh ? m.sh.x : m.x + m.size * (m.cls === 'colossus' ? 0.36 : 0.32), ey = m.sh ? m.sh.y0 : (m.ground ?? m.y) - m.size * (m.cls === 'colossus' ? 0.92 : 0.86);
      const tx = clamp(ex, d.mid - d.rx * 0.85, d.mid + d.rx * 0.85);
      const ty = d.gy - d.H * Math.sqrt(Math.max(0.04, 1 - ((tx - d.mid) / d.rx) ** 2));
      const pr = b.build >= 1 ? 1 : clamp(b.age / 0.5);
      const px = ex + (tx - ex) * pr, py = ey + (ty - ey) * pr;
      ctx.lineCap = 'round';
      ctx.globalAlpha = b.build >= 1 ? 0.3 : 0.85;
      ctx.strokeStyle = T('#7fe8ff');
      ctx.lineWidth = b.build >= 1 ? 0.5 : 1.3;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(px, py); ctx.stroke();
      if (b.build < 1) {
        const q = (t * 1.4 + ex * 0.07) % 1;
        flash(ctx, ex + (px - ex) * q, ey + (py - ey) * q, 3.2, T('#ffffff'), 0.9);
        flash(ctx, ex, ey, 6, T('#7fe8ff'), 0.7 + 0.2 * Math.sin(t * 6 + ex));
      }
    }
    ctx.globalAlpha = 1;
    ctx.save();
    buildClip(ctx, d, b);
    // Vorderseite: Rand vor den Figuren, Wabenmuster mit wanderndem Lichtstreifen, Spiegelung, Einschlagswellen
    domePath(ctx, d, true);
    ctx.save();
    ctx.clip();
    hexLattice(ctx, d, t, d.quarter ? 0.3 : 0.16);
    const sweep = ((t * 0.25) % 1.4) - 0.2;
    const g = ctx.createLinearGradient(d.x0 + (d.x1 - d.x0) * (sweep - 0.12), 0, d.x0 + (d.x1 - d.x0) * (sweep + 0.12), 0);
    g.addColorStop(0, T('rgba(200,250,255,0)'));
    g.addColorStop(0.5, T('rgba(200,250,255,0.22)'));
    g.addColorStop(1, T('rgba(200,250,255,0)'));
    ctx.fillStyle = g;
    ctx.fillRect(d.x0, d.gy - d.H, d.x1 - d.x0, d.H);
    for (const r of c.items) {
      if (r.k !== 'ripple') continue;
      const k = clamp(r.t / r.dur);
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = T('#d8fbff');
      ctx.lineWidth = 1.2 * (1 - k) + 0.3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 3 + 16 * k, 0, TAU);
      ctx.stroke();
      flash(ctx, r.x, r.y, 6 * (1 - k) + 2, T('#9ff0ff'), (1 - k) * 0.8);
    }
    ctx.restore();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = T('#bff6ff');
    ctx.lineWidth = 1;
    domePath(ctx, d, true);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 3;
    ctx.strokeStyle = T('#6fd8ff');
    domePath(ctx, d, true);
    ctx.stroke();
    ctx.restore();
  }
  // Getragenes Energieschild: jeder Schildträger hält es dauerhaft vor sich, es leuchtet bei Treffern und beim Vorstoß
  // Nur der vorderste Träger projiziert seine Wand; hintere Träger würden sie durch den Vordermann ziehen (Regelwerk: keine
  // Überschneidungen). Ihr Generator leuchtet und speist die Kuppel.
  const lead = walls.reduce((b, m) => (!b || (m.sh?.x ?? m.x) > (b.sh?.x ?? b.x) ? m : b), null);
  for (const m of walls) {
    if (m === lead) heldShield(ctx, m, t, clamp((c.blk ?? 0) / 0.4));
    else if (m.sh) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45 + 0.3 * Math.sin(t * 5 + m.x); ctx.strokeStyle = T('#9ff0ff'); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(m.sh.x, m.sh.y0); ctx.lineTo(m.sh.x, m.sh.y1); ctx.stroke(); ctx.restore(); }
  }
  for (const m of team) {
    if (m.cls === 'scout' || m.cls === 'jetpack') {
      // Düsenflammen unter den Füßen und am Rücken
      const f = 1 + 0.35 * Math.sin(t * 40 + m.x);
      const fx = m.cls === 'jetpack' ? m.cx - m.size * 0.14 : m.x - 1;
      const fy = m.cls === 'jetpack' ? m.cy + m.size * 0.05 : m.y - 1;
      const len = (m.cls === 'jetpack' ? 8 : 5) * f;
      for (const [col, s] of [['rgba(255,110,30,0.65)', 1], ['rgba(255,220,120,0.9)', 0.5]]) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(fx - 1.6 * s, fy);
        ctx.lineTo(fx + 1.6 * s, fy);
        ctx.lineTo(fx - (m.cls === 'jetpack' ? 1.2 : 0), fy + len * s);
        ctx.fill();
      }
    }
    if (m.cls === 'scout' && target) {
      // Zielerfassung auf dem Gegner
      const R = 7 + Math.sin(t * 4) * 1;
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#9fe8ff';
      ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.arc(target.x, target.y, R, t, t + TAU * 0.75); ctx.stroke();
    }
    if (m.cls === 'turret' && Math.random() < 0.05) sparks(c, m.x + m.size * 0.62, groundY - 2, 2, ['#ffe0a0', '#ffb43d'], 22, 140, 0.3);
    if (m.cls === 'saboteur' && Math.random() < 0.04) {
      add(c, { k: 'static', x: m.hx ?? m.cx, y: m.hy ?? m.cy, dur: 0.25, r: 5 });
    }
  }
  ctx.restore();
}

