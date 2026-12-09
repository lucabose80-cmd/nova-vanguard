// Jeder Bonus hat einen eigenen, gut sichtbaren Effekt in der Kampfszene.
// Die Effekte hängen an den IDs (Synergie, Eigenschaft, Fahrzeug, Herrschaft) und
// nicht an Werten, damit zwei Boni nie gleich aussehen.
//
// Ebenen: back (hinter dem Team), front (über dem Team), enemy (am Gegner), sky (ganz oben).
import { drawShield, drawStar } from './bonusFx.js';

const CLASS_COLOR = { soldier: '#ff9e3d', guardian: '#6ec8ff', medic: '#5dff8f', sniper: '#ff3d3d', hunter: '#c9a24a', engineer: '#ffd24d' };

/** Aktive Bonus-IDs als Set (s:… Synergie, t:… Eigenschaft, v:… Fahrzeug, x:… weitere). */
export function bonusFlags(bonus) {
  const f = new Set(bonus.list.map((e) => e.id));
  // Bollwerk: ein Bollwerk im Team reicht für einen schwächeren Schild
  if (bonus.guardians > 0) f.add('guardian-any');
  return f;
}

const has = (S, id) => S.flags.has(id);
const holders = (S, trait) => S.team.filter((m) => (m.c.traits ?? []).includes(trait));

function line(ctx, x0, y0, x1, y1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0;
    ctx.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 1, 1);
  }
}

function ellipse(ctx, cx, cy, rx, ry, step = 0.08, from = 0, to = Math.PI * 2) {
  for (let a = from; a < to; a += step) ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 1, 1);
}

function bolt(ctx, x0, y0, x1, y1, color) {
  const n = 5;
  let px = x0, py = y0;
  ctx.fillStyle = color;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const nx = x0 + (x1 - x0) * t + (i < n ? (Math.random() - 0.5) * 6 : 0);
    const ny = y0 + (y1 - y0) * t + (i < n ? (Math.random() - 0.5) * 6 : 0);
    line(ctx, px, py, nx, ny);
    px = nx; py = ny;
  }
}

// ---------- Hinter dem Team ----------
export function fxBack(ctx, S) {
  const { team, t, groundY } = S;
  if (!team.length || S.recovering) return;

  // Legionsdoktrin (terran): Kriegsbanner hinter dem Team und rotes Glühen am Boden
  if (has(S, 's:terran')) {
    // Banner zwischen den hinteren Figuren, deutlich über ihren Köpfen
    const back = team[Math.min(1, team.length - 1)];
    const px = Math.round(team.length > 1 ? (team[0].x + back.x) / 2 : team[0].x - 8);
    const top = groundY - 60;
    ctx.fillStyle = '#4a3a2a';
    ctx.fillRect(px, top, 1, 60);
    ctx.fillStyle = '#ffd24d';
    ctx.fillRect(px - 1, top - 2, 3, 2);
    for (let x = 0; x < 16; x++) {
      const wave = Math.round(Math.sin(t * 5 - x * 0.6) * (x / 16) * 2);
      for (let y = 0; y < 11; y++) {
        const edge = y === 0 || y === 10;
        const emblem = x >= 5 && x <= 10 && y >= 2 && y <= 8 && (x === 7 || x === 8 || y === 5 || (x + y) % 5 === 0);
        ctx.fillStyle = emblem ? '#ffd24d' : edge ? '#7a1418' : x % 4 === 0 ? '#a82028' : '#c8282e';
        ctx.fillRect(px + 1 + x, top + 1 + y + wave, 1, 1);
      }
    }
    for (const m of team) {
      const p = 0.7 + Math.sin(t * 4 + m.x * 0.3) * 0.3;
      ctx.fillStyle = '#ff5a2a';
      ctx.globalAlpha = 0.22 * p; ctx.fillRect(Math.round(m.x) - 10, groundY - 1, 21, 3);
      ctx.globalAlpha = 0.45 * p; ctx.fillRect(Math.round(m.x) - 6, groundY, 13, 2);
      ctx.globalAlpha = 1;
    }
  }

  // Stahlverbund (android): Stahlnetz zwischen den Figuren, Pulse laufen hindurch
  if (has(S, 's:android') && team.length > 1) {
    for (let i = 0; i < team.length - 1; i++) {
      const a = team[i], b = team[i + 1];
      const ya = a.y - 17, yb = b.y - 17;
      ctx.fillStyle = '#7a8aa8';
      ctx.globalAlpha = 0.85;
      line(ctx, a.x, ya, b.x, yb);
      line(ctx, a.x, ya + 8, b.x, yb - 6);
      ctx.globalAlpha = 1;
      const k = (t * 1.2 + i * 0.3) % 1;
      ctx.fillStyle = '#e6f0ff';
      ctx.fillRect(Math.round(a.x + (b.x - a.x) * k) - 1, Math.round(ya + (yb - ya) * k), 3, 1);
      // Knotenplatte
      ctx.fillStyle = '#b0bcd4';
      ctx.fillRect(Math.round(b.x) - 1, Math.round(yb) - 1, 3, 3);
    }
  }

  // Anführer: Wimpel am Rücken
  for (const m of holders(S, 'leader')) {
    const x = Math.round(m.x - 5), y = Math.round(m.y - 22);
    ctx.fillStyle = '#3a3020';
    ctx.fillRect(x, y - 14, 1, 16);
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k < 3 ? '#ffd24d' : '#e0a82a';
      const w = Math.round(Math.sin(t * 6 - k) * 1);
      ctx.fillRect(x - 1 - k, y - 14 + w, 1, Math.max(1, 4 - Math.floor(k / 2)));
    }
  }
}

