// Kompanie-Bilder für die Kaserne (barracks.js COMPANIES): je Kompanie EIN Bild einer kleinen Gruppe im Einsatz.
// Ergebnis out/raw/kompanien/<id>.png, weiter mit kompanien_build.py (-> public/art/h2/kompanie-<id>.webp).
//   NODE_USE_ENV_PROXY=1 node tools/imagegen/kompanien.mjs --live --proxy-key [--only id] [--redo]
// Stil-Anker: out/raw/anker/figur.png (vorhandene Ganzfigur, auf Magenta gelegt).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, API_BASE, BUDGET } from './config.mjs';
import { jobCost, checkBudget } from './plan-lib.mjs';
import { STYLE } from './spielgrafik.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const RAW = path.join(OUT, 'raw', 'kompanien');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const flag = (n) => process.argv.includes(`--${n}`);
const CHROMA = 'Perfectly flat solid magenta background (#FF00FF) everywhere around the subject, no ground, no cast shadow, no floor, no text, no labels, no frame, no muzzle flash.';

export const COMPANIES = {
  assault: 'a storm company: three soldiers in black lacquered armor with red light strips charging forward, assault rifles raised, one carries a breaching hammer',
  shield: 'a shield company: three soldiers shoulder to shoulder behind large rectangular tower shields locked together into a wall, heavy helmets',
  armor: 'an armor company: a small squat tracked light tank with a short cannon and a soldier riding on top, thick plating, a second soldier walking beside it',
  medic: 'a medical company: three soldiers with white-and-red cross markings, one kneeling and tending a wounded soldier, one carrying a medical backpack with a small hovering medic drone',
  recon: 'a recon company: three lightly armored scouts in hooded camouflage cloaks, one looking through binoculars, one holding a long thin antenna and a handheld scanner, crouching low',
  engineers: 'an engineer company: three soldiers in work armor with tool belts, one building a small sandbag-and-steel barricade, one holding a welding torch, one carrying a toolbox, yellow hazard stripes',
  saboteurs: 'a saboteur company: three soldiers in dark close-fitting suits with masks, one planting a bomb charge with a blinking light, one holding a wire cutter and a hacking device, sneaking',
  airborne: 'an airborne company: three soldiers with open parachutes drifting down, light armor, rifles slung on the chest, jump goggles',
};

export function buildJobs() {
  return Object.entries(COMPANIES).map(([id, desc]) => ({ id, size: '1K', aspect: '1:1', refs: ['@@anker/figur'],
    prompt: `${STYLE} The attached image shows the target art style, line weight, coloring and level of detail of the game's soldiers: match it exactly, but draw a DIFFERENT subject as described. Draw ONE small group picture for a sci-fi mercenary game, it is an emblem-like illustration of ${desc}. Mixed human mercenaries in dark gunmetal armor with a muted blue-grey palette and one accent color. The group fills the image with margin on all sides, strong readable silhouette. ${CHROMA}` }));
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
    ledger.push({ at: new Date().toISOString(), id: `kompanien/${j.id}`, size: j.size, usd: res.ok ? cost(j) : 0, ok: !!img, status: res.status });
    fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 1));
    if (!img) { console.error(`${j.id}: kein Bild (${res.status}) ${JSON.stringify(data).slice(0, 200)}`); return; }
    fs.writeFileSync(path.join(RAW, `${j.id}.png`), Buffer.from((img.inlineData || img.inline_data).data, 'base64'));
    console.log(`${j.id}: gespeichert`);
  };
  for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(run));
}
