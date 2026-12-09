import { useEffect, useRef } from 'react';
import { drawText, shortNum } from './sprites.js';
import { getRig, rigFor, frameAt } from './rig/rig.js';
import { getVehicle } from './rig/vehicles.js';
import { charStats, teamMembers, SPAWN_DELAY } from '../game/engine.js';

// Logische Höhe der Szene in Pixelart-Pixeln. Die Breite ergibt sich aus dem Platz.
const LOGICAL_H = 112;

const ATTACK = {
  soldier: { period: 0.7, kind: 'shot', color: '#ff9e3d', speed: 240 },
  sniper: { period: 1.5, kind: 'beam', color: '#ff3d3d' },
  hunter: { period: 0.9, kind: 'shot', color: '#ff5c3d', speed: 260 },
  engineer: { period: 0.5, kind: 'shot', color: '#ffd24d', speed: 260 },
  guardian: { period: 1.0, kind: 'melee' },
  medic: { period: 1.3, kind: 'heal' },
};
const FRONT_ORDER = { guardian: 0, soldier: 1, hunter: 2, engineer: 3, sniper: 4, medic: 5 };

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

const SKY = ['#120c14', '#1c1117', '#2a1519', '#3d1c1b', '#5a261d', '#82341f', '#b04a22'];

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
  // Blasser Mond hinter Rauchschleiern
  const px = W * 0.4;
  const py = groundY * 0.28;
  const r = 9;
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    ctx.fillStyle = y < -3 ? '#c9b49a' : y < 3 ? '#a8907a' : '#7a6458';
    ctx.fillRect(Math.round(px - half), Math.round(py + y), half * 2, 1);
  }
  // Ferne Ruinen und Wracks
  for (let x = 0; x < W; x++) {
    const wx = x + scroll * 0.12;
    const seg = Math.floor(wx / 9);
    const hgt = hash(seg + 7) > 0.55 ? 6 + Math.floor(hash(seg) * 18) : 3 + Math.floor(hash(seg + 3) * 4);
    const broken = hash(seg * 3 + Math.floor(wx) % 3) > 0.8 ? 2 : 0;
    ctx.fillStyle = '#24131a';
    ctx.fillRect(x, groundY - hgt + broken, 1, hgt - broken);
    if (hgt > 12 && hash(seg + 11) > 0.6 && Math.floor(wx) % 9 === 4 && Math.sin(t * 3 + seg) > 0) {
      ctx.fillStyle = '#ff9e3d';
      ctx.fillRect(x, groundY - hgt + 4, 1, 1);
    }
  }
  // Rauchsäulen von Bränden
  for (let i = -1; i < W / 70 + 1; i++) {
    const seg = Math.floor(scroll * 0.4 / 70) + i;
    const bx = seg * 70 - scroll * 0.4 + hash(seg + 21) * 40;
    for (let k = 0; k < 9; k++) {
      const rise = (t * 6 + k * 5) % 45;
      const rr = 2 + rise / 9;
      const sx = bx + Math.sin(t * 0.7 + k + seg) * 2 + rise * 0.35;
      const sy = groundY - 6 - rise;
      ctx.fillStyle = `rgba(30,22,24,${0.55 - rise / 100})`;
      for (let dy = -rr; dy <= rr; dy++) {
        const half = Math.floor(Math.sqrt(rr * rr - dy * dy));
        ctx.fillRect(Math.round(sx - half), Math.round(sy + dy), half * 2, 1);
      }
    }
    // Glut am Fuß der Säule
    ctx.fillStyle = Math.sin(t * 9 + seg) > 0 ? '#ff7a2a' : '#d9441f';
    ctx.fillRect(Math.round(bx - 2), groundY - 3, 4, 2);
  }
  // Nähere Trümmerhügel
  for (let x = 0; x < W; x++) {
    const v = ridge(x + scroll * 0.4, 14, 10, 41);
    const h = Math.max(0, v - 4);
    if (h > 0) {
      ctx.fillStyle = '#3a221d';
      ctx.fillRect(x, groundY - h, 1, h);
      ctx.fillStyle = '#5a3326';
      ctx.fillRect(x, groundY - h, 1, 1);
    }
  }
  // Verbrannter Boden
  ctx.fillStyle = '#4a3328';
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = '#6b4a36';
  ctx.fillRect(0, groundY, W, 1);
  for (let x = 0; x < W; x++) {
    const wx = Math.floor(x + scroll);
    for (let row = 0; row < 4; row++) {
      if (hash(wx * 7 + row * 131) > 0.84) {
        ctx.fillStyle = row % 2 ? '#2e1f19' : '#6b4a36';
        ctx.fillRect(x, groundY + 3 + row * 4 + (wx % 3), 1, 1);
      }
    }
  }
  // Krater und Trümmer
  for (let i = -1; i < W / 46 + 1; i++) {
    const seg = Math.floor(scroll / 46) + i;
    const sx = Math.round(seg * 46 - scroll + Math.floor(hash(seg) * 26));
    const sy = groundY + 5 + Math.floor(hash(seg + 5) * Math.max(1, H - groundY - 10));
    if (hash(seg + 9) > 0.5) {
      ctx.fillStyle = '#2a1c17';
      ctx.fillRect(sx - 4, sy, 9, 2);
      ctx.fillRect(sx - 3, sy + 2, 7, 1);
      ctx.fillStyle = '#7a563f';
      ctx.fillRect(sx - 5, sy - 1, 2, 1);
      ctx.fillRect(sx + 4, sy - 1, 2, 1);
    } else {
      ctx.fillStyle = '#5a616d';
      ctx.fillRect(sx, sy, 3, 1);
      ctx.fillStyle = '#2d3038';
      ctx.fillRect(sx + 1, sy - 1, 1, 1);
      ctx.fillRect(sx + 3, sy, 2, 1);
    }
  }
}