// ---------- Über dem Team ----------
export function fxFront(ctx, S) {
  const { team, front, t, dt, groundY, vs } = S;
  if (!team.length || S.recovering) return;

  // Schildwall / Bollwerk: großer Viertelkreis-Schild
  if (has(S, 's:guardian') || has(S, 'guardian-any')) {
    vs.domeFlash = Math.max(0, (vs.domeFlash ?? 0) - dt);
    const strength = has(S, 's:guardian') ? 1 : 0.45;
    drawShield(ctx, front.x + 22, groundY, t, strength, vs.domeFlash, '#6ec8ff', front.y - 18);
  }

  // Schildgenerator: Barriere-Blasen um jede Figur. Helligkeit zeigt den Barriere-Vorrat,
  // bei 0 zerspringt sie und baut sich danach wieder auf.
  if (has(S, 't:shield')) {
    const bar = S.battle?.barrier;
    const fill = bar && bar.max > 0 ? Math.max(0, Math.min(1, bar.hp / bar.max)) : 1;
    if (vs.barrierFill != null && vs.barrierFill > 0.02 && fill <= 0.02) {
      for (const m of team) for (let i = 0; i < 10; i++) vs.particles.push({ x: m.x + (Math.random() - 0.5) * 16, y: m.y - 15 + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0.4, color: '#9fe0ff', g: 80 });
    }
    vs.barrierFill = fill;
    if (fill > 0.02) {
      for (const m of team) {
        const cy = m.y - 15;
        ctx.fillStyle = '#9fe0ff';
        ctx.globalAlpha = (0.06 + fill * 0.12);
        for (let y = -16; y <= 16; y++) {
          const half = Math.round(9 * Math.sqrt(1 - (y / 17) ** 2));
          ctx.fillRect(Math.round(m.x + 1 - half), Math.round(cy + y), half * 2, 1);
        }
        ctx.globalAlpha = 0.3 + fill * 0.4;
        ellipse(ctx, m.x + 1, cy, 9, 17, 0.09);
        ctx.fillStyle = '#ffffff';
        const a = t * 2.4 + m.x;
        for (let k = 0; k < 4; k++) ctx.fillRect(Math.round(m.x + 1 + Math.cos(a + k * 0.07) * 9), Math.round(cy + Math.sin(a + k * 0.07) * 17), 1, 1);
        ctx.globalAlpha = 1;
      }
    }
    for (const m of holders(S, 'shield')) {
      ctx.fillStyle = Math.sin(t * 8) > 0 ? '#9fe0ff' : '#3ea8ff';
      ctx.fillRect(Math.round(m.x - 6), Math.round(m.y - 22), 2, 4);
    }
  }

  // Sturmangriff (leader): solange er läuft, Tempo-Streifen hinter dem Team
  if ((S.battle?.rush ?? 0) > 0 && holders(S, 'leader').length) {
    for (const m of team) {
      for (let k = 0; k < 3; k++) {
        const y = Math.round(m.y - 8 - k * 9);
        const len = 6 + ((t * 40 + k * 7 + m.x) % 8);
        ctx.fillStyle = k % 2 ? '#ffd24d' : '#ff7a3d';
        ctx.globalAlpha = 0.7;
        ctx.fillRect(Math.round(m.x - 10 - len), y, Math.round(len), 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  // Schilddrohne: Drohne projiziert ein Schutzsegment vor die vorderste Figur
  if (has(S, 't:shieldDrone')) {
    const dx = Math.round(front.x + 10), dy = Math.round(front.y - 38 + Math.sin(t * 3) * 1.5);
    ctx.fillStyle = '#5a6a80'; ctx.fillRect(dx - 3, dy, 7, 3);
    ctx.fillStyle = '#3ee0ff'; ctx.fillRect(dx, dy + 1, 1, 1);
    const wx = Math.round(front.x + 15);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#3ee0ff';
    line(ctx, dx, dy + 3, wx, front.y - 32);
    line(ctx, dx, dy + 3, wx, groundY);
    ctx.globalAlpha = 0.75 + Math.sin(t * 20) * 0.15;
    ctx.fillRect(wx, Math.round(front.y - 32), 2, Math.round(groundY - front.y + 32));
    ctx.fillStyle = '#e0fbff';
    ctx.fillRect(wx, Math.round(front.y - 32 + ((t * 30) % 32)), 2, 2);
    ctx.globalAlpha = 1;
  }

  // Schwarmbewusstsein (xeno): grüne Sporen und Ranken am Boden, die heilen
  if (has(S, 's:xeno')) {
    for (const m of team) {
      for (let k = 0; k < 3; k++) {
        const bx = Math.round(m.x - 6 + k * 5);
        const h = 4 + Math.round((Math.sin(t * 2 + k + m.x) + 1) * 2);
        ctx.fillStyle = k % 2 ? '#3a8a2a' : '#5ac828';
        for (let y = 0; y < h; y++) ctx.fillRect(bx + Math.round(Math.sin(t * 3 + y * 0.8 + k) * 1), groundY - y, 1, 1);
        ctx.fillStyle = '#b6ff3d';
        ctx.fillRect(bx, groundY - h, 1, 1);
      }
    }
    if (Math.random() < dt * 10) {
      const m = team[Math.floor(Math.random() * team.length)];
      vs.particles.push({ x: m.x - 8 + Math.random() * 16, y: groundY - 2, vx: (Math.random() - 0.5) * 6, vy: -10 - Math.random() * 8, life: 1.6, color: Math.random() < 0.5 ? '#b6ff3d' : '#5ac828', g: 0, size: 2 });
    }
  }

  // Feldlazarett (medic): Lazarett-Kreuz und Heilwellen über das Team
  if (has(S, 's:medic')) {
    const medics = team.filter((m) => m.c.classId === 'medic');
    for (const m of medics) {
      const x = Math.round(m.x), y = Math.round(m.y - 44 + Math.sin(t * 2) * 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 3, y - 1, 7, 3); ctx.fillRect(x - 1, y - 3, 3, 7);
      ctx.fillStyle = '#3ad06a'; ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5);
    }
    const k = (t / 2.2) % 1;
    const cx = (team[0].x + front.x) / 2;
    const rx = 6 + k * ((front.x - team[0].x) / 2 + 18);
    ctx.fillStyle = '#5dff8f';
    ctx.globalAlpha = (1 - k) * 0.9;
    ellipse(ctx, cx, groundY - 1, rx, 3 + k * 3, 0.04, Math.PI, Math.PI * 2);
    ellipse(ctx, cx, groundY - 1, rx, 2, 0.04, 0, Math.PI);
    ctx.globalAlpha = 1;
  }

  // Feldwerkstatt (engineer): Drohnen und Geschütze glühen und sprühen Funken
  if (has(S, 's:engineer')) {
    for (const m of team) {
      const spots = [];
      if (m.c.classId === 'engineer') spots.push([m.x + 11, groundY - 4]);
      if ((m.c.traits ?? []).some((x) => x.endsWith('Drone')) || m.c.subclassId === 'dronedoc') spots.push([m.x - 9, m.y - 28]);
      for (const [sx, sy] of spots) {
        ctx.fillStyle = '#3ee0ff';
        ctx.globalAlpha = 0.4 + Math.sin(t * 6 + sx) * 0.25;
        ellipse(ctx, sx, sy, 6, 5, 0.12);
        ctx.globalAlpha = 1;
        if (Math.random() < dt * 8) vs.particles.push({ x: sx, y: sy, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 20, life: 0.3, color: Math.random() < 0.5 ? '#ffd24d' : '#3ee0ff', g: 120 });
      }
    }
  }

  // Gemischter Trupp: Formationsabzeichen in Klassenfarbe über jeder Figur
  if (has(S, 's:allround')) {
    for (const m of team) {
      const x = Math.round(m.x), y = Math.round(m.y - 40);
      ctx.fillStyle = CLASS_COLOR[m.c.classId] ?? '#ffffff';
      ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x - 1, y + 1, 1, 1); ctx.fillRect(x, y + 2, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x + 2, y, 1, 1);
    }
  }

  // Luftunterstützung: Flieger bekommen Kondensstreifen
  if (has(S, 's:air')) {
    for (const m of team.filter((q) => q.fly)) {
      ctx.fillStyle = '#e6f0ff';
      for (let k = 1; k < 8; k++) { ctx.globalAlpha = 0.5 - k * 0.06; ctx.fillRect(Math.round(m.x - 6 - k * 2), Math.round(m.y - 12 + Math.sin(t * 4 + k) * 1), 2, 1); }
      ctx.globalAlpha = 1;
    }
  }

  // ---------- Eigenschaften an der Figur ----------
  for (const m of team) {
    const tr = m.c.traits ?? [];
    const headY = Math.round(m.y - 34);
    if (tr.includes('leader')) drawStar(ctx, Math.round(m.x), headY - 5, t);
    if (tr.includes('overcharge') && Math.random() < 0.5) {
      const a = Math.random() * Math.PI * 2;
      bolt(ctx, m.x + Math.cos(a) * 4, m.y - 15 + Math.sin(a) * 8, m.x + Math.cos(a) * 11, m.y - 15 + Math.sin(a) * 18, Math.random() < 0.5 ? '#fff36b' : '#ffffff');
    }
    if (tr.includes('tough')) {
      // Panzerplatten an Schulter, Brust und Bein
      const glint = Math.sin(t * 2 + m.x) > 0.6;
      ctx.fillStyle = glint ? '#e6e8f0' : '#9aa0b0';
      ctx.fillRect(Math.round(m.x) - 4, Math.round(m.y - 24), 4, 2);
      ctx.fillRect(Math.round(m.x) - 1, Math.round(m.y - 17), 4, 3);
      ctx.fillRect(Math.round(m.x) - 3, Math.round(m.y - 8), 3, 2);
      ctx.fillStyle = '#5a6070';
      ctx.fillRect(Math.round(m.x) - 1, Math.round(m.y - 14), 4, 1);
    }
    if (tr.includes('scavenger')) {
      // Magnet über der Figur
      const x = Math.round(m.x + 6), y = headY - 2;
      ctx.fillStyle = '#d63a3a'; ctx.fillRect(x - 2, y, 1, 3); ctx.fillRect(x + 2, y, 1, 3); ctx.fillRect(x - 2, y, 5, 1);
      ctx.fillStyle = '#e6e8f0'; ctx.fillRect(x - 2, y + 3, 1, 1); ctx.fillRect(x + 2, y + 3, 1, 1);
    }
  }

  // Heildrohne: grüne Heilstrahlen von der Drohne zu Teammitgliedern
  for (const m of holders(S, 'healDrone')) {
    const k = (t * 0.8 + m.x * 0.01) % 1;
    if (k < 0.35) {
      const tgt = team[Math.floor((t * 0.8 + m.x) % team.length)];
      ctx.fillStyle = '#5dff8f';
      ctx.globalAlpha = 0.8;
      line(ctx, m.x - 9, m.y - 28, tgt.x, tgt.y - 16);
      ctx.globalAlpha = 1;
      if (Math.random() < 0.3) vs.particles.push({ x: tgt.x, y: tgt.y - 16, vx: 0, vy: -14, life: 0.5, color: '#5dff8f', g: 0, plus: true });
    }
  }
}

// ---------- Am Gegner ----------
export function fxEnemy(ctx, S) {
  const { t, dt, ex, ey, eW, eH, boss, fighting, team, vs } = S;
  if (!fighting) return;
  const cx = ex, cy = ey - eH / 2;

  // Kreuzfeuer (sniper): Fadenkreuz auf dem Gegner
  if (has(S, 's:sniper')) {
    const r = Math.round(eW / 2 + 6 + Math.sin(t * 3) * 1.5);
    ctx.fillStyle = '#ff3d3d';
    ctx.globalAlpha = 0.9;
    ellipse(ctx, cx, cy, r, r, 0.05);
    ctx.fillRect(Math.round(cx) - r - 4, Math.round(cy), 6, 1); ctx.fillRect(Math.round(cx) + r - 1, Math.round(cy), 6, 1);
    ctx.fillRect(Math.round(cx), Math.round(cy) - r - 4, 1, 6); ctx.fillRect(Math.round(cx), Math.round(cy) + r - 1, 1, 6);
    ctx.globalAlpha = 1;
  }

  // Jagdrudel (hunter): Jagdmarken kreisen über dem Gegner
  if (has(S, 's:hunter')) {
    for (let k = 0; k < 3; k++) {
      const a = t * 2 + (k * Math.PI * 2) / 3;
      const x = Math.round(cx + Math.cos(a) * (eW / 2 + 4)), y = Math.round(ey - eH - 6 + Math.sin(a) * 3);
      ctx.fillStyle = '#ff7a3d';
      ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x - 1, y + 1, 1, 1); ctx.fillRect(x, y + 2, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x + 2, y, 1, 1);
    }
  }

  // Großwildjäger: Laservisier auf den Boss
  if (boss) {
    for (const m of holders(S, 'bossHunter')) {
      ctx.fillStyle = '#ff2a2a';
      ctx.globalAlpha = 0.55 + Math.sin(t * 12) * 0.2;
      const x0 = m.x + 8, y0 = m.y - 18;
      const n = Math.round(cx - x0);
      for (let i = 0; i < n; i += 2) ctx.fillRect(Math.round(x0 + i), Math.round(y0 + (cy - y0) * (i / n)), 1, 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 2, 2);
    }
  }

  // Kopfgeld: Steckbrief-Totenkopf über dem Boss
  if (boss && holders(S, 'bounty').length) {
    const x = Math.round(cx), y = Math.round(ey - eH - 16 + Math.sin(t * 2) * 2);
    ctx.fillStyle = '#e8d8b0'; ctx.fillRect(x - 6, y - 6, 13, 13);
    ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x - 6, y - 6, 13, 1); ctx.fillRect(x - 6, y + 6, 13, 1);
    ctx.fillStyle = '#2a1a12';
    ctx.fillRect(x - 3, y - 4, 7, 5); ctx.fillRect(x - 2, y + 1, 5, 2);
    ctx.fillStyle = '#e8d8b0'; ctx.fillRect(x - 2, y - 2, 2, 2); ctx.fillRect(x + 1, y - 2, 2, 2); ctx.fillRect(x - 1, y + 2, 1, 1); ctx.fillRect(x + 1, y + 2, 1, 1);
  }

  // Sabotage: EMP-Blitze und Risse am Gegner
  if (holders(S, 'sabotage').length) {
    if (Math.random() < 0.4) bolt(ctx, cx - eW / 2 + Math.random() * eW, ey - eH + Math.random() * 6, cx - eW / 2 + Math.random() * eW, ey - Math.random() * eH * 0.6, Math.random() < 0.5 ? '#c46bff' : '#ffffff');
    ctx.fillStyle = '#c46bff';
    const ax = Math.round(cx + eW / 2 + 4), ay = Math.round(ey - eH);
    ctx.fillRect(ax, ay, 1, 4); ctx.fillRect(ax - 1, ay + 3, 3, 1); ctx.fillRect(ax - 2, ay + 2, 1, 1); ctx.fillRect(ax + 2, ay + 2, 1, 1);
  }

  // Kampfdrohne: Drohne feuert eigene Schüsse
  for (const m of holders(S, 'combatDrone')) {
    const st = (vs.droneT ??= {});
    st[m.c.id] = (st[m.c.id] ?? Math.random()) + dt;
    if (st[m.c.id] > 0.45) {
      st[m.c.id] = 0;
      vs.projectiles.push({ x: m.x - 6, y: m.y - 28, delay: 0, color: '#3ee0ff', speed: 280, dmg: null, vy: (cy - (m.y - 28)) / Math.max(20, cx - m.x) * 280 });
    }
  }
  void team;
}

