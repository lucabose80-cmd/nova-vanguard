// Baut aus den Spieldaten die Liste aller Bildaufträge (Jobs) und schätzt die Kosten.
// Rein: keine Dateizugriffe, keine Netzaufrufe. Wird von plan.mjs, generate.mjs und dem Test genutzt.
import { PRICE_USD, BATCH_FACTOR, REF_TOKENS, INPUT_USD_PER_MTOK, RETRY_FACTOR, CHROMA } from './config.mjs';

const keys = (o) => (Array.isArray(o) ? o.map((x) => x.id ?? x) : Object.keys(o));

// Teile eines Figuren-Bogens: passen zum bestehenden Skelett in src/pixel/rig/ (Kopf, Torso, Arme, Beine, Waffe).
// Stilproben: dieselben vier Motive in jedem Stil, damit der Owner direkt vergleichen kann.
export const PROBES = {
  figur: 'Subject: one human mercenary rifleman in worn armor, full body, standing ready, plain dark background.',
  gegner: 'Subject: one hostile scrap robot with a crude cannon arm, full body, plain dark background.',
  hintergrund: 'Subject: wide battlefield background of a rust-red desert canyon with wrecked machines, empty foreground ground strip for characters, 16:9.',
  planet: 'Subject: one desert planet seen from space with thin atmosphere glow, black starfield.',
};

export const CREW_CELLS = ['ganzkoerper', 'kopf', 'torso', 'arm-vorn', 'arm-hinten', 'beine', 'waffe', 'portraet'];
export const ENEMY_CELLS = ['ganzkoerper', 'kopf', 'torso', 'glied-vorn', 'glied-hinten', 'beine', 'waffe', 'portraet'];
export const VEHICLE_CELLS = ['ganz', 'rumpf', 'turm', 'fahrwerk'];
export const SHEET_CELLS = ['einheit', 'fahrzeug', 'raumschiff', 'station'];
export const FACTION_FIELDS = ['id', 'origin', 'archetyp', 'name', 'kern', 'form', 'material', 'palette', 'merkmal', 'einheit', 'fahrzeug', 'raumschiff', 'station', 'vermeiden'];
export const SHIP_CELLS = ['ganz', 'rumpf', 'triebwerk', 'geschuetz'];

/**
 * @param {object} d  Spieldaten: { subclasses, origins, enemies, bosses, vehicles, ships, regions, planetTypes, themes }
 * @param {object} [o] { styles: Anzahl Stil-Proben, planetVariants: Grundtexturen je Planetentyp }
 */
export function buildJobs(d, o = {}) {
  const styles = o.styles ?? 3;
  const planetVariants = o.planetVariants ?? 4;
  const jobs = [];
  const add = (j) => jobs.push({ refs: 1, size: '1K', grid: [1, 1], chroma: false, ...j });

  for (let s = 1; s <= styles; s++)
    for (const [what, note] of Object.entries(PROBES))
      add({ id: `probe/stil${s}-${what}`, group: 'probe', refs: 0, note });

  for (const sub of keys(d.subclasses))
    for (const ori of keys(d.origins))
      add({ id: `crew/${sub}-${ori}`, group: 'crew', grid: [4, 2], cells: CREW_CELLS, chroma: true, refs: 2 });

  for (const e of keys(d.enemies))
    add({ id: `gegner/${e}`, group: 'gegner', grid: [4, 2], cells: ENEMY_CELLS, chroma: true, refs: 2 });
  for (const b of d.bosses)
    add({ id: `boss/${b}`, group: 'boss', size: '2K', grid: [4, 2], cells: ENEMY_CELLS, chroma: true, refs: 2 });

  for (const v of keys(d.vehicles))
    add({ id: `fahrzeug/${v}`, group: 'fahrzeug', grid: [2, 2], cells: VEHICLE_CELLS, chroma: true, refs: 2 });
  // Fraktions-Stilblätter: Einheit, Bodenfahrzeug, Raumschiff, Station auf einem Blatt (Owner 2026-12-16).
  for (const f of d.factions ?? [])
    add({ id: `stilblatt/${f.id}`, group: 'stilblatt', size: '2K', grid: [2, 2], cells: SHEET_CELLS, refs: 0, faction: f.id });

  for (const s of d.ships)
    add({ id: `schiff/${s}`, group: 'schiff', grid: [2, 2], cells: SHIP_CELLS, chroma: true, refs: 2 });

  // Hintergründe: je Gebiet ein Himmel (weit hinten), je Abschnitt eine Bodenebene (freigestellt, Parallaxe).
  for (const r of d.regions) {
    add({ id: `hintergrund/${r.id}-himmel`, group: 'hintergrund', size: '2K', refs: 1 });
    for (let i = 0; i < r.sections; i++)
      add({ id: `hintergrund/${r.id}-boden${i + 1}`, group: 'hintergrund', size: '2K', chroma: true, refs: 2 });
  }
  for (let i = 1; i <= 6; i++) add({ id: `lager/stufe${i}`, group: 'lager', size: '2K', refs: 2 });

  // Planeten: Grundtexturen (Rundum-Projektion 2:1) für renderSphere in src/pixel/planetSurface.js.
  for (const t of keys(d.planetTypes))
    for (let v = 1; v <= planetVariants; v++)
      add({ id: `planet/${t}-${v}`, group: 'planet', refs: 1, note: 'Textur 2:1, nahtlos' });
  for (const o2 of ['wolken', 'ringe', 'krater'])
    add({ id: `planet/ebene-${o2}`, group: 'planet', grid: [2, 2], chroma: true, refs: 1 });

  // Zwischensequenzen und Ereignisse: Bildtafel (Hintergrundplatte) plus freigestellte Hauptfigur/-objekt.
  for (const th of d.themes) {
    add({ id: `szene/${th}-platte`, group: 'szene', size: '2K', refs: 3 });
    add({ id: `szene/${th}-motiv`, group: 'szene', chroma: true, refs: 3 });
  }
  for (let i = 1; i <= 4; i++) add({ id: `ui/symbole${i}`, group: 'ui', grid: [4, 4], chroma: true, refs: 1 });
  return jobs;
}

