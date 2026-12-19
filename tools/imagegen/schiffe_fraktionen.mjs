// Fraktions-Schiffe und Gegnerschiffe im Stil „Handgezeichnet neu“ (Etappe 7 des Raumkampf-Umbaus).
// Spielerschiffe: 5 Fraktionen x (Linienkreuzer, 5 Kreuzertypen, 4 Begleiter), Legion = vorhandene Schiffe.
// Gegner: 5 Familien x (klein, groß, Boss), Bug nach rechts im Bild, die Szene spiegelt sie.
// Ergebnis out/raw/schiffe2/<id>.png, weiter mit schiffe_fraktionen_build.py.
//   NODE_USE_ENV_PROXY=1 node tools/imagegen/schiffe_fraktionen.mjs --live --proxy-key [--only id] [--group spieler|gegner] [--redo]
// Referenzen (out/raw/anker/, nicht im Repo): vorhandene Legion-Schiffe gleicher Rolle + Fraktions-Stilblatt (blatt-<name>).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, API_BASE, BUDGET } from './config.mjs';
import { jobCost, checkBudget } from './plan-lib.mjs';
import { STYLE } from './spielgrafik.mjs';
import { SHIPS } from './schiffe.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const RAW = path.join(OUT, 'raw', 'schiffe2');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const flag = (n) => process.argv.includes(`--${n}`);
const CHROMA = 'Perfectly flat solid magenta background (#FF00FF) everywhere around the subject, no planet, no stars, no ground, no cast shadow, no text, no labels, no frame, no light beams, no weapon fire.';

// Spiel-Herkunft -> Stilblatt und Faktendatei
export const FACTIONS = { android: 'androiden', xeno: 'xeno', pirate: 'piraten', order: 'orden', helix: 'helix' };
const SPIELER_IDS = ['kreuzer', ...Object.keys(SHIPS)];
const LINE = { size: 'cruiser', desc: 'a line cruiser: a balanced long hull with a command tower, a few turrets and a modest hangar, the all-round capital ship' };
const ROLE = (id) => (id === 'kreuzer' ? LINE : SHIPS[id]);

// Gegnerfamilien: Aussehen aus den Gebieten von Kepler-7 und Hyperion
export const FOES = {
  rust: { blatt: 'piraten', look: 'scavenger raider ships welded from scrap: mismatched rusty plates, bolted-on armor patches, exposed pipes, crude oversized guns, soot-streaked, orange-brown rust palette, jury-rigged engines' },
  crystal: { blatt: 'xeno', look: 'crystalline alien ships grown from faceted blue and gold crystal, glowing prism cores, smooth angular shards instead of plating, no visible rivets, cold cyan glow, elegant but dangerous' },
  brood: { blatt: null, look: 'organic acid-green bio-ships of a swamp brood: living hull with ribbed plates, glistening wet membranes, pustule sacs dripping acid, fang-like prows, toxic lime-green and sickly yellow glow, not purple' },
  ash: { blatt: 'orden', look: 'ember-fanatic ships of a fire cult: charred dark hulls with glowing molten cracks, tall pointed temple-like spires, hanging chains and braziers, horned prows, deep red-orange glow' },
  factory: { blatt: 'androiden', look: 'automated factory warships: blocky grey-blue machine hulls, repeated modular segments, many identical turrets, optical sensor eyes, hazard stripes, cold white-cyan lights, no crew windows' },
};
const FOE_ROLES = {
  small: { size: 'escort', desc: 'a SMALL light attack craft, fills about half of the image width, simple low-threat design' },
  large: { size: 'escort', desc: 'a MEDIUM heavy warship, clearly bigger and more armed than a fighter, fills about 70 % of the image width' },
  boss: { size: 'cruiser', desc: 'a huge intimidating flagship boss ship, fills most of the image width, monstrous scale, many weapons, unmistakable boss silhouette' },
};

const facts = (n) => JSON.parse(fs.readFileSync(path.join(HERE, 'factions', `${n}.json`), 'utf8'));

