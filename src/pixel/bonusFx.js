// Sichtbare Boni in der Kampfszene. Jede Bonusquelle (Eigenschaften, Synergien,
// Fraktionen, Fahrzeug, später Herrschaft/Kommando) liefert Werte mit denselben
// Schlüsseln wie teamStats (atk, armor, regen, heal, credits, boss, drone, weaken, hpPct).
// Daraus entstehen Team-Effekte. Eigenschaften, die nur eine Figur betreffen,
// bekommen zusätzlich einen Effekt direkt an dieser Figur.
import { TRAITS, VEHICLES, SYNERGIES, CLASSES } from '../game/data.js';
import { synergyStatus, vehicleBonus, activeVehicle } from '../game/engine.js';

// Weitere Quellen (z. B. Galaxiekrieg): registerBonusSource('Herrschaft', '👑', (g) => ({ atk: 0.1 }))
const EXTRA = [];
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

/** Schildkuppel über dem Team. Stärke 0..1 bestimmt Deckkraft und Muster. */
export function drawDome(ctx, x0, x1, groundY, t, strength, hitFlash, color = '#6ec8ff') {
  const cx = (x0 + x1) / 2;
  const rx = Math.max(14, (x1 - x0) / 2);
  const ry = Math.min(46, Math.max(30, rx * 0.75));
  const base = 0.1 + strength * 0.25;
  let prev = 0;
  for (let y = Math.round(groundY - ry); y <= groundY; y++) {
    const dy = (groundY - y) / ry;
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - dy * dy)));
    // Zarte Füllung
    ctx.globalAlpha = base * 0.35 + hitFlash * 0.4;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(cx - half), y, half * 2, 1);
    // Wabenmuster, wandert langsam nach oben
    ctx.globalAlpha = base * 0.9 + hitFlash * 0.5;
    for (let x = -half + 1; x < half; x++) {
      const hx = Math.round(cx + x);
      if ((hx + Math.floor((y + Math.floor(t * 4)) / 3) * 3) % 7 === 0 && (y + Math.floor(t * 4)) % 3 !== 1) ctx.fillRect(hx, y, 1, 1);
    }
    // Durchgehender Rand
    ctx.globalAlpha = Math.min(1, 0.45 + strength * 0.4 + hitFlash);
    const w = Math.max(1, half - prev);
    ctx.fillRect(Math.round(cx - half), y, w, 1);
    ctx.fillRect(Math.round(cx + half) - w + 1, y, w, 1);
    prev = half;
  }
  // Glanzlicht oben links
  ctx.globalAlpha = 0.35 + strength * 0.3;
  ctx.fillStyle = '#e6f8ff';
  for (let i = 0; i < 5; i++) ctx.fillRect(Math.round(cx - rx * 0.55 + i), Math.round(groundY - ry * 0.8 + i * 0.6 - 1), 1, 1);
  ctx.globalAlpha = 1;
}

/** Leuchtende Streifen unter dem Team bei Schadensbonus. */
export function drawWarGround(ctx, team, groundY, t, amount, color) {
  for (const m of team) {
    const p = (Math.sin(t * 5 + m.x * 0.3) + 1) / 2;
    ctx.globalAlpha = 0.25 + p * 0.35 * Math.min(1, amount * 2);
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(m.x) - 5, groundY + 1, 11, 1);
    ctx.fillRect(Math.round(m.x) - 2, groundY + 2, 5, 1);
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
