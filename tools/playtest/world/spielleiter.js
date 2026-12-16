// Simulierter Spielleiter (nach docs/spielleiter.md): liest nach jedem Purge die Ergebnisse aller Spieler,
// trägt das gemeinsame Ergebnis in die Chronik ein, schreibt Story-Zeilen, wählt die Art der übernächsten Saison
// (Zufall mit Richtung) und erschafft bei Gelegenheit eine neue Art. Alles landet in world.json, das die
// Spieler-Prozesse wie die echten Dateien (chronicleData.js, SEASON_PLAN) anwenden.
import * as SE from '../../../src/game/season.js';
import * as PK from '../../../src/game/purgeKinds.js';
import { OUTCOMES } from '../../../src/game/story.js';

/** Neue Art, die der Spielleiter nach einem Triumph der Galaxie erschafft (komplette Texte, Werte gedeckelt). */
export const RIFT = {
  base: 'hunt',
  rotate: true,
  eventName: 'Der Riss',
  enemyName: 'Die Kinder des Risses',
  tagline: 'Wo die Verheerer verloren, reißt der Himmel auf.',
  rule: 'Wellen sind härter, die Bastion zählt mehr. Wer hält, statt zu jagen, überlebt.',
  focus: 'bastion',
  overrides: { defense: { waveChance: 0.6, bastionRate: 0.6 } },
  names: ['Das Klaffen', 'Die Narbe'],
  leaders: ['Die Stimme hinter dem Riss', 'Ohr-ohne-Namen'],
  effects: [],
  story: {
    omens: 'Über {doomed} flackert der Himmel. Funker hören ein Rauschen, das wie Atem klingt. Die Verheerer haben verloren, doch etwas anderes hat zugesehen und gelernt.',
    finale: 'Der Riss öffnet sich. Die Kinder des Risses kommen nicht in Wellen, sie sickern durch. Haltet die Bastionen, jede Stunde zählt.',
    after: [
      'Der Riss hat die Galaxie verschlungen. {enemy} wandern durch die Trümmer der Bastionen.',
      'Die Bastionen hielten, der Riss schloss sich. Narben bleiben am Himmel.',
      'Die Kompanien haben den Riss zugenäht. {enemy} sind verstummt, vorerst.',
    ],
    chronicle: 'Der Himmel riss auf, und etwas sah hindurch.',
  },
};

const median = (xs) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : 0; };

/**
 * Ein Lauf des Spielleiters in der Funkstille von Saison done+1.
 * results: [{ player, name, entry (account.seasons der Saison done), joinedSeason, metrics }]
 */