export function buildJobs() {
  const jobs = [];
  for (const [origin, name] of Object.entries(FACTIONS)) {
    const f = facts(name);
    const pal = Object.values(f.palette).join(', ');
    for (const id of SPIELER_IDS) {
      const r = ROLE(id);
      jobs.push({ id: `${origin}-${id}`, group: 'spieler', size: '1K', aspect: '16:9', refs: [`@@anker/${id}`, `@@anker/blatt-${name}`],
        prompt: `${STYLE} Image 1 shows a sci-fi ship of the same ROLE in a different faction: keep its role, type and rough proportions, but REDESIGN it completely in the look of the faction "${f.name}". Image 2 is that faction's concept sheet: use its shapes, materials and colors. Draw ONE spaceship: ${r.desc}. Faction form: ${f.raumschiff} Faction shapes: ${f.form} Materials: ${f.material} Signature: ${f.merkmal} Palette: ${pal}. Avoid: ${f.vermeiden} ${r.size === 'escort' ? 'It is a SMALL escort ship, fill about half the image width.' : 'It is a LARGE capital ship, fill most of the image width.'} Pure side view, the bow points to the right, the engines are at the left, the whole ship visible with margin on all sides, strong readable silhouette, no crew visible. ${CHROMA}` });
    }
  }
  for (const [fam, d] of Object.entries(FOES)) {
    for (const [rk, r] of Object.entries(FOE_ROLES)) {
      const ref = rk === 'boss' ? 'kreuzer-battle' : rk === 'large' ? 'schiff-destroyer' : 'schiff-fighter';
      jobs.push({ id: `gegner-${fam}-${rk}`, group: 'gegner', size: r.size === 'cruiser' ? '2K' : '1K', aspect: '16:9', refs: [`@@anker/${ref}`, ...(d.blatt ? [`@@anker/blatt-${d.blatt}`] : [])],
        prompt: `${STYLE} Image 1 shows a ship of the right ROLE and scale: keep its role, but REDESIGN it completely as an ENEMY ship: ${d.look}.${d.blatt ? ' Image 2 is the concept sheet of the enemy faction: use its shapes, materials and colors.' : ''} Draw ONE hostile spaceship: ${r.desc}. It must look clearly like an enemy, different from the player's black-and-red ships. Pure side view, the bow points to the right, the engines are at the left, the whole ship visible with margin on all sides, strong readable silhouette, no crew visible. ${CHROMA}` });
    }
  }
  return jobs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = arg('only');
  const group = arg('group');
  const live = flag('live');
  let todo = buildJobs().filter((j) => (!only || j.id === only) && (!group || j.group === group));
  if (!flag('redo')) todo = todo.filter((j) => !fs.existsSync(path.join(RAW, `${j.id}.png`)));
  const cost = (j) => jobCost({ size: j.size, refs: j.refs.length });
  const planned = todo.reduce((s, j) => s + cost(j), 0);
  const ledgerPath = path.join(OUT, 'ledger.json');
  const ledger = fs.existsSync(ledgerPath) ? JSON.parse(fs.readFileSync(ledgerPath, 'utf8')) : [];
  const budget = checkBudget(ledger, planned, BUDGET);
  console.log(`${todo.length} Bilder, ca. ${planned.toFixed(2)} $. Bisher: ${budget.spent.toFixed(2)} $.`);
  if (!live) { for (const j of todo) console.log(`--- ${j.id}\n${j.prompt}`); process.exit(0); }
  if (!budget.ok) { console.error(`Abbruch: ${budget.reason}`); process.exit(2); }
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!key && !flag('proxy-key')) { console.error('GEMINI_API_KEY fehlt (oder --proxy-key).'); process.exit(1); }
  fs.mkdirSync(RAW, { recursive: true });
  const inline = (f) => ({ inline_data: { mime_type: 'image/png', data: fs.readFileSync(f).toString('base64') } });
  const run = async (j) => {
    const refs = j.refs.map((r) => path.join(OUT, 'raw', `${r.slice(2)}.png`));
    const body = { contents: [{ parts: [{ text: j.prompt }, ...refs.map(inline)] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { imageSize: j.size, aspectRatio: j.aspect } } };
    const res = await fetch(`${API_BASE}/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { 'x-goog-api-key': key } : {}) }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    const img = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
    ledger.push({ at: new Date().toISOString(), id: `schiffe2/${j.id}`, size: j.size, usd: res.ok ? cost(j) : 0, ok: !!img, status: res.status });
    fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 1));
    if (!img) { console.error(`${j.id}: kein Bild (${res.status}) ${JSON.stringify(data).slice(0, 200)}`); return; }
    fs.writeFileSync(path.join(RAW, `${j.id}.png`), Buffer.from((img.inlineData || img.inline_data).data, 'base64'));
    console.log(`${j.id}: gespeichert`);
  };
  for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(run));
}
