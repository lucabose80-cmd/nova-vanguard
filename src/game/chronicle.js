// Kriegschronik: strukturierte Ereignisse für den „Während du weg warst“-Bericht und die Schlacht-Replays.
// state.war.chronicle = [{ id, wt, kind, pid?, idx?, jump?, faction?, won?, lostClaim?, replay? }] (neueste zuerst)
// state.war.seen      Kriegszeit, bis zu der der Bericht gelesen wurde.
//
// Neue Kampfart eintragen: einen Eintrag in EVENT_KINDS (Symbol, Titel, Ton, Zeile) und an der Stelle,
// wo der Kampf entschieden wird, `record(war, { kind, ... })` aufrufen. Replays sind optional:
//   replay: { type: 'space', a, b, seed, won, aName, bName }   -> Raumschlacht aus dem Seed (SpaceBattleView)
//   replay: { type: 'ground', atk, def, chance, attackerWon, seed, names, faction } -> Bodenkampf (groundTimeline)
import { SECTOR, FACTIONS, JUMPS, PLAYER } from './warData.js';

export const CHRONICLE_MAX = 40;
const HQ = -1;

const planetOf = (pid) => SECTOR.planets.find((p) => p.id === pid);
const factionName = (f) => FACTIONS[f]?.name ?? 'Unbekannte';
const placeOf = (e) => {
  if (e.jump) return `Tor am ${JUMPS[e.jump]?.name ?? '?'}`;
  const p = planetOf(e.pid);
  if (!p) return 'unbekanntes Ziel';
  return `${e.idx === HQ ? 'Hauptquartier' : p.regions?.[e.idx] ?? 'Gebiet'} (${p.name})`;
};

/**
 * Ereignisarten. tone: bad = Verlust, good = Gewinn, neutral = Info.
 * line(e) = kurzer Satz für die Liste. important = erscheint im Bericht oben.
 */
export const EVENT_KINDS = {
  'ground-lost': { icon: '⚠️', title: 'Gebiet verloren', tone: 'bad', important: true, line: (e) => `${factionName(e.faction)} haben ${placeOf(e)} erobert.` },
  'ground-held': { icon: '🛡️', title: 'Angriff abgewehrt', tone: 'good', line: (e) => `${placeOf(e)}: Angriff von ${factionName(e.faction)} abgewehrt.` },
  'gate-lost': { icon: '⛩️', title: 'Tor verloren', tone: 'bad', important: true, line: (e) => `${factionName(e.faction)} besetzen das ${placeOf(e)}. Durchreise kostet Maut.` },
  'gate-held': { icon: '🛡️', title: 'Tor gehalten', tone: 'good', line: (e) => `${placeOf(e)}: Angriff von ${factionName(e.faction)} abgewehrt.` },
  'turned-away': { icon: '💨', title: 'Flotte abgedreht', tone: 'neutral', line: (e) => `Die Flotte von ${factionName(e.faction)} vor ${placeOf(e)} drehte ab (Ziel nicht mehr in deiner Hand).` },
  intercept: { icon: '🛰️', title: 'Orbitalschlacht', tone: 'neutral', line: (e) => `${e.replay?.won ? 'Deine Flotte fing' : 'Abfangversuch gegen'} ${factionName(e.faction)} vor ${placeOf(e)}${e.replay?.won ? ' ab.' : ' scheiterte.'}`, tonePick: (e) => (e.replay?.won ? 'good' : 'bad') },
  assault: { icon: '🚀', title: 'Orbitalangriff', tone: 'neutral', line: (e) => `Kreuzerangriff auf die Orbitalwache von ${placeOf(e)}: ${e.replay?.won ? 'Sieg' : 'Rückzug'}.`, tonePick: (e) => (e.replay?.won ? 'good' : 'bad') },
  'station-held': { icon: '🛰️', title: 'Station verteidigt', tone: 'good', line: (e) => `${e.name ?? 'Angreifer'} an der Station abgewehrt.` },
  'station-hit': { icon: '💥', title: 'Station getroffen', tone: 'bad', important: true, line: (e) => `${e.name ?? 'Angreifer'} haben die Station getroffen: geplündert, Schaden.` },
  'siege-won': { icon: '🏴', title: 'Station zerschlagen', tone: 'good', line: (e) => `${e.name ?? 'Rivale'}: Station gestürmt, sie liegt als Wrack.` },
  'siege-lost': { icon: '↩️', title: 'Stationsangriff gescheitert', tone: 'bad', line: (e) => `${e.name ?? 'Rivale'}: Die Station hielt, die Kreuzer fliegen zurück.` },
  'occ-held': { icon: '🛡️', title: 'Planet verteidigt', tone: 'good', line: (e) => e.line ?? 'Banden an einem eroberten Planeten abgewehrt.' },
  'occ-hit': { icon: '💥', title: 'Planet überfallen', tone: 'bad', important: true, line: (e) => e.line ?? 'Banden haben einen eroberten Planeten geplündert.' },
  captured: { icon: '✅', title: 'Gebiet erobert', tone: 'good', line: (e) => `${placeOf(e)} erobert.` },
  'op-failed': { icon: '❌', title: 'Angriff gescheitert', tone: 'bad', line: (e) => `Angriff auf ${placeOf(e)} abgewehrt.` },
};

export const eventTone = (e) => EVENT_KINDS[e.kind]?.tonePick?.(e) ?? EVENT_KINDS[e.kind]?.tone ?? 'neutral';

