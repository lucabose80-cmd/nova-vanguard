import { glow, glowArc, rgba } from './softFx.js';
// Sichtbare Boni in der Kampfszene. Jede Bonusquelle (Eigenschaften, Synergien,
// Fraktionen, Fahrzeug, später Herrschaft/Kommando) liefert Werte mit denselben
// Schlüsseln wie teamStats (atk, armor, regen, heal, credits, boss, drone, weaken, hpPct).
// Daraus entstehen Team-Effekte. Eigenschaften, die nur eine Figur betreffen,
// bekommen zusätzlich einen Effekt direkt an dieser Figur.
import { TRAITS, VEHICLES, SYNERGIES, CLASSES } from '../game/data.js';
import { synergyStatus, vehicleBonus, activeVehicle, armyBonus, armyList } from '../game/engine.js';
import { prestigeBonus } from '../game/war.js';

// Weitere Quellen (z. B. Galaxiekrieg): registerBonusSource('Herrschaft', '👑', (g) => ({ atk: 0.1 }))
const EXTRA = [{ name: 'Herrschaft & Kommando', icon: '👑', fn: (g) => prestigeBonus(g) }];
export function registerBonusSource(name, icon, fn) {
  EXTRA.push({ name, icon, fn });
}

// Wie ein Wert in der Szene aussieht
export const STAT_FX = {
  armor: { name: 'Schildkuppel', color: '#6ec8ff' },
  atk: { name: 'Kampfrausch', color: '#ff8a3d' },
  regen: { name: 'Regeneration', color: '#5dff8f' },
  heal: { name: 'Heilimpuls', color: '#9dffb8' },
  credits: { name: 'Beute', color: '#ffd24d' },
  bossCredits: { name: 'Kopfgeld', color: '#ffd24d' },
  boss: { name: 'Zielerfassung', color: '#ff3d3d' },
  drone: { name: 'Werkstatt', color: '#3ee0ff' },
  weaken: { name: 'Sabotage', color: '#c46bff' },
  hpPct: { name: 'Vitalität', color: '#ff6b8a' },
};

const add = (tot, bag, f = 1) => {
  for (const [k, v] of Object.entries(bag ?? {})) if (typeof v === 'number') tot[k] = (tot[k] ?? 0) + v * f;
};

/**
 * Alle aktiven Boni des Teams.
 * totals: summierte Werte, list: Einträge für die Bonus-Leiste,
 * member: { [charId]: [traitIds] } für Effekte an einzelnen Figuren, guardians: Anzahl Bollwerke.
 */
export function collectBonuses(g, members) {
  const totals = {};
  const list = [];
  const member = {};
  // Eigenschaften
  for (const c of members) {
    for (const t of c.traits ?? []) {
      const tr = TRAITS[t];
      if (!tr) continue;
      add(totals, tr.team);
      if (tr.self) {
        for (const k of ['boss', 'atk', 'hp']) if (tr.self[k]) (member[c.id] ??= []).push(t);
      }
      if (t === 'leader') (member[c.id] ??= []).push(t);
      if (!list.some((e) => e.id === `t:${t}`)) list.push({ id: `t:${t}`, icon: tr.icon, name: tr.name, text: tr.desc, kind: 'trait' });
    }
  }
  // Synergien (Fraktionen und Klassen)
  for (const s of synergyStatus(members)) {
    if (!s.active) continue;
    const tier = s.tiers[s.tier];
    add(totals, tier.bonus);
    list.push({ id: `s:${s.id}`, icon: synergyIcon(s), name: s.name, text: tier.text, kind: s.kind === 'origin' ? 'faction' : 'synergy' });
  }
  // Fahrzeug
  const v = activeVehicle(g);
  if (v) {
    add(totals, vehicleBonus(g, v));
    const def = VEHICLES[v.id];
    list.push({ id: `v:${v.id}`, icon: def.icon, name: `${def.name} St. ${v.level}`, text: def.desc, kind: 'vehicle' });
  }
  const army = armyList(g);
  if (army.length) {
    add(totals, armyBonus(g));
    list.push({ id: 'army', icon: '🚙', name: `Fahrzeug-Armee ×${army.length}`, text: `Begleiter geben je 50 % ihres Bonus: ${army.map((a) => VEHICLES[a].icon).join(' ')}`, kind: 'vehicle' });
  }
  // Weitere Quellen
  for (const src of EXTRA) {
    let bag = null;
    try { bag = src.fn(g); } catch { bag = null; }
    if (bag && Object.values(bag).some((x) => x > 0)) {
      add(totals, bag);
      list.push({ id: `x:${src.name}`, icon: src.icon, name: src.name, text: Object.keys(bag).filter((k) => bag[k] > 0).map((k) => STAT_FX[k]?.name ?? k).join(', '), kind: 'extra' });
    }
  }
  const guardians = members.filter((c) => c.classId === 'guardian').length;
  return { totals, list, member, guardians };
}