function shadow(ctx, cx, y, w) {
  ctx.fillStyle = '#00000044';
  ctx.fillRect(Math.round(cx - w / 2), Math.round(y), Math.round(w), 2);
  ctx.fillRect(Math.round(cx - w / 2 + 1), Math.round(y - 1), Math.round(w - 2), 1);
}


function drawFrame(ctx, f, x, y, { flip = false, scale = 1, white = false, alpha = 1 } = {}) {
  const img = white ? f.white : f.img;
  const w = f.w * scale;
  const h = f.h * scale;
  const dy = Math.round(y - f.ay * scale);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (flip) {
    ctx.translate(Math.round(x + f.ax * scale), dy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, w, h);
  } else {
    ctx.drawImage(img, Math.round(x - f.ax * scale), dy, w, h);
  }
  ctx.restore();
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
    let W = 200;
    let H = LOGICAL_H;
    let px = 2;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = wrap.getBoundingClientRect();
      const dw = Math.max(1, Math.round(rect.width * dpr));
      const dh = Math.max(1, Math.round(rect.height * dpr));
      px = Math.max(1, Math.floor(dh / LOGICAL_H));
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
      corpses: [],
      flashes: [],
      tracers: [],
      embers: [],
      enemy: { flash: 0, atkT: 0, attackT: 9, hurtT: 0 },
      veh: { atkT: 0, attackT: 9 },
      shake: 0,
      lastKills: null,
      lastBossKills: null,
      lastBoss: false,
      enemyPos: { x: 0, y: 0, w: 12, h: 12, rig: null, boss: false },
    };

    const addNumber = (x, y, text, color) => vs.numbers.push({ x, y, text, color, life: 0.9 });
    const burst = (x, y, colors, n, speed = 40) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random());
        vs.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: 0.4 + Math.random() * 0.4, color: colors[i % colors.length], g: 120 });
      }
    };
    const hitEnemy = (x, y, dmg, color) => {
      if (vs.t - (vs.enemy.lastFlash ?? 0) > (vs.lastBoss ? 0.7 : 0.25)) {
        vs.enemy.flash = vs.lastBoss ? 0.03 : 0.05;
        vs.enemy.lastFlash = vs.t;
      }
      vs.enemy.hurtT = 0.18;
      if (dmg != null) addNumber(vs.enemyPos.x + (Math.random() * 6 - 3), vs.enemyPos.y - vs.enemyPos.h - 3, shortNum(dmg), color);
      burst(x, y, [color, '#ffffff'], 4, 35);
    };

    let last = performance.now();
    let raf;

    const frame = (now) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      vs.t += dt;
      const g = gameRef.current;
      const b = g.battle;
      const groundY = H - 16;
      const recovering = b.recoverIn > 0;
      const traveling = !recovering && b.spawnIn > 0;
      const fighting = !recovering && !traveling && b.enemy.hp > 0;
      const boss = b.enemy.boss;
      const enemyRigId = boss ? 'raider' : 'scrapbot';
      const enemyRig = getRig(enemyRigId);
      const eScale = boss ? 2 : 1;

      // Kills erkennen -> Gegner fällt um, Funken und Münzen
      const kills = g.stats.kills;
      const bossKills = g.stats.bossKills;
      if (vs.lastKills !== null && (kills > vs.lastKills || bossKills > vs.lastBossKills)) {
        const e = vs.enemyPos;
        const wasBoss = bossKills > vs.lastBossKills;
        vs.corpses.push({ rig: e.rig, x: e.x, y: e.y, scale: e.scale, t: 0 });
        burst(e.x, e.y - e.h / 2, ['#ffffff', '#ffd24d', '#ff8a3d', '#8d96b5'], wasBoss ? 40 : 12, wasBoss ? 70 : 40);
        for (let i = 0; i < (wasBoss ? 8 : 3); i++) vs.particles.push({ x: e.x, y: e.y - 6, vx: (Math.random() - 0.5) * 30, vy: -50 - Math.random() * 30, life: 0.8, color: '#ffcf5c', g: 160, size: 2 });
        if (wasBoss) vs.shake = 0.5;
      }
      vs.lastKills = kills;
      vs.lastBossKills = bossKills;
      if (boss && !vs.lastBoss) vs.shake = 0.4;
      vs.lastBoss = boss;

      if (traveling) vs.scroll += 40 * dt;

      // Team-Positionen (Wächter vorne)
      const members = [...teamMembers(g)].sort((a, c) => FRONT_ORDER[c.classId] - FRONT_ORDER[a.classId]);
      const activeVeh = g.vehicles?.active ?? null;
      const reserve = activeVeh === 'transport' ? 30 : activeVeh === 'walker' ? 26 : 0;
      const spacing = Math.min(28, Math.max(17, (W * 0.55 - reserve * 0.6) / Math.max(1, members.length)));
      const baseX = Math.max(9, W * 0.06);
      const startX = baseX + reserve;
      const team = members.map((c, i) => {
        const rig = rigFor(c);
        const fly = rig.flying && !recovering ? 14 + Math.round(Math.sin(vs.t * 2.5 + i) * 1.5) : 0;
        return { c, x: startX + i * spacing, y: groundY - (i % 2 ? 0 : 2) - fly, ground: groundY - (i % 2 ? 0 : 2), rig, fly };
      });
      const front = team[team.length - 1];

      // Gegner-Position
      const eW = 14 * eScale;
      const eH = 30 * eScale;
      const spot = Math.max(front ? front.x + 28 + eW / 2 : 60, W - eW - 8);
      const enter = traveling ? b.spawnIn / SPAWN_DELAY : 0;
      const ex = spot + enter * (W + 20 - spot);
      const ey = groundY;
      vs.enemyPos = { x: ex, y: ey, w: eW, h: eH, rig: enemyRig, scale: eScale };

      // Angriffe des Teams
      for (const m of team) {
        const ms = (vs.members[m.c.id] ??= { atkT: Math.random(), attackT: 9, hurtT: 0, flash: 0 });
        ms.attackT += dt;
        ms.hurtT = Math.max(0, ms.hurtT - dt);
        ms.flash = Math.max(0, ms.flash - dt);
        if (!fighting) continue;
        const a = ATTACK[m.c.classId] ?? ATTACK.soldier;
        ms.atkT += dt;
        if (ms.atkT < a.period) continue;
        ms.atkT = 0;
        ms.attackT = 0;
        const st = charStats(m.c);
        const dmg = st.atk * a.period;
        const mz = m.rig.attack[1].muzzle ?? [8, -16];
        const hx = m.x + mz[0];
        const hy = m.y + mz[1];
        if (a.kind === 'shot') {
          vs.projectiles.push({ x: hx, y: hy, delay: 0.1, color: a.color, speed: a.speed, dmg });
        } else if (a.kind === 'beam') {
          vs.projectiles.push({ x: hx, y: hy, delay: 0.1, color: a.color, beam: 0.18, dmg, hit: false });
        } else if (a.kind === 'melee') {
          vs.projectiles.push({ melee: true, delay: 0.12, dmg, x: ex - eW / 2, y: ey - eH / 2 });
        } else if (a.kind === 'heal') {
          vs.projectiles.push({ x: hx, y: hy, delay: 0.1, color: '#ffe066', speed: 180, dmg });
          for (const o of team) vs.particles.push({ x: o.x, y: o.y - 28, vx: (Math.random() - 0.5) * 8, vy: -16, life: 0.7, color: '#5dff8f', g: 0, plus: true });
          if (st.heal > 0) addNumber(m.x, m.y - 34, `+${shortNum(st.heal * a.period)}`, '#5dff8f');
        }
      }

      // Fahrzeug: Position und Aktionen (rein optisch, die Werte rechnet die Spiellogik)
      const vid = g.vehicles?.active ?? null;
      const veh = vid ? getVehicle(vid) : null;
      let vPos = null;
      if (veh) {
        const vv = vs.veh;
        vv.attackT += dt;
        if (veh.walker) vPos = { x: baseX + 8, y: groundY - 1 };
        else if (veh.hover) vPos = { x: Math.max(30, W * 0.24), y: groundY - (vid === 'gunship' ? 58 : 50) + Math.round(Math.sin(vs.t * 2) * 2) };
        else vPos = { x: baseX + 12, y: groundY + 1 - (traveling ? Math.floor(vs.t * 12) % 2 : 0) };
        if (fighting) {
          vv.atkT += dt;
          const period = vid === 'gunship' ? 0.35 : vid === 'walker' ? 1.6 : vid === 'medevac' ? 1.5 : 0;
          if (period && vv.atkT >= period) {
            vv.atkT = 0;
            vv.attackT = 0;
            if (vid === 'medevac') {
              for (const o of team) vs.particles.push({ x: o.x, y: o.y - 30, vx: 0, vy: -14, life: 0.8, color: '#5dff8f', g: 0, plus: true });
            } else {
              const mz = veh.walker ? veh.rig.attack[1].muzzle ?? [14, -30] : veh.muzzle;
              vs.projectiles.push({ x: vPos.x + mz[0], y: vPos.y + mz[1], delay: 0, color: vid === 'gunship' ? '#ff5c3d' : '#ffd24d', speed: 300, dmg: null, vy: vid === 'gunship' ? (ey - 14 - (vPos.y + mz[1])) / Math.max(20, ex - vPos.x) * 300 : 0 });
            }
          }
        }
      }

      // Angriffe des Gegners
      const en = vs.enemy;
      en.flash = Math.max(0, en.flash - dt);
      en.hurtT = Math.max(0, en.hurtT - dt);
      en.attackT += dt;
      if (fighting && front) {
        const period = boss ? 1.6 : 1.2;
        en.atkT += dt;
        if (en.atkT >= period) {
          en.atkT = 0;
          en.attackT = 0;
          const fm = vs.members[front.c.id];
          if (fm) { fm.flash = 0.08; fm.hurtT = 0.2; }
          addNumber(front.x, front.y - 36, `-${shortNum(b.enemy.atk * period)}`, '#ff5c7a');
          burst(front.x + 4, front.y - 14, ['#ff5c7a', '#ffffff'], 4, 25);
          if (boss) {
            vs.shake = Math.max(vs.shake, 0.15);
            vs.projectiles.push({ enemyShot: true, x: ex - 16, y: ey - 34, tx: front.x + 4, color: '#ff4d4d', speed: -260 });
          }
        }
      } else {
        en.atkT = 0;
      }

      // Projektile
      const hitX = ex - eW / 2;
      vs.projectiles = vs.projectiles.filter((p) => {
        if (p.delay > 0) { p.delay -= dt; return true; }
        if (p.enemyShot) { p.x += p.speed * dt; return p.x > p.tx; }
        if (p.melee) {
          if (fighting) hitEnemy(hitX, ey - eH / 2, p.dmg, '#bfe3ff');
          return false;
        }
        if (p.beam !== undefined) {
          if (!p.hit) { p.hit = true; if (fighting) hitEnemy(hitX, p.y, p.dmg, '#3ee0ff'); }
          p.beam -= dt;
          p.tx = hitX;
          return p.beam > 0;
        }
        p.x += p.speed * dt;
        if (p.vy) p.y += p.vy * dt;
        if (p.x >= hitX) {
          if (fighting) hitEnemy(hitX, p.y, p.dmg, '#ffe066');
          return false;
        }
        return true;
      });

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
      vs.corpses = vs.corpses.filter((c) => {
        if (traveling) c.x -= 40 * dt;
        return (c.t += dt) < 1.1;
      });
      vs.shake = Math.max(0, vs.shake - dt);

      // ---------- Zeichnen ----------
      ctx.setTransform(px, 0, 0, px, 0, 0);
      ctx.imageSmoothingEnabled = false;
      const sx = vs.shake > 0 ? Math.round((Math.random() - 0.5) * 3) : 0;
      const sy = vs.shake > 0 ? Math.round((Math.random() - 0.5) * 2) : 0;
      ctx.translate(sx, sy);
      drawBackground(ctx, W + 2, H + 2, groundY, vs.scroll, vs.t, SKY);

      // Ferne Gefechte: Explosionen, Leuchtspuren und Glut
      if (Math.random() < dt * 0.7) vs.flashes.push({ x: Math.random() * W, y: groundY - 6 - Math.random() * 16, life: 0.6, r: 3 + Math.random() * 4 });
      if (Math.random() < dt * 1.4) {
        const fromLeft = Math.random() < 0.5;
        vs.tracers.push({ x: fromLeft ? -6 : W + 6, y: 8 + Math.random() * (groundY - 34), vx: (fromLeft ? 1 : -1) * (150 + Math.random() * 90), vy: -8 + Math.random() * 16, color: fromLeft ? '#ff7a3d' : '#ff3d3d' });
      }
      if (Math.random() < dt * 6) vs.embers.push({ x: Math.random() * W, y: groundY - Math.random() * 4, vx: 3 + Math.random() * 6, vy: -8 - Math.random() * 10, life: 2 + Math.random() * 2 });
      vs.flashes = vs.flashes.filter((f) => (f.life -= dt) > 0);
      vs.tracers = vs.tracers.filter((tr) => {
        tr.x += tr.vx * dt;
        tr.y += tr.vy * dt;
        return tr.x > -10 && tr.x < W + 10;
      });
      vs.embers = vs.embers.filter((e) => {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        return (e.life -= dt) > 0;
      });
      for (const f of vs.flashes) {
        const a = f.life / 0.6;
        const rr = f.r * (1.4 - a * 0.4);
        ctx.fillStyle = `rgba(255,${Math.round(120 + a * 100)},60,${a * 0.85})`;
        for (let dy = -rr; dy <= rr; dy++) {
          const half = Math.floor(Math.sqrt(rr * rr - dy * dy));
          ctx.fillRect(Math.round(f.x - half), Math.round(f.y + dy), half * 2, 1);
        }
      }
      for (const tr of vs.tracers) {
        ctx.fillStyle = tr.color;
        ctx.fillRect(Math.round(tr.x) - (tr.vx > 0 ? 4 : 0), Math.round(tr.y), 5, 1);
      }
      for (const e of vs.embers) {
        ctx.fillStyle = Math.sin(vs.t * 12 + e.x) > 0 ? '#ffb13d' : '#e8452a';
        ctx.globalAlpha = Math.min(1, e.life);
        ctx.fillRect(Math.round(e.x), Math.round(e.y), 1, 1);
      }
      ctx.globalAlpha = 1;
      if (boss) {
        ctx.fillStyle = `rgba(255,40,80,${0.08 + Math.sin(vs.t * 3) * 0.04})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Gefallene Gegner (ziehen beim Weiterlaufen mit dem Boden mit)
      for (const c of vs.corpses) {
        const f = frameAt(c.rig, 'death', c.t, 8, false);
        shadow(ctx, c.x, c.y, 10 * c.scale);
        drawFrame(ctx, f, c.x, c.y, { flip: true, scale: c.scale, alpha: Math.min(1, (1.1 - c.t) * 3) });
      }

      // Fahrzeug (hinter dem Team)
      if (veh && vPos) {
        if (veh.walker) {
          const vv = vs.veh;
          const f = traveling ? frameAt(veh.rig, 'walk', vs.t, 8) : vv.attackT < 0.4 ? frameAt(veh.rig, 'attack', vv.attackT, 10, false) : frameAt(veh.rig, 'idle', vs.t, 3);
          shadow(ctx, vPos.x, groundY, 18);
          drawFrame(ctx, f, vPos.x, vPos.y);
        } else {
          const fi = veh.hover ? Math.floor(vs.t * 10) % 2 : traveling ? Math.floor(vs.t * 10) % 2 : 0;
          const f = veh.frames[fi];
          shadow(ctx, vPos.x, groundY, veh.hover ? 14 : f.w - 6);
          drawFrame(ctx, f, vPos.x, vPos.y);
        }
      }

      // Team
      for (const m of team) {
        const ms = vs.members[m.c.id] ?? { attackT: 9, hurtT: 0, flash: 0 };
        let f;
        if (recovering) f = frameAt(m.rig, 'death', 5 - b.recoverIn, 8, false);
        else if (traveling) f = frameAt(m.rig, 'walk', vs.t + m.x * 0.01, 12);
        else if (ms.hurtT > 0) f = frameAt(m.rig, 'hurt', 0.2 - ms.hurtT, 10, false);
        else if (ms.attackT < 0.4) f = frameAt(m.rig, 'attack', ms.attackT, 10, false);
        else f = frameAt(m.rig, 'idle', vs.t + m.x * 0.05, 4);
        shadow(ctx, m.x + 1, m.ground, m.fly ? 8 : 12);
        drawFrame(ctx, f, m.x, m.y, { white: ms.flash > 0 });
      }

      // Gegner
      if (!(traveling && enter > 0.97)) {
        let f;
        if (traveling) f = frameAt(enemyRig, 'walk', vs.t, 12);
        else if (en.hurtT > 0 && !boss) f = frameAt(enemyRig, 'hurt', 0.18 - en.hurtT, 10, false);
        else if (en.attackT < 0.4) f = frameAt(enemyRig, 'attack', en.attackT, 10, false);
        else f = frameAt(enemyRig, 'idle', vs.t, 4);
        shadow(ctx, ex, ey, (boss ? 14 : 10) * eScale);
        drawFrame(ctx, f, ex, ey, { flip: true, scale: eScale, white: en.flash > 0 });
      }

      // Projektile
      for (const p of vs.projectiles) {
        if (p.delay > 0 || p.melee) continue;
        if (p.beam !== undefined) {
          const len = Math.round(p.tx - p.x);
          ctx.globalAlpha = Math.min(1, p.beam * 8);
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, len, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), len, 1);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x) - 3, Math.round(p.y), 4, 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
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