// ---------- Himmel ----------
export function fxSky(ctx, S) {
  const { t, dt, W, vs, ex, ey, eH, groundY, fighting } = S;
  // Luftunterstützung: Jäger überfliegen die Szene und werfen Bomben auf den Gegner
  if (has(S, 's:air')) {
    const jet = (vs.jet ??= { x: -40, next: 2 });
    if (jet.x < -30) {
      jet.next -= dt;
      if (jet.next <= 0 && fighting) { jet.x = -24; jet.dropped = false; jet.next = 7; }
    } else {
      jet.x += 170 * dt;
      const y = 16;
      for (const [ox, oy] of [[0, 0], [-10, 5]]) {
        const x = Math.round(jet.x + ox), yy = y + oy;
        ctx.fillStyle = '#3a4048'; ctx.fillRect(x - 6, yy, 12, 2); ctx.fillRect(x - 2, yy - 2, 4, 2); ctx.fillRect(x - 5, yy - 1, 2, 1);
        ctx.fillStyle = '#9aa4b4'; ctx.fillRect(x - 5, yy, 10, 1);
        ctx.fillStyle = '#ffb13d'; ctx.fillRect(x - 8, yy, 2, 1);
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.4; ctx.fillRect(x - 20, yy, 12, 1); ctx.globalAlpha = 1;
      }
      if (!jet.dropped && jet.x > ex - 70) {
        jet.dropped = true;
        for (let k = 0; k < 3; k++) vs.projectiles.push({ airBomb: true, x: jet.x - k * 6, y: y + 3, vx: 120, vy: 0, tx: ex - 6 + k * 6, color: '#3a4048', life: 2 });
      }
      if (jet.x > W + 30) jet.x = -40;
    }
  }
  void t; void ey; void eH; void groundY;
}

