// Jeder Bonus hat einen eigenen, gut sichtbaren Effekt in der Kampfszene.
// Die Effekte hängen an den IDs (Synergie, Eigenschaft, Fahrzeug, Herrschaft) und
// nicht an Werten, damit zwei Boni nie gleich aussehen.
//
// Ebenen: back (hinter dem Team), front (über dem Team), enemy (am Gegner), sky (ganz oben).
// Gezeichnet wird weich in voller Auflösung (softFx.js), nicht in Spielpixeln.
// Gegen Überladung: feste Plätze (Abzeichen-Leiste über dem Kopf, ein Bodenband,
// Gegner-Markierungen an getrennten Stellen) und eine Dämpfung, je mehr gleichzeitig läuft.
import { T } from './hd/theme.js';
import { drawShield, drawStar } from './bonusFx.js';
import { drawShieldBubble, drawShieldPanel } from './hd/shieldFx.js';
import { glow, softEllipse, glowLine, strokePath, glowArc, roundRect, boltPts, rgba } from './softFx.js';

const CLASS_COLOR = { soldier: '#ff9e3d', guardian: T('#6ec8ff'), medic: '#5dff8f', sniper: '#ff3d3d', hunter: '#c9a24a', engineer: '#ffd24d' };

/** Aktive Bonus-IDs als Set (s:… Synergie, t:… Eigenschaft, v:… Fahrzeug, x:… weitere). */
export function bonusFlags(bonus) {
  const f = new Set(bonus.list.map((e) => e.id));
  // Bollwerk: ein Bollwerk im Team reicht für einen schwächeren Schild
  if (bonus.guardians > 0) f.add('guardian-any');
  return f;
}

const has = (S, id) => S.flags.has(id);
const holders = (S, trait) => S.team.filter((m) => (m.c.traits ?? []).includes(trait));

/**
 * Dämpfung für Dauer-Effekte: je mehr gleichzeitig sichtbar sind, desto zurückhaltender
 * wird jeder einzelne (1 bei wenigen, bis 0.6 bei sehr vielen). Ereignisse bleiben kräftig.
 */
function calm(S) {
  if (S._calm != null) return S._calm;
  let n = 0;
  for (const id of S.flags) if (id.startsWith('s:') || id.startsWith('t:')) n++;
  S._calm = Math.max(0.6, Math.min(1, 1.25 - n * 0.06));
  return S._calm;
}

// ---------- Abzeichen über dem Kopf ----------
// Alle Symbole über einer Figur teilen sich eine Leiste mit festen Abständen,
// höchstens drei, nach Wichtigkeit sortiert. So stapelt sich nichts übereinander.
const BADGES = [
  { id: 'leader', test: (S, m) => (m.c.traits ?? []).includes('leader'), draw: (ctx, x, y, t, a) => drawStar(ctx, x, y, t, a) },
  { id: 'medic', test: (S, m) => has(S, 's:medic') && m.c.classId === 'medic', draw: drawCross },
  { id: 'allround', test: (S) => has(S, 's:allround'), draw: drawChevron },
  { id: 'scavenger', test: (S, m) => (m.c.traits ?? []).includes('scavenger'), draw: drawMagnet },
];

function drawCross(ctx, x, y, t, a) {
  glow(ctx, x, y, 6, '#5dff8f', 0.3 * a);
  roundRect(ctx, x - 3, y - 1.1, 6, 2.2, 0.8, '#ffffff', a);
  roundRect(ctx, x - 1.1, y - 3, 2.2, 6, 0.8, '#ffffff', a);
  roundRect(ctx, x - 2.2, y - 0.5, 4.4, 1, 0.4, '#2fc25e', a);
  roundRect(ctx, x - 0.5, y - 2.2, 1, 4.4, 0.4, '#2fc25e', a);
}

function drawChevron(ctx, x, y, t, a, m) {
  const c = CLASS_COLOR[m.c.classId] ?? '#ffffff';
  glowLine(ctx, [[x - 2.6, y - 1.2], [x, y + 1.3], [x + 2.6, y - 1.2]], c, a, 0.9, null);
}

function drawMagnet(ctx, x, y, t, a) {
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#d63a3a';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(x, y - 0.5, 2, Math.PI, 0);
  ctx.lineTo(x + 2, y + 2);
  ctx.moveTo(x - 2, y - 0.5);
  ctx.lineTo(x - 2, y + 2);
  ctx.stroke();
  ctx.strokeStyle = '#e6e8f0';
  ctx.beginPath();
  ctx.moveTo(x - 2, y + 1.6); ctx.lineTo(x - 2, y + 2.8);
  ctx.moveTo(x + 2, y + 1.6); ctx.lineTo(x + 2, y + 2.8);
  ctx.stroke();
  ctx.restore();
}

