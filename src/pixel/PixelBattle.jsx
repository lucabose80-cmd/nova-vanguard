import { useEffect, useRef } from 'react';
import { getSprites, drawSprite, drawText, shortNum } from './sprites.js';
import { charStats, teamMembers, SPAWN_DELAY } from '../game/engine.js';

// Logische Höhe der Szene in Pixelart-Pixeln. Die Breite ergibt sich aus dem Platz.
const LOGICAL_H = 84;

const ATTACK = {
  soldier: { period: 0.7, kind: 'shot', color: '#ffe066', speed: 220 },
  sniper: { period: 1.5, kind: 'beam', color: '#3ee0ff' },
  guardian: { period: 1.0, kind: 'melee' },
  medic: { period: 1.3, kind: 'heal' },
};
const FRONT_ORDER = { guardian: 0, soldier: 1, sniper: 2, medic: 3 };

// Deterministisches Rauschen für Hintergrund-Ebenen
function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}
function ridge(x, scale, amp, seed) {
  const i = Math.floor(x / scale);
  const f = x / scale - i;
  const a = hash(i + seed);
  const b = hash(i + 1 + seed);
  const t = f * f * (3 - 2 * f);
  return Math.round((a + (b - a) * t) * amp);
}

const SKY = ['#1b1035', '#2a1442', '#3d1a4a', '#5a2346', '#8a3a3f', '#c25a3a', '#e8843f'];

function drawBackground(ctx, W, H, groundY, scroll, t, sky) {
  // Himmel in Bändern (Pixelart-Stil)
  const bandH = Math.ceil(groundY / sky.length);
  sky.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, i * bandH, W, bandH + 1);
  });
  // Sterne
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(hash(i) * W);
    const y = Math.floor(hash(i + 99) * groundY * 0.5);
    const tw = Math.sin(t * 2 + i) > 0.6;
    ctx.fillStyle = tw ? '#ffffff' : '#ffffff88';
    ctx.fillRect(x, y, 1, 1);
  }
  // Großer Planet am Himmel
  const px = W * 0.4;
  const py = groundY * 0.3;
  const r = 13;
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    ctx.fillStyle = y < -4 ? '#f2b68a' : y < 4 ? '#d98a62' : '#a8604a';
    ctx.fillRect(Math.round(px - half), Math.round(py + y), half * 2, 1);
  }
  ctx.fillStyle = '#ffd9b855';
  ctx.fillRect(Math.round(px - r - 6), Math.round(py + 1), (r + 6) * 2, 1);
  // Ferne Tafelberge
  for (let x = 0; x < W; x++) {
    const h = 10 + ridge(x + scroll * 0.15, 22, 16, 3);
    ctx.fillStyle = '#4a2342';
    ctx.fillRect(x, groundY - h, 1, h);
  }
  // Nähere Felsen
  for (let x = 0; x < W; x++) {
    const v = ridge(x + scroll * 0.4, 14, 12, 41);
    const h = Math.max(0, v - 3);
    if (h > 0) {
      ctx.fillStyle = '#6e3335';
      ctx.fillRect(x, groundY - h, 1, h);
      ctx.fillStyle = '#8f4a3c';
      ctx.fillRect(x, groundY - h, 1, 1);
    }
  }
  // Boden
  ctx.fillStyle = '#b8653a';
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = '#d98450';
  ctx.fillRect(0, groundY, W, 1);
  for (let x = 0; x < W; x++) {
    const wx = Math.floor(x + scroll);
    for (let row = 0; row < 4; row++) {
      if (hash(wx * 7 + row * 131) > 0.86) {
        ctx.fillStyle = row % 2 ? '#8f4a2c' : '#e39a62';
        ctx.fillRect(x, groundY + 3 + row * 4 + (wx % 3), 1, 1);
      }
    }
  }
  // Steine am Boden
  for (let i = -1; i < W / 40 + 1; i++) {
    const seg = Math.floor(scroll / 40) + i;
    const sx = seg * 40 - scroll + Math.floor(hash(seg) * 30);
    const sy = groundY + 6 + Math.floor(hash(seg + 5) * (H - groundY - 10));
    ctx.fillStyle = '#7a3e28';
    ctx.fillRect(Math.round(sx), sy, 4, 2);
    ctx.fillStyle = '#9a5634';
    ctx.fillRect(Math.round(sx) + 1, sy - 1, 2, 1);
  }
}