/** Projektil-Schritt für Bomben aus dem Luftschlag. Gibt false zurück, wenn es weg ist. */
export function stepAirBomb(p, dt, groundY, vs) {
  p.x += p.vx * dt;
  p.vy += 260 * dt;
  p.y += p.vy * dt;
  p.vx *= 0.98;
  if (p.y >= groundY - 2) {
    vs.flashes.push({ x: p.x, y: groundY - 4, life: 0.6, r: 7 });
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI;
      vs.particles.push({ x: p.x, y: groundY - 3, vx: Math.cos(a) * 50, vy: -Math.sin(a) * 60, life: 0.5, color: ['#ffffff', '#ffcf5c', '#ff7a2a', '#3a3030'][i % 4], g: 160 });
    }
    vs.shake = Math.max(vs.shake, 0.12);
    return false;
  }
  return true;
}

/** Zusatz zu Team-Schüssen: Feuerlinie doppelt, Überladung gelb und dicker. */
export function decorateShot(S, m, proj) {
  const out = [proj];
  const tr = m.c.traits ?? [];
  if (tr.includes('overcharge')) { proj.color = '#fff36b'; proj.big = true; }
  if (has(S, 's:soldier') && m.c.classId === 'soldier' && !S.boss) out.push({ ...proj, y: proj.y - 3, dmg: null, delay: (proj.delay ?? 0) + 0.06, color: '#ffcf5c' });
  return out;
}

