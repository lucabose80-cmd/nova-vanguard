// Sichtbare Gegnerangriffe. Jeder Angriff hat eine Ausholphase (Vorwarnung),
// eine Aktion und einen Treffer. Schaden wird erst beim Treffer angezeigt.
//
// Arten:
//  melee  Sprung nach vorn und Hieb auf die vorderste Figur
//  shot   einzelner Schuss auf die vorderste Figur
//  burst  Salve aus drei Schüssen
//  area   Granate/Mörser im Bogen, trifft alle Figuren im Umkreis
//  beam   Boss: aufgeladener Strahl, der durch die ganze Reihe geht
//
// Die Spiellogik kann später pro Angriff { kind, windup, name, color } liefern
// (battle.enemy.attacks / battle.enemy.nextAttack). Bis dahin leitet die Grafik
// die Art aus der Figur ab.
import { CHARACTERS } from './rig/rig.js';

const RANGED_AREA = new Set(['launcher', 'cannon']);
const RANGED_BURST = new Set(['smg', 'rifle', 'rifleHD']);

/** Grund-Angriffsart einer Gegnerfigur. */
export function baseKind(rigId) {
  const def = CHARACTERS[rigId];
  if (!def) return 'shot';
  if (def.stance === 'melee') return 'melee';
  if (RANGED_AREA.has(def.weapon)) return 'area';
  if (RANGED_BURST.has(def.weapon)) return 'burst';
  return 'shot';
}

/** Reihenfolge der Angriffe. Bosse wechseln zwischen mehreren Angriffen. */
export function attackPattern(rigId, boss) {
  const k = baseKind(rigId);
  if (!boss) return [k];
  const extra = k === 'melee' ? ['melee', 'area', 'melee', 'beam'] : [k, 'burst', 'area', k, 'beam'];
  return extra;
}

/** Dauer der Vorwarnung in Sekunden. */
export function windupOf(kind, boss) {
  const base = { melee: 0.28, shot: 0.22, burst: 0.3, area: 0.45, beam: 0.9 }[kind] ?? 0.25;
  return boss ? base * 1.8 : base;
}

/** Anteil am Schaden einer Periode, den der Angriff verursacht. */
export function damageShare(kind) {
  return { melee: 1, shot: 1, burst: 1, area: 1.3, beam: 1.6 }[kind] ?? 1;
}

export const ATTACK_NAMES = { melee: 'Ansturm', shot: 'Schuss', burst: 'Salve', area: 'Granate', beam: 'Vernichtungsstrahl' };