function shadow(ctx, cx, y, w) {
  ctx.fillStyle = '#00000044';
  ctx.fillRect(Math.round(cx - w / 2), Math.round(y), Math.round(w), 2);
  ctx.fillRect(Math.round(cx - w / 2 + 1), Math.round(y - 1), Math.round(w - 2), 1);
}

export default function PixelBattle({ game }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const gameRef = useRef(game);
  gameRef.current = game;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas.getContext('2d');
    const sprites = getSprites();
    let W = 200;
    let H = LOGICAL_H;
    let px = 2;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = wrap.getBoundingClientRect();
      const dw = Math.max(1, Math.round(rect.width * dpr));
      const dh = Math.max(1, Math.round(rect.height * dpr));
      px = Math.max(1, Math.round(dh / LOGICAL_H));
      W = Math.ceil(dw / px);
      H = Math.ceil(dh / px);
      canvas.width = W * px;
      canvas.height = H * px;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const vs = {
      t: 0,
      scroll: 0,
      members: {},
      projectiles: [],
      particles: [],
      numbers: [],
      enemyFlash: 0,
      enemyLunge: 0,
      enemyAtkT: 0,
      shake: 0,
      lastKills: null,
      lastBossKills: null,
      lastBoss: false,
      enemyPos: { x: 0, y: 0, w: 12, h: 12 },
    };

    const addNumber = (x, y, text, color) => vs.numbers.push({ x, y, text, color, life: 0.9 });
    const burst = (x, y, colors, n, speed = 40) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random());
        vs.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: 0.4 + Math.random() * 0.4, color: colors[i % colors.length], g: 120 });
      }
    };

    let last = performance.now();
    let raf;

    const frame = (now) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      vs.t += dt;
      const g = gameRef.current;
      const b = g.battle;
      const groundY = H - 18;
      const recovering = b.recoverIn > 0;
      const traveling = !recovering && b.spawnIn > 0;
      const fighting = !recovering && !traveling && b.enemy.hp > 0;
      const boss = b.enemy.boss;

      // Kills erkennen -> Explosion und Münzen
      const kills = g.stats.kills;
      const bossKills = g.stats.bossKills;
      if (vs.lastKills !== null && (kills > vs.lastKills || bossKills > vs.lastBossKills)) {
        const e = vs.enemyPos;
        burst(e.x + e.w / 2, e.y + e.h / 2, ['#ffffff', '#ffd24d', '#ff8a3d', '#8d96b5'], bossKills > vs.lastBossKills ? 40 : 14, bossKills > vs.lastBossKills ? 70 : 45);
        if (bossKills > vs.lastBossKills) vs.shake = 0.5;
      }
      vs.lastKills = kills;
      vs.lastBossKills = bossKills;
      if (boss && !vs.lastBoss) vs.shake = 0.4;
      vs.lastBoss = boss;

      if (traveling) vs.scroll += 55 * dt;

      // Team-Positionen
      const members = [...teamMembers(g)].sort((a, c) => FRONT_ORDER[c.classId] - FRONT_ORDER[a.classId]);
      const spacing = 17;
      const startX = Math.max(4, Math.min(16, W * 0.08));
      const team = members.map((c, i) => {
        const x = startX + i * spacing;
        const y = groundY - 14 - (i % 2 ? 0 : 2);
        return { c, x, y, front: i === members.length - 1 };
      });
      const front = team[team.length - 1];

      // Gegner-Position
      const eSprite = boss ? sprites.boss.frames[0] : sprites.drone;
      const eScale = boss ? 2 : 1;
      const eW = eSprite.w * eScale;
      const eH = eSprite.h * eScale;
      const spot = Math.max((front ? front.x + 30 : 60), W - eW - 14);
      const enter = traveling ? b.spawnIn / SPAWN_DELAY : 0;
      const ex = spot + enter * (W + 10 - spot) - vs.enemyLunge * 6;
      const ey = boss ? groundY - eH + 1 : groundY - 22 + Math.sin(vs.t * 4) * 2;
      vs.enemyPos = { x: ex, y: ey, w: eW, h: eH };

      // Angriffe des Teams
      for (const m of team) {
        const ms = (vs.members[m.c.id] ??= { atkT: Math.random(), lunge: 0, flash: 0 });
        ms.lunge = Math.max(0, ms.lunge - dt * 5);
        ms.flash = Math.max(0, ms.flash - dt);
        if (!fighting) continue;
        const a = ATTACK[m.c.classId];
        ms.atkT += dt;
        if (ms.atkT < a.period) continue;
        ms.atkT = 0;
        const st = charStats(m.c);
        const dmg = st.atk * a.period;
        const hx = m.x + 14;
        const hy = m.y + 10;
        if (a.kind === 'shot') {
          vs.projectiles.push({ x: hx, y: hy, tx: ex + 2, color: a.color, speed: a.speed, dmg });
          vs.particles.push({ x: hx, y: hy - 1, vx: 0, vy: 0, life: 0.06, color: '#ffffff', g: 0, size: 2 });
        } else if (a.kind === 'beam') {
          vs.projectiles.push({ x: hx + 2, y: hy - 1, tx: ex + 2, color: a.color, beam: 0.15, dmg, hit: false });
        } else if (a.kind === 'melee') {
          ms.lunge = 1;
          vs.enemyFlash = 0.08;
          addNumber(ex + eW / 2, ey - 2, shortNum(dmg), '#ffffff');
          burst(ex + 2, ey + eH / 2, ['#bfe3ff', '#ffffff'], 5, 30);
        } else if (a.kind === 'heal') {
          const st2 = charStats(m.c);
          for (const o of team) {
            vs.particles.push({ x: o.x + 6, y: o.y, vx: (Math.random() - 0.5) * 8, vy: -18, life: 0.7, color: '#5dff8f', g: 0, plus: true });
          }
          if (st2.heal > 0) addNumber(m.x + 6, m.y - 4, `+${shortNum(st2.heal * a.period)}`, '#5dff8f');
        }
      }

      // Angriffe des Gegners
      vs.enemyLunge = Math.max(0, vs.enemyLunge - dt * 5);
      vs.enemyFlash = Math.max(0, vs.enemyFlash - dt);
      if (fighting && front) {
        const period = boss ? 1.6 : 1.2;
        vs.enemyAtkT += dt;
        if (vs.enemyAtkT >= period) {
          vs.enemyAtkT = 0;
          vs.enemyLunge = 1;
          const fm = vs.members[front.c.id];
          if (fm) fm.flash = 0.1;
          addNumber(front.x + 6, front.y - 4, `-${shortNum(b.enemy.atk * period)}`, '#ff5c7a');
          burst(front.x + 10, front.y + 7, ['#ff5c7a', '#ffffff'], 4, 25);
          if (boss) vs.shake = Math.max(vs.shake, 0.15);
        }
      } else {
        vs.enemyAtkT = 0;
      }

      // Projektile
      vs.projectiles = vs.projectiles.filter((p) => {
        if (p.beam !== undefined) {
          if (!p.hit) {
            p.hit = true;
            vs.enemyFlash = 0.08;
            addNumber(ex + eW / 2, ey - 2, shortNum(p.dmg), '#3ee0ff');
            burst(ex + 2, p.y, ['#3ee0ff', '#ffffff'], 6, 40);
          }
          p.beam -= dt;
          p.tx = ex + 2;
          return p.beam > 0;
        }
        p.x += p.speed * dt;
        if (p.x >= Math.min(p.tx, ex + 2)) {
          if (fighting) {
            vs.enemyFlash = 0.06;
            addNumber(ex + eW / 2 + (Math.random() * 6 - 3), ey - 2, shortNum(p.dmg), '#ffffff');
            burst(ex + 2, p.y, ['#ffe066', '#ffffff'], 3, 30);
          }
          return false;
        }
        return true;
      });

      // Partikel und Zahlen
      vs.particles = vs.particles.filter((p) => {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.g ?? 0) * dt;
        return p.life > 0;
      });
      vs.numbers = vs.numbers.filter((n) => {
        n.life -= dt;
        n.y -= 14 * dt;
        return n.life > 0;
      });
      if (vs.numbers.length > 14) vs.numbers.splice(0, vs.numbers.length - 14);
      vs.shake = Math.max(0, vs.shake - dt);

      // ---------- Zeichnen ----------
      ctx.setTransform(px, 0, 0, px, 0, 0);
      ctx.imageSmoothingEnabled = false;
      const sx = vs.shake > 0 ? Math.round((Math.random() - 0.5) * 3) : 0;
      const sy = vs.shake > 0 ? Math.round((Math.random() - 0.5) * 2) : 0;
      ctx.translate(sx, sy);
      drawBackground(ctx, W + 2, H + 2, groundY, vs.scroll, vs.t, SKY);
      if (boss) {
        ctx.fillStyle = `rgba(255,40,80,${0.08 + Math.sin(vs.t * 3) * 0.04})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Team
      for (const m of team) {
        const set = sprites.chars[m.c.classId];
        const ms = vs.members[m.c.id] ?? { lunge: 0, flash: 0 };
        const bob = traveling ? (Math.floor(vs.t * 10) % 2) : Math.floor(vs.t * 2 + m.x) % 2;
        const frameIdx = traveling ? Math.floor(vs.t * 10) % 2 : 0;
        const x = m.x + ms.lunge * 8;
        shadow(ctx, x + 6, m.y + 14, 10);
        if (recovering) {
          drawSprite(ctx, set.sit, x, m.y + 2, { alpha: 0.7 });
          continue;
        }
        const y = m.y - (traveling ? bob : 0) + (!traveling ? bob * 0 : 0);
        const idleY = !traveling && Math.sin(vs.t * 3 + m.x) > 0.7 ? 1 : 0;
        drawSprite(ctx, set.frames[frameIdx], x, y + idleY, { white: ms.flash > 0 });
        const w = set.weapon;
        const recoil = ms.atkT < 0.08 && fighting && w.rows !== undefined && m.c.classId !== 'guardian' ? -1 : 0;
        drawSprite(ctx, w.sprite, x + w.dx + recoil, y + idleY + w.dy);
      }

      // Gegner
      if (!(traveling && enter > 0.98)) {
        shadow(ctx, ex + eW / 2, groundY, boss ? 22 : 8);
        if (boss) {
          const fi = Math.floor(vs.t * 2) % 2;
          drawSprite(ctx, sprites.boss.frames[fi], ex, ey, { flip: true, scale: 2, white: vs.enemyFlash > 0 });
          const bw = sprites.boss.weapon;
          drawSprite(ctx, bw.sprite, ex - 4, ey + 18, { flip: true, scale: 2 });
        } else {
          drawSprite(ctx, sprites.drone, ex, ey, { flip: true, white: vs.enemyFlash > 0 });
          if (Math.floor(vs.t * 20) % 2) {
            ctx.fillStyle = '#ffd24d88';
            ctx.fillRect(Math.round(ex + 4), Math.round(ey + 11), 4, 1);
          }
        }
      }

      // Projektile
      for (const p of vs.projectiles) {
        ctx.fillStyle = p.color;
        if (p.beam !== undefined) {
          ctx.globalAlpha = Math.min(1, p.beam * 8);
          ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.tx - p.x), 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.tx - p.x), 1);
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, Math.round(p.tx - p.x), 1);
          ctx.fillRect(Math.round(p.x), Math.round(p.y) + 1, Math.round(p.tx - p.x), 1);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 3, 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(p.x) + 2, Math.round(p.y), 1, 1);
        }
      }

      for (const p of vs.particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.min(1, p.life * 3);
        if (p.plus) {
          ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 3);
          ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 1);
        } else {
          const s = p.size ?? 1;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
        }
      }
      ctx.globalAlpha = 1;

      for (const n of vs.numbers) {
        ctx.globalAlpha = Math.min(1, n.life * 3);
        drawText(ctx, n.text, n.x, n.y, n.color);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="pixel-scene" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  );
}