export function jobCost(job, { batch = false } = {}) {
  const img = PRICE_USD[job.size] * (batch ? BATCH_FACTOR : 1);
  const refs = (job.refs * REF_TOKENS * INPUT_USD_PER_MTOK) / 1e6 * (batch ? BATCH_FACTOR : 1);
  return img + refs;
}

export function estimate(jobs, { batch = false, retry = RETRY_FACTOR } = {}) {
  const groups = {};
  let once = 0;
  for (const j of jobs) {
    const g = (groups[j.group] ??= { jobs: 0, cells: 0, usd: 0 });
    const c = jobCost(j, { batch });
    g.jobs++;
    g.cells += j.cells?.length ?? j.grid[0] * j.grid[1];
    g.usd += c;
    once += c;
  }
  return { groups, jobs: jobs.length, onceUsd: once, withRetryUsd: once * retry, retry, batch };
}

// Prompt aus Stil-Anker + Job. Der Stil (styles/<name>/style.json) legt Look, Licht, Palette, Perspektive fest.
export function buildPrompt(style, job, extra = '') {
  const parts = [style.prompt, style.light, style.perspective];
  if (job.grid[0] * job.grid[1] > 1) {
    const cells = job.cells ? job.cells.join(', ') : `${job.grid[0] * job.grid[1]} Varianten`;
    parts.push(`Sprite sheet, exactly ${job.grid[0]} columns x ${job.grid[1]} rows, equal cells, one element per cell, nothing crossing cell borders, order left-to-right top-to-bottom: ${cells}.`);
  }
  if (job.chroma) parts.push(`Solid flat background color ${CHROMA} everywhere outside the subject, no shadow on the background, no gradient.`);
  if (job.note) parts.push(job.note);
  if (extra) parts.push(extra);
  parts.push('No text, no letters, no watermark, no UI.');
  return parts.filter(Boolean).join('\n');
}

// Ausgabenbremse: darf dieser Lauf diese Jobs noch erzeugen?
export function checkBudget(ledger, plannedUsd, budget) {
  const spent = ledger.reduce((s, e) => s + (e.usd || 0), 0);
  if (plannedUsd > budget.runUsd) return { ok: false, spent, reason: `Lauf würde ${plannedUsd.toFixed(2)} $ kosten, Grenze je Lauf ${budget.runUsd} $` };
  if (spent + plannedUsd > budget.totalUsd) return { ok: false, spent, reason: `Gesamtgrenze ${budget.totalUsd} $ erreicht (bisher ${spent.toFixed(2)} $)` };
  return { ok: true, spent };
}

// Stil neutral, solange der Owner keinen Stil gewählt hat: Konzeptblatt-Look.
export const NEUTRAL_STYLE = {
  prompt: 'Original science-fiction game concept art sheet, clean presentation on a neutral dark grey background, consistent rendering across all four panels, readable silhouettes.',
  light: 'Key light from the upper left, cool rim light from the right.',
  perspective: 'Three-quarter view for every subject, all at a similar scale inside their panel.',
};

// Prompt für ein Fraktions-Stilblatt (2x2: Einheit, Bodenfahrzeug, Raumschiff, Station).
export function buildFactionPrompt(style, f) {
  const pal = Object.entries(f.palette).map(([k, v]) => `${k} ${v}`).join(', ');
  return [
    style.prompt, style.light, style.perspective,
    `Faction style sheet for "${f.name}" (${f.archetyp}): ${f.kern}`,
    `Shape language: ${f.form}`,
    `Materials: ${f.material}`,
    `Colour palette (use only these plus neutral greys): ${pal}.`,
    `Signature feature on every subject: ${f.merkmal}`,
    'Layout: exactly 2 columns x 2 rows of equal panels with thin gaps, one subject per panel, nothing crossing panel borders.',
    `Top left - infantry unit: ${f.einheit}`,
    `Top right - ground vehicle: ${f.fahrzeug}`,
    `Bottom left - starship: ${f.raumschiff}`,
    `Bottom right - space station: ${f.station}`,
    `All four must clearly belong to the same faction (same shapes, materials, colours, signature). Original designs only. Avoid: ${f.vermeiden}`,
    'No text, no letters, no labels, no watermark, no UI.',
  ].filter(Boolean).join('\n');
}
