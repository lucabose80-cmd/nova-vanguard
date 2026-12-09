// Sichtbare Boni in der Kampfszene. Jede Bonusquelle (Eigenschaften, Synergien,
// Fraktionen, Fahrzeug, später Herrschaft/Kommando) liefert Werte mit denselben
// Schlüsseln wie teamStats (atk, armor, regen, heal, credits, boss, drone, weaken, hpPct).
// Daraus entstehen Team-Effekte. Eigenschaften, die nur eine Figur betreffen,
// bekommen zusätzlich einen Effekt direkt an dieser Figur.
import { TRAITS, VEHICLES, SYNERGIES, CLASSES } from '../game/data.js';
import { synergyStatus, vehicleBonus, activeVehicle } from '../game/engine.js';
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
  return { terran: '🎖️', android: '🤖', xeno: '👽', pirate: '🏴‍☠️' }[s.key] ?? '✦';
}

// ---------- Zeichnen ----------

// Schild als Viertelkreis: Mittelpunkt unten links am Boden, Bogen von oben links
// bis zum Boden vor dem vordersten Teammitglied. Das statische Bild wird einmal
// pro Größe vorberechnet, Lichtreflexe und Treffer kommen live dazu.
const shieldCache = { key: '', canvas: null };

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function buildShield(R, ry, color) {
  const c = document.createElement('canvas');
  c.width = R + 2;
  c.height = ry + 2;
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  const [r, gr, bl] = hexRgb(color);
  const put = (x, y, rr, gg, bb, a) => {
    const i = (y * c.width + x) * 4;
    img.data[i] = rr; img.data[i + 1] = gg; img.data[i + 2] = bb; img.data[i + 3] = a;
  };
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const dx = x / R;
      const dy = (c.height - 1 - y) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1.0) continue;
      // Abstand zum Rand in Pixeln (ungefähr)
      const edge = (1 - d) * Math.min(R, ry);
      if (edge < 1) put(x, y, 255, 255, 255, 235); // heller Innenrand
      else if (edge < 2) put(x, y, Math.min(255, r + 70), Math.min(255, gr + 70), Math.min(255, bl + 70), 220);
      else if (edge < 3.2) put(x, y, r, gr, bl, 170);
      else {
        // Energiefeld: nach innen auslaufend, mit Wabenmuster nahe am Rand
        const fade = Math.max(0, 1 - edge / 26);
        let a = 18 + fade * 55;
        const hx = x + (Math.floor(y / 4) % 2) * 3;
        if (edge < 22 && (hx % 6 === 0 || y % 4 === 0) && (hx % 6 === 0) !== (y % 4 === 0)) a += 22 * fade + 4;
        put(x, y, r, gr, bl, Math.round(a));
      }
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Schild-Viertelkreis über dem Team. strength 0..1, flash 0..0.35 nach Treffern. */
export function drawShield(ctx, R, groundY, t, strength, flash, color = '#6ec8ff', hitY = null) {
  R = Math.round(Math.max(30, R));
  const ry = Math.round(Math.max(40, groundY - 6));
  const key = `${R}|${ry}|${color}`;
  if (shieldCache.key !== key) {
    shieldCache.key = key;
    shieldCache.canvas = buildShield(R, ry, color);
  }
  const top = groundY - ry - 1;
  ctx.globalAlpha = Math.min(1, 0.55 + strength * 0.35 + flash);
  ctx.drawImage(shieldCache.canvas, 0, top);
  // Wandernder Lichtreflex entlang des Bogens
  const pts = Math.round((R + ry) * 1.6);
  for (let k = 0; k < 2; k++) {
    const pos = ((t * 0.18 + k * 0.5) % 1);
    for (let i = -6; i <= 6; i++) {
      const th = (pos + i / pts) * (Math.PI / 2);
      if (th < 0 || th > Math.PI / 2) continue;
      const x = Math.round(Math.cos(th) * (R - 1));
      const y = Math.round(groundY - Math.sin(th) * (ry - 1));
      ctx.globalAlpha = (1 - Math.abs(i) / 7) * 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y, 2, 1);
    }
  }
  // Treffer: Welle am Bogen auf Höhe des Treffers
  if (flash > 0 && hitY != null) {
    const sy = Math.max(0, Math.min(1, (groundY - hitY) / ry));
    const th = Math.asin(sy);
    const hx = Math.cos(th) * R;
    const rr = 3 + (0.35 - flash) * 30;
    ctx.globalAlpha = Math.min(1, flash * 3);
    ctx.fillStyle = '#ffffff';
    for (let a = -1.2; a <= 1.2; a += 0.12) {
      const tt = th + a * (rr / Math.max(R, ry));
      if (tt < 0 || tt > Math.PI / 2) continue;
      ctx.fillRect(Math.round(Math.cos(tt) * R), Math.round(groundY - Math.sin(tt) * ry), 1, 1);
    }
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(hx) - 2, Math.round(hitY) - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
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

/** Stern über dem Anführer. */
export function drawStar(ctx, x, y, t) {
  const c = Math.sin(t * 3) > 0 ? '#ffd24d' : '#fff1a8';
  ctx.fillStyle = c;
  ctx.fillRect(x, y - 2, 1, 5);
  ctx.fillRect(x - 2, y, 5, 1);
  ctx.fillRect(x - 1, y - 1, 3, 3);
}
