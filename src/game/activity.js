// Laufende Bewegungen für die Karte: Angriffe der Truppe, Kreuzer-Einsätze (Landung, Belagerung, Rückflug),
// Flaggschiff und feindliche Flotten im Anflug. Reine Lesefunktion über dem Spielstand, nichts wird gespeichert.
//   { id, kind, from (Systemname-Id), to (Systemname-Id), pid, left (s), total (s), progress 0..1, label, icon, hostile }
// kind: 'ground' (Truppe), 'cruiser' (Landung per Kreuzer), 'siege' (Station eines Rivalen), 'retreat' (Rückflug), 'jump' (Tor), 'incoming' (Feind im Anflug)
import * as W from './war.js';
import { stationSystem } from './fleet.js';
import { getCruisers, getFlagship, FLAG_ID } from './flotilla.js';
import { cruiserName } from './fleet.js';
import { HOME_SYSTEM, JUMPS } from './warData.js';

export const ACTIVITY_ICON = { ground: '⚔️', cruiser: '🚀', siege: '💥', retreat: '↩️', jump: '⛩️', incoming: '🚨' };

const prog = (left, total) => (total > 0 ? Math.max(0, Math.min(1, 1 - left / total)) : 0);

function planetName(pid) {
  return W.planetDef(pid)?.name ?? pid;
}

/** Ausgangssystem eigener Einsätze: Station, sonst Heimatsystem. */
export function originSystem(state) {
  return stationSystem(state) ?? HOME_SYSTEM;
}

export function mapActivity(state) {
  const war = state.war;
  if (!war?.joined) return [];
  const out = [];
  const home = originSystem(state);
  const op = war.op;
  if (op) {
    if (op.jump) {
      const j = JUMPS[op.jump];
      out.push({ id: 'op', kind: 'jump', from: W.systemOf(j.from), to: W.systemOf(j.to), pid: null, left: op.left, total: op.total, progress: prog(op.left, op.total), label: `${op.seize ? 'Tor besetzen' : 'Blockade'}: ${j.name}`, icon: ACTIVITY_ICON.jump });
    } else {
      out.push({ id: 'op', kind: 'ground', from: home, to: W.systemOf(op.planet), pid: op.planet, left: op.left, total: op.total, progress: prog(op.left, op.total), label: `Angriff auf ${planetName(op.planet)}`, icon: ACTIVITY_ICON.ground });
    }
  }
  const units = [...getCruisers(state).map((c, i) => ({ c, name: cruiserName(i) })), ...(getFlagship(state)?.op ? [{ c: getFlagship(state), name: getFlagship(state).name }] : [])];
  for (const { c, name } of units) {
    const o = c.op;
    if (!o?.planet) continue;
    const kind = o.kind === 'siege' ? 'siege' : o.kind === 'retreat' ? 'retreat' : 'cruiser';
    const sys = W.systemOf(o.planet);
    const label = kind === 'siege' ? `${name}: Angriff auf Rivalen-Station` : kind === 'retreat' ? `${name}: Rückflug` : `${name}: Landung bei ${planetName(o.planet)}`;
    out.push({ id: `c-${c.id ?? FLAG_ID}`, kind, from: kind === 'retreat' ? sys : home, to: kind === 'retreat' ? home : sys, pid: o.planet, left: o.left, total: o.total, progress: prog(o.left, o.total), label, icon: ACTIVITY_ICON[kind] });
  }
  for (const inc of war.incoming ?? []) {
    const to = inc.jump ? W.systemOf(JUMPS[inc.jump].to) : W.systemOf(inc.pid);
    const left = Math.max(0, inc.arrive - (war.time ?? 0));
    out.push({ id: `i-${inc.id}`, kind: 'incoming', from: null, to, pid: inc.pid ?? null, left, total: null, progress: null, hostile: true, label: `Feindflotte → ${W.incomingLabel(inc)}`, icon: ACTIVITY_ICON.incoming, intercepted: !!inc.intercepted });
  }
  return out;
}

/** Bewegungen nach Zielsystem gruppiert (Systemkarte: Linie zum Planeten; Galaxiekarte: Linie System → System). */
export function activityBySystem(list) {
  const by = {};
  for (const a of list) for (const s of new Set([a.from, a.to].filter(Boolean))) (by[s] ??= []).push(a);
  return by;
}