function badgeRow(ctx, S) {
  const { team, t } = S;
  for (const m of team) {
    const list = BADGES.filter((b) => b.test(S, m)).slice(0, 3);
    if (!list.length) continue;
    const y = m.y - 41 + Math.sin(t * 2 + m.x) * 0.5;
    const gap = 7;
    const x0 = m.x + 1 - ((list.length - 1) * gap) / 2;
    list.forEach((b, i) => b.draw(ctx, x0 + i * gap, y, t, 0.95, m));
  }
}

// ---------- Hinter dem Team ----------
export function fxBack(ctx, S) {
  const { team, t, groundY } = S;
  if (!team.length || S.recovering) return;
  const c = calm(S);

  // Bodenband: Glühen unter den Füßen. Mehrere Boden-Boni teilen sich die Fläche,
  // statt übereinander zu liegen (Farben nebeneinander, gemeinsame Helligkeit).
  const ground = [];
  if (has(S, 's:terran')) ground.push('#ff5a2a');
  if (has(S, 's:xeno')) ground.push('#6ad83a');
  if (ground.length) {
    for (const m of team) {
      const p = 0.75 + Math.sin(t * 3 + m.x * 0.3) * 0.25;
      ground.forEach((col, i) => {
        const off = ground.length > 1 ? (i - 0.5) * 9 : 0;
        softEllipse(ctx, m.x + 1 + off, groundY + 1, ground.length > 1 ? 9 : 13, 3.2, col, (0.55 / ground.length + 0.15) * p * c);
      });
    }
  }

  // Legionsdoktrin (terran): wehendes Kriegsbanner hinter dem Team
  if (has(S, 's:terran')) {
    const back = team[Math.min(1, team.length - 1)];
    const x = team.length > 1 ? (team[0].x + back.x) / 2 : team[0].x - 8;
    const top = groundY - 60;
    strokePath(ctx, [[x, groundY - 2], [x, top - 1]], '#4a3a2a', 1, 1);
    glow(ctx, x, top - 1.5, 3, '#ffd24d', 0.6);
    ctx.save();
    const fw = 17, fh = 11, seg = 12;
    const wave = (u) => Math.sin(t * 4.5 - u * 3.2) * u * 2.2;
    ctx.beginPath();
    for (let i = 0; i <= seg; i++) { const u = i / seg; ctx.lineTo(x + u * fw, top + wave(u)); }
    for (let i = seg; i >= 0; i--) { const u = i / seg; ctx.lineTo(x + u * fw, top + fh + wave(u) * 0.8); }
    ctx.closePath();
    const g = ctx.createLinearGradient(x, top, x + fw, top + fh);
    g.addColorStop(0, '#9a161c'); g.addColorStop(0.5, '#d8343a'); g.addColorStop(1, '#a01c22');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.95;
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,8,10,0.7)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    // Wappen: goldener Winkel
    const ex = x + fw * 0.5, ey = top + fh / 2 + wave(0.5) * 0.9;
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffd24d';
    ctx.lineWidth = 1.1;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 3.5, ey - 2.5); ctx.lineTo(ex, ey + 1); ctx.lineTo(ex + 3.5, ey - 2.5);
    ctx.moveTo(ex - 3.5, ey + 0.5); ctx.lineTo(ex, ey + 4); ctx.lineTo(ex + 3.5, ey + 0.5);
    ctx.stroke();
    ctx.restore();
  }

  // Stahlverbund (android): feine Stahlseile zwischen den Figuren, Pulse laufen hindurch
  if (has(S, 's:android') && team.length > 1) {
    for (let i = 0; i < team.length - 1; i++) {
      const a = team[i], b = team[i + 1];
      const ya = a.y - 17, yb = b.y - 17;
      const sag = (x0, y0, x1, y1, d) => {
        const pts = [];
        for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * d]); }
        return pts;
      };
      strokePath(ctx, sag(a.x, ya, b.x, yb, 2), '#9aa8c4', 0.75 * c, 0.6);
      strokePath(ctx, sag(a.x, ya + 7, b.x, yb - 5, -1.5), '#9aa8c4', 0.5 * c, 0.5);
      const k = (t * 1.2 + i * 0.3) % 1;
      glow(ctx, a.x + (b.x - a.x) * k, ya + (yb - ya) * k + Math.sin(k * Math.PI) * 2, 4, '#cfe0ff', 0.9 * c);
      ctx.save();
      ctx.fillStyle = '#c8d2e6';
      ctx.globalAlpha = 0.9 * c;
      ctx.beginPath(); ctx.arc(b.x, yb, 1.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // Anführer: Wimpel am Rücken
  for (const m of holders(S, 'leader')) {
    const x = m.x - 5, y = m.y - 22;
    strokePath(ctx, [[x, y + 2], [x, y - 14]], '#3a3020', 1, 0.7);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    const w1 = Math.sin(t * 6) * 0.8, w2 = Math.sin(t * 6 - 1.5) * 1.2;
    ctx.quadraticCurveTo(x - 3.5, y - 13 + w1, x - 7, y - 12 + w2);
    ctx.quadraticCurveTo(x - 3.5, y - 10.5 + w1, x, y - 9.5);
    ctx.closePath();
    ctx.fillStyle = '#ffc93d';
    ctx.fill();
    ctx.restore();
  }
}