function synergyIcon(s) {
  if (s.kind === 'class') return CLASSES[s.key]?.icon ?? '✦';
  if (s.kind === 'flying') return '🚀';
  if (s.kind === 'distinct') return '🎲';
  return { terran: '🎖️', android: '🤖', xeno: '👽', pirate: '\uE110' }[s.key] ?? '✦';
}

// ---------- Zeichnen ----------

// Schild als Viertelkreis: Mittelpunkt unten links am Boden, Bogen von oben links
// bis zum Boden vor dem vordersten Teammitglied. Weich und halbtransparent gezeichnet
// (volle Geräteauflösung), damit er sich nicht mit den Pixel-Figuren beißt.
/** Schild-Viertelkreis über dem Team. strength 0..1, flash 0..0.35 nach Treffern. */
export function drawShield(ctx, R, groundY, t, strength, flash, color = '#6ec8ff', hitY = null, dim = 1) {
  R = Math.max(30, R);
  const ry = Math.max(40, groundY - 6);
  const k = (0.55 + strength * 0.45) * dim;
  ctx.save();
  // Energiefeld: innen fast durchsichtig, zum Rand hin dichter
  ctx.save();
  ctx.translate(0, groundY);
  ctx.scale(R, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.62, rgba(color, 0.05 * k));
  g.addColorStop(0.9, rgba(color, 0.16 * k + flash * 0.3));
  g.addColorStop(1, rgba(color, 0.32 * k + flash * 0.5));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 1, -Math.PI / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Feine Innenringe statt Pixelwaben
  for (const f of [0.93, 0.84]) glowArc(ctx, 0, groundY, R * f, ry * f, -Math.PI / 2, 0, color, 0.12 * k, 0.4);
  // Heller Rand
  glowArc(ctx, 0, groundY, R, ry, -Math.PI / 2, 0, '#dff4ff', 0.75 * k + flash, 0.9);
  // Wandernde Lichtreflexe
  for (let i = 0; i < 2; i++) {
    const pos = (t * 0.18 + i * 0.5) % 1;
    const th = -Math.PI / 2 + pos * (Math.PI / 2);
    glowArc(ctx, 0, groundY, R, ry, Math.max(-Math.PI / 2, th - 0.08), Math.min(0, th + 0.08), '#ffffff', 0.8 * k, 1.3);
  }
  // Treffer: Ring breitet sich an der Einschlagstelle aus
  if (flash > 0 && hitY != null) {
    const sy = Math.max(0, Math.min(1, (groundY - hitY) / ry));
    const th = Math.asin(sy);
    const hx = Math.cos(th) * R;
    const hy = groundY - Math.sin(th) * ry;
    const p = 1 - flash / 0.35;
    glowArc(ctx, hx, hy, 2 + p * 9, 3 + p * 14, 0, Math.PI * 2, '#ffffff', Math.min(1, flash * 3), 0.7);
    glow(ctx, hx, hy, 6, color, flash * 2.4);
  }
  ctx.restore();
}

/** Warmes Glühen unter den Füßen bei Schadensboni, dazu aufsteigende Funken. */
export function drawWarGround(ctx, team, groundY, t, amount, color) {
  const k = Math.min(1, 0.4 + amount * 1.5);
  for (const m of team) {
    const p = 0.75 + Math.sin(t * 4 + m.x * 0.3) * 0.25;
    const x = Math.round(m.x);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.18 * k * p;
    ctx.fillRect(x - 9, groundY - 1, 19, 3);
    ctx.globalAlpha = 0.35 * k * p;
    ctx.fillRect(x - 6, groundY, 13, 2);
    ctx.globalAlpha = 0.6 * k * p;
    ctx.fillRect(x - 3, groundY, 7, 1);
    // aufsteigender Funke
    const ph = (t * 0.9 + m.x * 0.07) % 1;
    ctx.globalAlpha = (1 - ph) * 0.9 * k;
    ctx.fillStyle = ph < 0.4 ? '#fff1a8' : color;
    ctx.fillRect(x - 4 + Math.round(Math.sin(m.x + t) * 4), Math.round(groundY - 2 - ph * 22), 1, 1);
  }
  ctx.globalAlpha = 1;
}

/** Zielerfassung auf dem Boss (rotierende Ecken). */
export function drawReticle(ctx, x, y, r, t, color) {
  const s = Math.round(r + Math.sin(t * 4) * 2);
  ctx.fillStyle = color;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = Math.round(x + sx * s);
    const cy = Math.round(y + sy * s);
    ctx.fillRect(cx - (sx > 0 ? 3 : 0), cy, 4, 1);
    ctx.fillRect(cx, cy - (sy > 0 ? 3 : 0), 1, 4);
  }
}

/** Stern über dem Anführer (weich gezeichnet). */
export function drawStar(ctx, x, y, t, a = 1) {
  const r = 2.8 + Math.sin(t * 3) * 0.25;
  glow(ctx, x, y, 6, '#ffd24d', 0.35 * a);
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = '#ffd24d';
  ctx.strokeStyle = '#7a5a10';
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