export function spielleiter(world, done, results, log) {
  const w = { plan: { ...(world.plan ?? {}) }, chronicle: { ...(world.chronicle ?? {}) }, extra: { ...(world.extra ?? {}) }, custom: { ...(world.custom ?? {}) }, decisions: [...(world.decisions ?? [])] };
  const active = results.filter((r) => r.entry && r.entry.points > 0);
  const tiers = active.map((r) => r.entry.galaxyTier ?? 0);
  const outcome = active.length === 0 ? 0 : active.length < 3 ? Math.max(...tiers) : median(tiers);
  const cfgDone = SE.seasonConfig(done);
  // Notiz: Rekorde und Auffälliges, nur Kompanie-Spitznamen
  const byWaves = [...active].sort((a, b) => (b.entry.stats?.waves ?? 0) - (a.entry.stats?.waves ?? 0))[0];
  const byBastion = [...active].sort((a, b) => (b.entry.stats?.bastionHours ?? 0) - (a.entry.stats?.bastionHours ?? 0))[0];
  const fresh = done > 1 ? results.filter((r) => r.joinedSeason === done).length : 0;
  const fallen = results.reduce((n, r) => n + (r.entry?.fallen ?? 0), 0);
  const parts = [];
  const WAVE_CAP = 84; // Tageslimit 12 Wellen x 7 Tage: wer es erreicht, ist gedeckelt, der Rekord sagt dann nichts mehr
  const capped = active.filter((r) => (r.entry.stats?.waves ?? 0) >= WAVE_CAP);
  if (capped.length >= 2) parts.push(`${capped.length} Kompanien schöpften das Wellenlimit aus, allen voran ${byWaves.name}.`);
  else if (byWaves?.entry.stats?.waves) parts.push(`Die Kompanie ${byWaves.name} warf sich ${byWaves.entry.stats.waves} Wellen entgegen.`);
  if (byBastion && byBastion !== byWaves && byBastion.entry.stats?.bastionHours) parts.push(`${byBastion.name} hielt die Bastion ${Math.round(byBastion.entry.stats.bastionHours)} Mannstunden.`);
  if (fresh) parts.push(`${fresh === 1 ? 'Eine Kompanie aus Neuankömmlingen' : `${fresh} neue Kompanien`} stand${fresh === 1 ? '' : 'en'} mit in der Linie.`);
  parts.push(`${fallen} Söldner kamen auf die Ehrenmale.`);
  w.chronicle[done] = { outcome, note: parts.slice(0, 3).join(' ') };

  // Story für die laufende Saison (done+1): Lage der Welt
  const cur = done + 1;
  const vets = results.filter((r) => r.joinedSeason < done && r.entry);
  const newcomers = done > 1 ? results.filter((r) => r.joinedSeason === done) : [];
  const topNew = newcomers.sort((a, b) => (b.entry?.tier ?? 0) - (a.entry?.tier ?? 0))[0];
  const reconquest = [];
  if (topNew && (topNew.entry?.tier ?? 0) >= Math.max(1, median(vets.map((v) => v.entry.tier ?? 0)))) reconquest.push(`Die Neuen von ${topNew.name} haben zu den Alten aufgeschlossen; auf Kepler-7 fragt keiner mehr, seit wann einer dabei ist.`);
  else if (newcomers.length) reconquest.push('Neue Kompanien landen auf Kepler-7 und werden mit offenen Armen empfangen: Jede Hand zählt.');
  if (outcome === 0) reconquest.push('Die Fraktionen lecken ihre Wunden, die Welten sind leichter zu nehmen als je zuvor.');
  if (outcome === 2) reconquest.push('Die Sieger feiern, doch in den Funkstationen rauscht es seltsam.');
  w.extra[cur] = { ...(w.extra[cur] ?? {}), reconquest: reconquest.slice(0, 2).join(' ') || undefined };

  // Art der übernächsten Saison: gewichteter Zufall nach dem Ergebnis
  const target = done + 2;
  const nextKind = SE.kindPlan(cur).kind;
  const blocked = [nextKind, cfgDone.kind];
  let pick;
  let why;
  const r = PK.seeded(target, 7);
  if (outcome === 2 && !w.custom.rift && !blocked.includes('rift')) {
    w.custom.rift = { ...RIFT, since: target };
    pick = 'rift';
    why = 'Zurückgeschlagen: Der Gegner lernt, neue Art "Der Riss" erschaffen (härtere Wellen, Bastion zählt mehr)';
  } else {
    const pool = outcome === 2 ? ['hunt', 'hunt', 'collapse', ...(w.custom.rift ? ['rift'] : [])] : outcome === 0 ? ['ashstorm', 'silence', 'return'] : PK.KIND_ROTATION;
    const options = pool.filter((k) => !blocked.includes(k));
    pick = options[Math.floor(r * options.length)] ?? 'swarm';
    why = `${OUTCOMES[outcome]}: ${outcome === 2 ? 'eher härter' : outcome === 0 ? 'eher mit Idle-Weg zur Erholung' : 'frei gewürfelt'}`;
  }
  w.plan[target] = { ...(w.plan[target] ?? {}), kind: pick };
  // Balancing-Patch: war die Art für fast alle leicht (alle Stufe 3), Wellen für die übernächste Saison etwas härter
  const allMax = active.length >= 3 && active.every((a) => a.entry.tier >= 3);
  if (allMax) w.plan[target].defense = { ...(w.plan[target].defense ?? {}), waveChance: 0.65 };
  const decision = { done, outcome, outcomeLabel: OUTCOMES[outcome], active: active.length, tiers, note: w.chronicle[done].note, extra: w.extra[cur], target, kind: pick, why, patch: allMax ? 'waveChance 0.65' : null };
  w.decisions.push(decision);
  log?.(decision);
  return w;
}