// ---------- Über dem Team ----------
export function fxFront(ctx, S) {
  const { team, front, t, dt, groundY, vs } = S;
  if (!team.length || S.recovering) return;
  const c = calm(S);
  const bigShield = has(S, 's:guardian') || has(S, 'guardian-any');

  // Schildwall / Bollwerk: großer Viertelkreis-Schild
  // (Neue Grafik: die Kuppel zeichnet hd/shieldFx.js aus den Schilden der Figuren)
  if (bigShield && !S.hd) {
    vs.domeFlash = Math.max(0, (vs.domeFlash ?? 0) - dt);
    const strength = has(S, 's:guardian') ? 1 : 0.45;
    if (!vs.hd) drawShield(ctx, front.x + 22, groundY, t, strength, vs.domeFlash, T('#6ec8ff'), front.y - 18, c);
  }

  // Schildgenerator: Barriere-Blasen um jede Figur. Füllung zeigt den Barriere-Vorrat,
  // bei 0 zerspringt sie und baut sich danach wieder auf. Unter dem großen Schild leiser.
  if (has(S, 't:shield')) {
    const bar = S.battle?.barrier;
    const fill = bar && bar.max > 0 ? Math.max(0, Math.min(1, bar.hp / bar.max)) : 1;
    if (vs.barrierFill != null && vs.barrierFill > 0.02 && fill <= 0.02) {
      for (const m of team) for (let i = 0; i < 10; i++) vs.particles.push({ x: m.x + (Math.random() - 0.5) * 16, y: m.y - 15 + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0.4, color: T('#9fe0ff'), g: 80, soft: true });
    }
    vs.barrierFill = fill;
    if (fill > 0.02) {
      vs.barrierHit = Math.max(0, (vs.barrierHit ?? 0) - dt);
      const k = Math.min(1.2, (bigShield ? 0.6 : 1) * c + vs.barrierHit * 1.5);
      for (const m of team) {
        if (S.hd && vs.cfx?.domeGeom) continue; // unter der Kuppel keine zweite Hülle
        if (S.hd) { drawShieldBubble(ctx, m.x + 1, m.y - 20, 12, 23, t + m.x * 0.1, fill, Math.min(1, vs.barrierHit * 2) * 0.6); continue; }
        const cx = m.x + 1, cy = m.y - 15;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(9, 17);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, rgba(T('#9fe0ff'), 0));
        g.addColorStop(0.7, rgba(T('#9fe0ff'), (0.03 + fill * 0.07) * k));
        g.addColorStop(1, rgba(T('#9fe0ff'), (0.12 + fill * 0.22) * k));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        glowArc(ctx, cx, cy, 9, 17, 0, Math.PI * 2, T('#bfeaff'), (0.25 + fill * 0.4) * k, 0.45);
        const a = t * 2.4 + m.x;
        glowArc(ctx, cx, cy, 9, 17, a, a + 0.5, '#ffffff', (0.5 + fill * 0.4) * k, 0.8);
      }
    }
  }

  // Sturmangriff (leader): solange er läuft, Tempo-Streifen hinter dem Team
  if ((S.battle?.rush ?? 0) > 0 && holders(S, 'leader').length) {
    for (const m of team) {
      for (let k = 0; k < 3; k++) {
        const y = m.y - 8 - k * 9;
        const len = 7 + ((t * 40 + k * 7 + m.x) % 8);
        const x1 = m.x - 9, x0 = x1 - len;
        const g = ctx.createLinearGradient(x0, y, x1, y);
        g.addColorStop(0, rgba(k % 2 ? '#ffd24d' : '#ff7a3d', 0));
        g.addColorStop(1, rgba(k % 2 ? '#ffd24d' : '#ff7a3d', 0.85));
        ctx.save();
        ctx.strokeStyle = g; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Schilddrohne: Drohne projiziert eine Energiewand vor die vorderste Figur
  if (has(S, 't:shieldDrone')) {
    const dx = front.x + 10, dy = front.y - 38 + Math.sin(t * 3) * 1.5;
    const wx = front.x + 15, wTop = front.y - 32;
    strokePath(ctx, [[dx, dy + 2], [wx, wTop]], T('#3ee0ff'), 0.3 * c, 0.4);
    strokePath(ctx, [[dx, dy + 2], [wx, groundY]], T('#3ee0ff'), 0.3 * c, 0.4);
    roundRect(ctx, dx - 3.5, dy - 0.5, 7, 3, 1.2, '#5a6a80');
    glow(ctx, dx, dy + 1, 3, T('#3ee0ff'), 0.9);
    const flick = 0.8 + Math.sin(t * 20) * 0.1;
    if (S.hd) drawShieldPanel(ctx, wx - 4, wTop, wx + 4, groundY, t, { k: c });
    else {
    const g = ctx.createLinearGradient(0, wTop, 0, groundY);
    g.addColorStop(0, rgba(T('#3ee0ff'), 0.15 * c));
    g.addColorStop(0.5, rgba(T('#3ee0ff'), 0.55 * c * flick));
    g.addColorStop(1, rgba(T('#3ee0ff'), 0.25 * c));
    ctx.save();
    ctx.fillStyle = g;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(wx - 1.2, wTop, 2.4, groundY - wTop, 1.2); else ctx.rect(wx - 1.2, wTop, 2.4, groundY - wTop);
    ctx.fill();
    ctx.restore();
    }
    glow(ctx, wx, wTop + ((t * 30) % (groundY - wTop)), 4, '#e0fbff', 0.8);
  }

  // Schwarmbewusstsein (xeno): geschwungene Ranken am Boden und aufsteigende Sporen
  if (has(S, 's:xeno')) {
    for (const m of team) {
      for (let k = 0; k < 3; k++) {
        const bx = m.x - 6 + k * 5.5;
        const h = 5 + (Math.sin(t * 2 + k + m.x) + 1) * 2;
        const sw = Math.sin(t * 2.5 + k + m.x) * 2;
        ctx.save();
        ctx.globalAlpha = 0.9 * c;
        ctx.strokeStyle = k % 2 ? '#3a9a2a' : '#5ac828';
        ctx.lineWidth = 0.9; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, groundY);
        ctx.quadraticCurveTo(bx - sw, groundY - h * 0.6, bx + sw * 0.6, groundY - h);
        ctx.stroke();
        ctx.restore();
        glow(ctx, bx + sw * 0.6, groundY - h, 2.5, '#b6ff3d', 0.7 * c);
      }
    }
    if (Math.random() < dt * 10 * c) {
      const m = team[Math.floor(Math.random() * team.length)];
      vs.particles.push({ x: m.x - 8 + Math.random() * 16, y: groundY - 2, vx: (Math.random() - 0.5) * 6, vy: -10 - Math.random() * 8, life: 1.6, color: Math.random() < 0.5 ? '#b6ff3d' : '#5ac828', g: 0, size: 1.6, soft: true });
    }
  }

  // Feldlazarett (medic): Heilwelle läuft über das Team (Kreuz sitzt in der Abzeichen-Leiste)
  if (has(S, 's:medic')) {
    const k = (t / 2.2) % 1;
    const cx = (team[0].x + front.x) / 2;
    const rx = 6 + k * ((front.x - team[0].x) / 2 + 18);
    glowArc(ctx, cx, groundY - 1, rx, 2.5 + k * 3, 0, Math.PI * 2, '#5dff8f', (1 - k) * 0.8 * c, 0.7);
  }

  // Feldwerkstatt (engineer): Drohnen und Geschütze glühen und sprühen Funken
  if (has(S, 's:engineer')) {
    for (const m of team) {
      const spots = [];
      if (m.c.classId === 'engineer') spots.push([m.x + 11, groundY - 4]);
      if ((m.c.traits ?? []).some((x) => x.endsWith('Drone')) || m.c.subclassId === 'dronedoc') spots.push([m.x - 9, m.y - 28]);
      for (const [sx, sy] of spots) {
        glow(ctx, sx, sy, 7, T('#3ee0ff'), (0.45 + Math.sin(t * 6 + sx) * 0.2) * c);
        if (Math.random() < dt * 8 * c) vs.particles.push({ x: sx, y: sy, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 20, life: 0.3, color: Math.random() < 0.5 ? '#ffd24d' : T('#3ee0ff'), g: 120, soft: true, size: 1 });
      }
    }
  }

  // Luftunterstützung: Flieger bekommen weiche Kondensstreifen
  if (has(S, 's:air')) {
    for (const m of team.filter((q) => q.fly)) {
      const y = m.y - 12;
      const pts = [];
      for (let k = 0; k <= 8; k++) pts.push([m.x - 6 - k * 2.2, y + Math.sin(t * 4 + k * 0.7) * 1]);
      ctx.save();
      const g = ctx.createLinearGradient(pts[0][0], y, pts[8][0], y);
      g.addColorStop(0, 'rgba(230,240,255,0.7)'); g.addColorStop(1, 'rgba(230,240,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach(([x, yy], i) => (i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy))); ctx.stroke();
      ctx.restore();
    }
  }

  // ---------- Eigenschaften an der Figur ----------
  for (const m of team) {
    const tr = m.c.traits ?? [];
    if (tr.includes('overcharge') && Math.random() < 0.35) {
      const a = Math.random() * Math.PI * 2;
      glowLine(ctx, boltPts(m.x + Math.cos(a) * 4, m.y - 15 + Math.sin(a) * 8, m.x + Math.cos(a) * 11, m.y - 15 + Math.sin(a) * 17, 4, 4), '#fff36b', 0.9, 0.5);
    }
    if (tr.includes('tough')) {
      // Panzerplatten an Schulter, Brust und Bein, mit wanderndem Glanz
      const glint = 0.5 + Math.max(0, Math.sin(t * 2 + m.x)) * 0.5;
      const plate = (x, y, w, h) => {
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, '#d8dce6'); g.addColorStop(1, '#6a7080');
        roundRect(ctx, x, y, w, h, 0.8, g, 0.85);
        roundRect(ctx, x + 0.4, y + 0.3, w - 0.8, 0.5, 0.25, '#ffffff', 0.5 * glint);
      };
      plate(m.x - 4.5, m.y - 24.5, 4.5, 2.2);
      plate(m.x - 1.2, m.y - 17.5, 4.4, 3.2);
      plate(m.x - 3.3, m.y - 8.5, 3.4, 2.2);
    }
  }
  badgeRow(ctx, S);

  // Heildrohne: weicher grüner Heilstrahl von der Drohne zu einem Teammitglied
  for (const m of holders(S, 'healDrone')) {
    const k = (t * 0.8 + m.x * 0.01) % 1;
    if (k < 0.35) {
      const tgt = team[Math.floor((t * 0.8 + m.x) % team.length)];
      const fade = Math.sin((k / 0.35) * Math.PI);
      glowLine(ctx, [[m.x - 9, m.y - 28], [tgt.x, tgt.y - 16]], '#5dff8f', 0.85 * fade, 0.7);
      glow(ctx, tgt.x, tgt.y - 16, 5, '#5dff8f', 0.6 * fade);
      if (Math.random() < 0.3) vs.particles.push({ x: tgt.x, y: tgt.y - 16, vx: 0, vy: -14, life: 0.5, color: '#5dff8f', g: 0, plus: true, soft: true });
    }
  }
}

// ---------- Am Gegner ----------
// Feste Plätze: Fadenkreuz um die Körpermitte, Jagdmarken als Ring am Boden,
// Kopfgeld-Steckbrief rechts am Kopf, Sabotage-Symbol rechts auf Hüfthöhe.
export function fxEnemy(ctx, S) {
  const { t, dt, ex, ey, eW, eH, boss, fighting, vs } = S;
  if (!fighting) return;
  const c = calm(S);
  const cx = ex, cy = ey - eH / 2;

  // Kreuzfeuer (sniper): Fadenkreuz auf dem Gegner
  if (has(S, 's:sniper')) {
    const r = eW / 2 + 6 + Math.sin(t * 3) * 1.2;
    const a = 0.85 * c;
    glowArc(ctx, cx, cy, r, r, 0, Math.PI * 2, '#ff4040', a * 0.8, 0.5);
    const rot = t * 0.6;
    for (let i = 0; i < 4; i++) {
      const ang = rot + (i * Math.PI) / 2;
      const co = Math.cos(ang), si = Math.sin(ang);
      glowLine(ctx, [[cx + co * (r - 2.5), cy + si * (r - 2.5)], [cx + co * (r + 4), cy + si * (r + 4)]], '#ff4040', a, 0.7, null);
    }
    glow(ctx, cx, cy, 2.5, '#ff4040', 0.7 * c);
  }

  // Jagdrudel (hunter): Jagdmarken kreisen als Ring am Boden um den Gegner
  if (has(S, 's:hunter')) {
    const rx = eW / 2 + 7, ry = 3.2;
    glowArc(ctx, cx, ey, rx, ry, 0, Math.PI * 2, '#ff7a3d', 0.3 * c, 0.4);
    for (let k = 0; k < 3; k++) {
      const a = t * 1.6 + (k * Math.PI * 2) / 3;
      const x = cx + Math.cos(a) * rx, y = ey + Math.sin(a) * ry;
      const depth = 0.55 + Math.sin(a) * 0.45; // vorne heller
      glowLine(ctx, [[x - 2.2, y - 3.5], [x, y - 1.2], [x + 2.2, y - 3.5]], '#ff7a3d', depth * c, 0.8, null);
    }
  }

  // Großwildjäger: Laservisier auf den Boss
  if (boss) {
    for (const m of holders(S, 'bossHunter')) {
      const a = (0.5 + Math.sin(t * 12) * 0.15) * c;
      const x0 = m.x + 8, y0 = m.y - 18;
      const g = ctx.createLinearGradient(x0, y0, cx, cy);
      g.addColorStop(0, rgba('#ff2a2a', 0)); g.addColorStop(1, rgba('#ff2a2a', a));
      ctx.save();
      ctx.strokeStyle = g; ctx.lineWidth = 0.45;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(cx, cy); ctx.stroke();
      ctx.restore();
      glow(ctx, cx, cy, 3, '#ff6a6a', 0.9);
    }
  }

  // Kopfgeld: Steckbrief am Boss
  if (boss && holders(S, 'bounty').length) {
    // rechts neben dem Kopf, damit er weder Lebensbalken noch Schadenszahlen verdeckt
    const x = Math.min(S.W - 8, cx + eW / 2 + 3), y = Math.max(40, ey - eH + 6) + Math.sin(t * 2) * 1.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.3) * 0.06);
    roundRect(ctx, -6.5, -7, 13, 14, 1, '#e8d8b0', 0.95);
    roundRect(ctx, -6.5, -7, 13, 1.6, 0.6, '#8a6a3a', 0.9);
    ctx.fillStyle = '#2a1a12';
    ctx.beginPath(); ctx.ellipse(0, -1, 3.4, 3, 0, 0, Math.PI * 2); ctx.fill();
    roundRect(ctx, -2.2, 1, 4.4, 2.4, 0.6, '#2a1a12');
    ctx.fillStyle = '#e8d8b0';
    ctx.beginPath(); ctx.arc(-1.3, -1.2, 0.9, 0, Math.PI * 2); ctx.arc(1.3, -1.2, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Sabotage: EMP-Blitze am Gegner und Störsymbol an der Seite
  if (holders(S, 'sabotage').length) {
    if (Math.random() < 0.3) glowLine(ctx, boltPts(cx - eW / 2 + Math.random() * eW, ey - eH + Math.random() * 6, cx - eW / 2 + Math.random() * eW, ey - Math.random() * eH * 0.6), '#c46bff', 0.9, 0.5);
    const ax = cx + eW / 2 + 5, ay = ey - eH * 0.45;
    glow(ctx, ax, ay + 2, 5, '#c46bff', (0.35 + Math.sin(t * 8) * 0.15) * c);
    glowLine(ctx, [[ax + 1.5, ay - 1], [ax - 1, ay + 2.2], [ax + 1, ay + 2.2], [ax - 1.5, ay + 5.5]], '#d89bff', 0.95, 0.7, null);
  }

  // Kampfdrohne: Drohne feuert eigene Schüsse
  for (const m of holders(S, 'combatDrone')) {
    const st = (vs.droneT ??= {});
    st[m.c.id] = (st[m.c.id] ?? Math.random()) + dt;
    if (st[m.c.id] > 0.45) {
      st[m.c.id] = 0;
      vs.projectiles.push({ x: m.x - 6, y: m.y - 28, delay: 0, color: T('#3ee0ff'), speed: 280, dmg: null, vy: (cy - (m.y - 28)) / Math.max(20, cx - m.x) * 280 });
    }
  }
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
        const cg = ctx.createLinearGradient(x - 26, 0, x - 7, 0); cg.addColorStop(0, 'rgba(255,255,255,0)'); cg.addColorStop(1, 'rgba(255,255,255,0.55)');
        ctx.save(); ctx.strokeStyle = cg; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 26, yy + 0.5); ctx.lineTo(x - 7, yy + 0.5); ctx.stroke(); ctx.restore();
        glow(ctx, x - 7.5, yy + 0.5, 2.5, '#ffb13d', 0.8);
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
      vs.particles.push({ x, y: y - 10, vx: (m.x - x) / fl, vy: -90 - Math.random() * 30, life: fl, color: i % 3 ? '#ffd24d' : '#fff1a8', g: 180 / fl, size: 2, soft: true });
    }
  }
  // Plünderer: Münzen werden in gerader Linie zum Magneten gezogen
  for (const m of holders(S, 'scavenger')) {
    for (let i = 0; i < 6; i++) {
      const fl = 0.35 + i * 0.05;
      vs.particles.push({ x: x + (Math.random() - 0.5) * 8, y: y - 8 - Math.random() * 8, vx: (m.x + 6 - x) / fl, vy: ((m.y - 36) - (y - 12)) / fl, life: fl, color: '#ffd24d', g: 0, size: 2, soft: true });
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
    if (e.type === 'intercept' || e.type === 'intercepted') {
      // Schilddrohne fängt Geschosse ab
      for (let i = 0; i < 8; i++) vs.particles.push({ x: front.x + 15, y: front.y - 30 + Math.random() * 28, vx: 20 + Math.random() * 30, vy: (Math.random() - 0.5) * 40, life: 0.3, color: i % 2 ? T('#3ee0ff') : '#ffffff', g: 0, soft: true });
    } else if (e.type === 'barrier') {
      // Barriere schluckt einen Treffer: Blasen leuchten kurz auf
      vs.barrierHit = 0.3;
    } else if (e.type === 'barrierBreak') {
      vs.barrierHit = 0.3;
      say?.('Barriere gebrochen', 'danger');
    } else if (e.type === 'rush') {
      say?.('Sturmangriff!', 'good');
      for (const m of team) for (let i = 0; i < 4; i++) vs.particles.push({ x: m.x - 8, y: m.y - 6 - i * 6, vx: -50 - Math.random() * 30, vy: 0, life: 0.35, color: i % 2 ? '#ffd24d' : '#ff7a3d', g: 0, soft: true });
    } else if (e.type === 'burst') {
      for (const m of holders(S, 'overcharge')) {
        vs.projectiles.push({ x: m.x + 8, y: m.y - 17, delay: 0, color: '#fff36b', speed: 380, dmg: null, big: true });
        for (let i = 0; i < 10; i++) vs.particles.push({ x: m.x + 6, y: m.y - 17, vx: Math.random() * 60, vy: (Math.random() - 0.5) * 60, life: 0.25, color: '#fff36b', g: 0, soft: true });
      }
    } else if (e.type === 'reflect') {
      // Reaktivpanzer: Stahlsplitter fliegen zum Gegner zurück
      for (let i = 0; i < 5; i++) vs.projectiles.push({ x: front.x + 6, y: front.y - 10 - i * 4, delay: i * 0.03, color: '#b0bcd4', speed: 320, dmg: null });
      if (e.amount) vs.numbers.push({ x: ex, y: ey - eH - 8, text: String(Math.round(e.amount)), color: '#b0bcd4', life: 0.9 });
    } else if (e.type === 'dodge') {
      // Klingentanz: Glutspur beim Ausweichen und Gegenschlag zum Gegner
      vs.numbers.push({ x: front.x, y: front.y - 34, text: 'Ausgewichen', color: '#ffb35c', life: 0.8 });
      for (let i = 0; i < 8; i++) vs.particles.push({ x: front.x - 4 + i * 3, y: front.y - 14 - (i % 3) * 5, vx: 60 + i * 12, vy: (Math.random() - 0.5) * 20, life: 0.3, color: i % 2 ? '#ff7a2a' : '#ffd27a', g: 0, soft: true });
    } else if (e.type === 'dividend') {
      // Handelsbund: Goldmünze steigt auf, Stapelzähler
      for (let i = 0; i < 5; i++) vs.particles.push({ x: front.x - 6 + i * 3, y: front.y - 30, vx: (Math.random() - 0.5) * 20, vy: -40 - Math.random() * 20, life: 0.6, color: i % 2 ? '#e8b84a' : '#fff4d6', g: 40, size: 2, soft: true });
      if (e.amount) vs.numbers.push({ x: front.x, y: front.y - 40, text: `×${Math.round(e.amount)}`, color: '#e8b84a', life: 0.8 });
    } else if (e.type === 'entrench') {
      // Schanzwerk: Erdwall wächst vor dem Team
      say?.('Eingegraben!', 'good');
      for (let i = 0; i < 14; i++) vs.particles.push({ x: front.x + 10 + (i % 7) * 3, y: groundY - 2, vx: (Math.random() - 0.5) * 10, vy: -20 - Math.random() * 20, life: 0.6, color: i % 2 ? '#9a9660' : '#6b5a3a', g: 60, size: 2, soft: true });
    } else if (e.type === 'venom') {
      // Nervengift: magentafarbene Tropfen sickern am Gegner herab
      for (let i = 0; i < 6; i++) vs.particles.push({ x: ex - 8 + Math.random() * 16, y: ey - eH * (0.3 + Math.random() * 0.5), vx: 0, vy: 12 + Math.random() * 10, life: 0.7, color: i % 2 ? '#ff3d9a' : '#ffd0e8', g: 20, size: 1, soft: true });
      if (e.amount) vs.numbers.push({ x: ex + 8, y: ey - eH - 4, text: String(Math.round(e.amount)), color: '#ff7ac0', life: 0.8 });
    } else if (e.type === 'stim') {
      say?.('Notfall-Stim!', 'good');
      for (const m of team) for (let i = 0; i < 6; i++) vs.particles.push({ x: m.x, y: m.y - 20, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 30, life: 0.9, color: '#5dff8f', g: 40, plus: true, soft: true });
      vs.flashes.push({ x: front.x, y: groundY - 20, life: 0.6, r: 12 });
    } else if (e.type === 'stomp') {
      // Stampfer: Erschütterung, Staubring am Boden, Gegner taumelt
      say?.('Stampfschlag!', 'good');
      vs.shake = Math.max(vs.shake, 0.4);
      for (let i = 0; i < 16; i++) vs.particles.push({ x: ex + (i - 8) * 3, y: groundY - 2, vx: (i - 8) * 9, vy: -14 - Math.random() * 14, life: 0.6, color: i % 2 ? '#c9b48a' : '#8f7f62', g: 30, size: 2, soft: true });
      vs.numbers.push({ x: ex, y: ey - eH - 8, text: 'Taumelt', color: '#ffd24d', life: 0.9 });
    } else if (e.type === 'mine') {
      // Minenraupe: Minenfeld zündet unter dem frischen Gegner
      for (let k = 0; k < 4; k++) {
        const mx = ex - 12 + k * 8;
        vs.flashes.push({ x: mx, y: groundY - 4, life: 0.35 + k * 0.05, r: 6 });
        for (let i = 0; i < 6; i++) vs.particles.push({ x: mx, y: groundY - 4, vx: (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 40, life: 0.5, color: i % 2 ? '#ff7a1a' : '#ffd24d', g: 60, size: 2, soft: true });
      }
      if (e.amount) vs.numbers.push({ x: ex, y: ey - eH - 8, text: `💣 ${Math.round(e.amount)}`, color: '#ff9a3d', life: 0.9 });
    } else if (e.type === 'drop') {
      // Landungsschiff: Landungswelle seilt sich über dem Boss ab
      say?.('Landungswelle!', 'good');
      for (let i = 0; i < 6; i++) vs.particles.push({ x: ex - 14 + i * 6, y: 4 + i * 3, vx: 0, vy: 70 + Math.random() * 30, life: 0.7, color: i % 2 ? '#ff9a3d' : '#ffffff', g: 0, size: 2, soft: true });
      vs.flashes.push({ x: ex, y: ey - eH / 2, life: 0.5, r: 14 });
      vs.shake = Math.max(vs.shake, 0.3);
      if (e.amount) vs.numbers.push({ x: ex, y: ey - eH - 8, text: `🛩️ ${Math.round(e.amount)}`, color: '#ff9a3d', life: 1 });
    } else if (e.type === 'decoy') {
      // Drohnenträger: Köderdrohne fängt den Treffer und verglüht
      for (let i = 0; i < 8; i++) vs.particles.push({ x: front.x + 10, y: front.y - 36 + Math.random() * 10, vx: (Math.random() - 0.3) * 60, vy: (Math.random() - 0.5) * 40, life: 0.45, color: i % 2 ? '#3dd6e8' : '#ffffff', g: 0, size: 2, soft: true });
      vs.numbers.push({ x: front.x, y: front.y - 40, text: 'Köder', color: '#3dd6e8', life: 0.8 });
    } else if (e.type === 'cover') {
      // Artillerie: Deckungsfeuer schlägt vor dem Team ein
      for (let k = 0; k < 3; k++) { vs.flashes.push({ x: front.x + 20 + k * 10, y: groundY - 4, life: 0.4, r: 6 }); }
      vs.numbers.push({ x: front.x, y: front.y - 40, text: 'Deckung', color: '#ffcf3d', life: 0.8 });
    } else if (e.type === 'hunt') {
      // Jagdbike: Fangprämie
      say?.('Fangprämie!', 'good');
      for (let i = 0; i < 8; i++) vs.particles.push({ x: ex, y: ey - eH / 2, vx: (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 30, life: 0.8, color: '#ffd24d', g: 50, size: 2, soft: true });
    } else if (e.type === 'execute') {
      say?.('Exekution!', 'danger');
      // Großes rotes X über dem Gegner
      for (let i = -8; i <= 8; i++) {
        vs.particles.push({ x: ex + i, y: ey - eH / 2 + i, vx: 0, vy: 0, life: 0.5, color: '#ff2a2a', g: 0, size: 2, soft: true });
        vs.particles.push({ x: ex + i, y: ey - eH / 2 - i, vx: 0, vy: 0, life: 0.5, color: '#ff2a2a', g: 0, size: 2, soft: true });
      }
      vs.shake = Math.max(vs.shake, 0.25);
    }
  }
}