/** Ereignis eintragen (war ist der Entwurf der laufenden Kriegsberechnung, wird verändert). */
export function record(war, ev) {
  war.chronSeq = (war.chronSeq ?? 0) + 1;
  war.chronicle = [{ id: war.chronSeq, wt: war.time ?? 0, ...ev }, ...(war.chronicle ?? [])].slice(0, CHRONICLE_MAX);
}

export const chronicleOf = (state) => state.war?.chronicle ?? [];
export const unseenEvents = (state) => chronicleOf(state).filter((e) => e.wt > (state.war?.seen ?? -1));
export const hasUnseen = (state) => unseenEvents(state).length > 0;

/** Bericht als gelesen markieren. */
export function markSeen(state) {
  if (!state.war || !hasUnseen(state)) return state;
  return { ...state, war: { ...state.war, seen: state.war.time ?? 0 } };
}

export function findEvent(state, id) {
  return chronicleOf(state).find((e) => e.id === id) ?? null;
}

/** Zeitangabe: wie lange her (Sekunden Kriegszeit). */
export const ageOf = (state, e) => Math.max(0, (state.war?.time ?? 0) - e.wt);

/** Aktueller Besitz eines Planeten für die Lageübersicht. */
export function holdingOf(state, pid) {
  const p = planetOf(pid);
  const sp = state.war?.sector?.[pid];
  if (!p || !sp) return null;
  const owners = [...sp.owners, sp.hq ?? sp.owners[0]];
  const mine = sp.owners.filter((o) => o === PLAYER).length;
  const foes = {};
  for (const o of owners) if (o !== PLAYER && FACTIONS[o]) foes[o] = (foes[o] ?? 0) + 1;
  const main = Object.entries(foes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { pid, name: p.name, icon: p.icon, mine, total: sp.owners.length, claimed: !!sp.claimed, hqMine: (sp.hq ?? sp.owners[0]) === PLAYER, foe: main, foeName: main ? factionName(main) : null };
}

/**
 * Bericht „Während du weg warst“: ungelesene Ereignisse, Zähler, aktuelle Lage der betroffenen Planeten,
 * Folgen (verlorene Herrschaftsboni) und laufende Bedrohungen.
 */
export function awayReport(state) {
  const events = unseenEvents(state);
  const count = (pred) => events.filter(pred).length;
  const lost = events.filter((e) => e.kind === 'ground-lost' || e.kind === 'gate-lost');
  const pids = [...new Set(events.filter((e) => e.pid).map((e) => e.pid))];
  const planets = pids.map((pid) => holdingOf(state, pid)).filter(Boolean);
  const claimLost = [...new Set(lost.filter((e) => e.lostClaim).map((e) => e.pid))].map((pid) => ({ pid, name: planetOf(pid)?.name, bonus: planetOf(pid)?.bonus }));
  const rd = state.siege?.raid?.inc;
  const threats = [...(rd ? [{ id: `raid-${rd.id}`, faction: null, where: `Station (${rd.name})`, eta: Math.max(0, rd.arrive - (state.war?.time ?? 0)) }] : []), ...(state.war?.incoming ?? []).map((i) => ({ id: i.id, faction: i.faction, where: placeOf(i), eta: Math.max(0, i.arrive - (state.war?.time ?? 0)) }))];
  return {
    events,
    lost: lost.length,
    held: count((e) => e.kind === 'ground-held' || e.kind === 'gate-held' || e.kind === 'station-held' || e.kind === 'occ-held' || (e.kind === 'intercept' && e.replay?.won)),
    captured: count((e) => e.kind === 'captured'),
    spaceBattles: count((e) => e.replay?.type === 'space'),
    planets,
    claimLost,
    threats,
  };
}

// ---------- Bodenkampf-Replay ----------

function rng32(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * Kampfverlauf eines Bodengefechts aus Stärken und Seed: 6 Schritte mit Rest-Lebenspunkten beider Seiten (0..1).
 * Der Verlierer endet bei 0. Der Sieger behält umso mehr, je klarer der Kräfteunterschied war.
 */
export function groundTimeline(replay, steps = 6) {
  const r = rng32(replay.seed ?? 1);
  const ratio = replay.atk > 0 && replay.def > 0 ? Math.min(2, Math.max(0.5, replay.atk / replay.def)) : 1;
  const attackerWins = !!replay.attackerWon;
  const winner = attackerWins ? 'a' : 'd';
  const winnerStrength = winner === 'a' ? ratio : 1 / ratio; // 0.5..2
  const keep = Math.min(0.85, Math.max(0.12, 0.2 + (winnerStrength - 0.5) * 0.4)); // Rest des Siegers am Ende
  let a = 1;
  let d = 1;
  const out = [{ a, d }];
  for (let i = 1; i <= steps; i += 1) {
    const f = i / steps;
    const wobble = (r() - 0.5) * 0.18;
    const winnerHp = Math.max(keep, 1 - (1 - keep) * f + wobble * (1 - f));
    const loserHp = i === steps ? 0 : Math.max(0.03, 1 - f + wobble * -(1 - f) * 0.8 - (f > 0.5 ? 0.1 * f : 0));
    a = winner === 'a' ? winnerHp : loserHp;
    d = winner === 'd' ? winnerHp : loserHp;
    out.push({ a: Math.min(1, Math.max(0, a)), d: Math.min(1, Math.max(0, d)) });
  }
  return out;
}
