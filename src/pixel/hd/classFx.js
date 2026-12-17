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
      add(c, { k: 'pulse', x: e.cx, y: e.cy, dur: 0.55, r: e.size * 0.9, color: '#7fe8ff' });
      add(c, { k: 'ground', x: e.x + e.size * 0.2, y: groundY, dur: 0.4, r: 12, color: '#7fe8ff' });
      sparks(c, e.x + e.size * 0.25, groundY - 1, 8, ['#7fe8ff', '#ffffff'], 40, 140, 0.35);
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
      for (const o of e.team) add(c, { k: 'beam', x0: e.hx ?? e.cx, y0: (e.hy ?? e.cy) - e.size * 0.4, x1: o.cx, y1: o.cy, dur: 0.6, color: '#5dff8f', delay: Math.abs(o.x - e.x) / 220 });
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
      add(c, { k: 'flame', x: mx, y: my, x1: Math.min(tx, mx + e.size * 1.1), y1: ty, dur: 0.28 });
      sparks(c, mx + e.size * 0.5, my, 6, ['#ffb43d', '#ff6a1a', '#ffe9a0'], 38, -20, 0.5);
      break;
    case 'trapper':
      add(c, { k: 'wire', x0: e.hx ?? mx, y0: e.hy ?? my, x1: tx, y1: groundY - 2, dur: 0.38 });
      add(c, { k: 'snap', x: tx, y: groundY - 2, delay: 0.38, dur: 0.3 });
      break;
    case 'turret': {
      const gx = e.x + e.size * 0.62, gy = groundY - e.size * 0.16;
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

/** Zeit weiterschalten. api = { shake(v), stop(v), burst(x, y, colors, n, speed) }. */
export function cfxStep(c, dt, api) {
  c.cool = Math.max(0, c.cool - dt);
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
        sparks(c, it.x, it.y, it.sparks ?? 3, [it.color, '#ffffff'], 40, 140, 0.3);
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
export function cfxDraw(ctx, c, groundY) {
  ctx.save();
  for (const p of c.parts) {
    p.floor = groundY;
    const a = clamp(p.life / p.max * 1.6);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  for (const it of c.items) {
    const lt = it.t - (it.delay ?? 0);
    if (lt < 0) continue;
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
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#2b2b30';
        ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ff4a3a';
        ctx.fillRect(x - 0.4, y - 1.6, 0.8, 0.8);
        if (Math.random() < 0.5) c.parts.push({ x, y, vx: 0, vy: -4, life: 0.25, max: 0.25, color: '#c8c0b0', size: 1, g: 0, bounce: 0 });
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
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.strokeStyle = '#5dff8f';
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
          const yy = it.y - ((k * 1.3 + i * 0.33) % 1) * it.h;
          ctx.beginPath();
          ctx.ellipse(it.x, yy, 6 - i, 1.5, 0, 0, TAU);
          ctx.stroke();
        }
        ctx.fillStyle = '#c8ffd8';
        const px = it.x - 5 + (it.x * 7.3 % 10), py = it.y - k * it.h;
        ctx.fillRect(px - 1.5, py - 0.4, 3, 0.8);
        ctx.fillRect(px - 0.4, py - 1.5, 0.8, 3);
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
      default: break;
    }
  }
  ctx.restore();
}


/** Kuppel über dem Trupp: Mitte, Radien, Höhe (Flieger zählen mit). */
function domeOf(team) {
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
    for (let col = -1; col < (d.x1 - d.x0) / (sz * 1.5) + 2; col++) {
      const cx = d.x0 + col * sz * 1.5 + (row % 2 ? sz * 0.75 : 0);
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

/** Dauereffekte HINTER den Figuren: Innenwand der Schildwall-Kuppel und Lichtfleck am Boden (gibt Tiefe). */
export function cfxBack(ctx, c, team, t) {
  const walls = team.filter((m) => m.cls === 'shieldbearer' || m.cls === 'colossus');
  if (walls.length < 2) return;
  const d = domeOf(team);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.save();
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
  g.addColorStop(0.8, T(`rgba(110,220,255,${0.08 + 0.05 * pulse})`));
  g.addColorStop(1, T('rgba(160,240,255,0.3)'));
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

/** Einschlag auf der Kuppel (Gegner trifft den Schildwall): Welle am rechten Rand. */
export function cfxDomeHit(c, team) {
  if (team.filter((m) => m.cls === 'shieldbearer' || m.cls === 'colossus').length < 2) return;
  const d = domeOf(team);
  add(c, { k: 'ripple', x: d.x1 - 4 - Math.random() * 3, y: d.gy - d.H * (0.25 + Math.random() * 0.4), dur: 0.5 });
}

/**
 * Dauerhafte Effekte, solange gekämpft wird: Schildwall (2 Bollwerke), Schilde, Düsen, Zielerfassung, Funken.
 * team: [{ x, y, cls, cx, cy, hx, hy, size }], target: { x, y } oder null, t = Zeit.
 */
export function cfxAmbient(ctx, c, team, target, t, groundY) {
  const walls = team.filter((m) => m.cls === 'shieldbearer' || m.cls === 'colossus');
  ctx.save();
  if (walls.length >= 2) {
    const d = domeOf(team);
    // Vorderseite: Rand vor den Figuren, Wabenmuster mit wanderndem Lichtstreifen, Spiegelung, Einschlagswellen
    domePath(ctx, d, true);
    ctx.save();
    ctx.clip();
    hexLattice(ctx, d, t, 0.16);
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
    // Energiebögen zwischen den Schilden (dicker, mit Funkenschlag)
    const w = [...walls].sort((a, b) => a.x - b.x);
    for (let i = 0; i < w.length - 1; i++) {
      const a = w[i], b = w[i + 1];
      for (let j = 0; j < 3; j++) {
        bolt(ctx, a.hx ?? a.cx, (a.hy ?? a.cy) - 2, b.cx - b.size * 0.1, b.cy - 2, 8, 3.2, Math.floor(t * 14) + j * 5 + i * 11);
        glowLine(ctx, T('#7fe8ff'), j ? 0.6 : 1.1, 0.5 + 0.35 * Math.sin(t * 20 + j));
      }
      if (Math.random() < 0.08) sparks(c, (a.cx + b.cx) / 2, (a.cy + b.cy) / 2 - 2, 3, [T('#bff6ff'), T('#ffffff')], 24, 80, 0.3);
    }
  } else {
    for (const m of walls) {
      ctx.globalAlpha = 0.22 + 0.1 * Math.sin(t * 3 + m.x);
      ctx.strokeStyle = T('#7fe8ff');
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(m.x + m.size * 0.1, m.y, m.size * 0.55, m.size * 0.85, 0, Math.PI, TAU);
      ctx.stroke();
    }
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