/** Sieg über einen Gegner: Beute-Effekte. */
export function onKill(S, x, y, wasBoss) {
  const { team, vs } = S;
  if (!team.length) return;
  // Beuterecht (pirate): Münzfontäne vom Gegner ins Team
  if (has(S, 's:pirate')) {
    for (let i = 0; i < (wasBoss ? 24 : 10); i++) {
      const m = team[i % team.length];
      const fl = 0.6 + Math.random() * 0.3;
      vs.particles.push({ x, y: y - 10, vx: (m.x - x) / fl, vy: -90 - Math.random() * 30, life: fl, color: i % 3 ? '#ffd24d' : '#fff1a8', g: 180 / fl, size: 2 });
    }
  }
  // Plünderer: Münzen werden in gerader Linie zum Magneten gezogen
  for (const m of holders(S, 'scavenger')) {
    for (let i = 0; i < 6; i++) {
      const fl = 0.35 + i * 0.05;
      vs.particles.push({ x: x + (Math.random() - 0.5) * 8, y: y - 8 - Math.random() * 8, vx: (m.x + 6 - x) / fl, vy: ((m.y - 36) - (y - 12)) / fl, life: fl, color: '#ffd24d', g: 0, size: 2 });
    }
  }
}

/** Ereignisse aus der Spiellogik (battle.fx) einmalig abspielen. */
export function playEvents(S, list, say) {
  const { vs, team, front, ex, ey, eH, groundY } = S;
  if (!Array.isArray(list) || !team.length) return;
  const seen = (vs.fxSeen ??= new Set());
  for (const e of list) {
    const key = `${e.type}:${e.t}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (seen.size > 200) seen.clear();
    if (e.type === 'intercepted') {
      // Schilddrohne fängt Geschosse ab
      for (let i = 0; i < 8; i++) vs.particles.push({ x: front.x + 15, y: front.y - 30 + Math.random() * 28, vx: 20 + Math.random() * 30, vy: (Math.random() - 0.5) * 40, life: 0.3, color: i % 2 ? '#3ee0ff' : '#ffffff', g: 0 });
    } else if (e.type === 'burst') {
      for (const m of holders(S, 'overcharge')) {
        vs.projectiles.push({ x: m.x + 8, y: m.y - 17, delay: 0, color: '#fff36b', speed: 380, dmg: null, big: true });
        for (let i = 0; i < 10; i++) vs.particles.push({ x: m.x + 6, y: m.y - 17, vx: Math.random() * 60, vy: (Math.random() - 0.5) * 60, life: 0.25, color: '#fff36b', g: 0 });
      }
    } else if (e.type === 'reflect') {
      // Reaktivpanzer: Stahlsplitter fliegen zum Gegner zurück
      for (let i = 0; i < 5; i++) vs.projectiles.push({ x: front.x + 6, y: front.y - 10 - i * 4, delay: i * 0.03, color: '#b0bcd4', speed: 320, dmg: null });
      if (e.amount) vs.numbers.push({ x: ex, y: ey - eH - 8, text: String(Math.round(e.amount)), color: '#b0bcd4', life: 0.9 });
    } else if (e.type === 'stim') {
      say?.('Notfall-Stim!', 'good');
      for (const m of team) for (let i = 0; i < 6; i++) vs.particles.push({ x: m.x, y: m.y - 20, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 30, life: 0.9, color: '#5dff8f', g: 40, plus: true });
      vs.flashes.push({ x: front.x, y: groundY - 20, life: 0.6, r: 12 });
    } else if (e.type === 'execute') {
      say?.('Exekution!', 'danger');
      // Großes rotes X über dem Gegner
      for (let i = -8; i <= 8; i++) {
        vs.particles.push({ x: ex + i, y: ey - eH / 2 + i, vx: 0, vy: 0, life: 0.5, color: '#ff2a2a', g: 0, size: 2 });
        vs.particles.push({ x: ex + i, y: ey - eH / 2 - i, vx: 0, vy: 0, life: 0.5, color: '#ff2a2a', g: 0, size: 2 });
      }
      vs.shake = Math.max(vs.shake, 0.25);
    }
  }
}
