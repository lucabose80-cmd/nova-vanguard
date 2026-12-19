// Raumschiffe im Stil „Handgezeichnet neu“: Kreuzertypen (shipData CRUISER_TYPES) und Begleitschiff-Klassen (SHIP_CLASSES).
// Je Schiff EIN Bild, Seitenansicht nach rechts, ohne Besatzung. Ergebnis out/raw/schiffe/<id>.png, weiter mit schiffe_build.py.
//   NODE_USE_ENV_PROXY=1 node tools/imagegen/schiffe.mjs --live --proxy-key [--only id] [--redo]
// Stil-Anker: out/raw/anker/kreuzer.png (vorhandener Pilot-Kreuzer public/pilot/art/h2-schiff-kreuzer.webp als PNG).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, API_BASE, BUDGET } from './config.mjs';
import { jobCost, checkBudget } from './plan-lib.mjs';
import { STYLE } from './spielgrafik.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const RAW = path.join(OUT, 'raw', 'schiffe');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const flag = (n) => process.argv.includes(`--${n}`);
const CHROMA = 'Perfectly flat solid magenta background (#FF00FF) everywhere around the subject, no planet, no stars, no ground, no cast shadow, no text, no labels, no frame, no light beams, no weapon fire.';
const LEGION = 'Legion look: black lacquered armor plates, dark gunmetal, thin red light strips, a small trident-in-circle emblem.';

// size: 'cruiser' = groß, 'escort' = klein. Alle Schiffe zeigen mit dem Bug nach rechts, Triebwerke links.
export const SHIPS = {
  'kreuzer-carrier': { size: 'cruiser', desc: 'a carrier cruiser: very long flat flight deck on top with painted landing stripes, big open hangar bays with glowing doors along the side from which small fighters launch, a tall command tower at the rear, only light point-defense guns, a wide hull' },
  'kreuzer-battle': { size: 'cruiser', desc: 'a battle cruiser: a heavy armored wedge hull with thick plating, three huge twin-barrel turrets on the front half, a short stubby tower, big engine block, aggressive forward-leaning shape' },
  'kreuzer-siege': { size: 'cruiser', desc: 'a siege cruiser: a long spinal siege cannon with a huge barrel running along the whole hull and extending past the bow, angular armored hull with heavy stabilizer fins, an orbital bombardment ship' },
  'kreuzer-guard': { size: 'cruiser', desc: 'a guard cruiser: a bulky fortress-like hull with big round shield emitter domes on top and rear, many small defense turrets all along the hull, thick armor, blocky and sturdy rather than sleek' },
  'kreuzer-lander': { size: 'cruiser', desc: 'a landing carrier cruiser: a broad blunt hull with a huge open rear landing ramp and cargo bay, rows of armored drop-pod bays and landing craft clamped under the belly, heavy armor plates, a wide bridge, only a few light turrets, a transport ship for ground troops' },
  'schiff-fighter': { size: 'escort', desc: 'a small agile single-seat fighter craft, slim dart-shaped hull, swept wings, twin small guns on the nose, a small closed canopy' },
  'schiff-bomber': { size: 'escort', desc: 'a bomber craft: a chunky wide hull with a large torpedo hanging under the belly, short broad wings, a ventral weapon bay, slow and heavy looking' },
  'schiff-destroyer': { size: 'escort', desc: 'a destroyer escort ship: a medium long hull with one heavy cannon turret on the bow and a second on the back, a small bridge, sturdy armor' },
  'schiff-frigate': { size: 'escort', desc: 'a frigate escort ship: a medium rounded hull covered in rapid-fire anti-fighter flak turrets and radar dishes, a small bridge, light armor' },
};

export function buildJobs() {
  return Object.entries(SHIPS).map(([id, s]) => ({ id, size: s.size === 'cruiser' ? '2K' : '1K', aspect: '16:9', refs: ['@@anker/kreuzer'],
    prompt: `${STYLE} The attached image shows the target art style, line weight, level of detail and the player's fleet look: match it exactly, but draw a DIFFERENT ship as described. Draw ONE spaceship for a sci-fi mercenary game: ${s.desc}. ${s.size === 'escort' ? 'It is a SMALL ship, fill about half the image width.' : 'It is a LARGE capital ship, fill most of the image width.'} ${LEGION} Pure side view, the bow points to the right, the engines are at the left, the whole ship visible with margin on all sides, strong readable silhouette, no crew visible. ${CHROMA}` }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = arg('only');
  const live = flag('live');
  let todo = buildJobs().filter((j) => !only || j.id === only);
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
    ledger.push({ at: new Date().toISOString(), id: `schiffe/${j.id}`, size: j.size, usd: res.ok ? cost(j) : 0, ok: !!img, status: res.status });
    fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 1));
    if (!img) { console.error(`${j.id}: kein Bild (${res.status}) ${JSON.stringify(data).slice(0, 200)}`); return; }
    fs.writeFileSync(path.join(RAW, `${j.id}.png`), Buffer.from((img.inlineData || img.inline_data).data, 'base64'));
    console.log(`${j.id}: gespeichert`);
  };
  for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(run));
}
