// Fahrzeuge im Stil „Handgezeichnet neu“ (Etappe 2b): je Fahrzeug EIN Bild, Seitenansicht nach rechts.
//   NODE_USE_ENV_PROXY=1 node tools/imagegen/vehikel.mjs --live --proxy-key [--only id]
// Stil-Anker: out/raw/anker/vanguard.png (Legion-Frontkämpfer). Ergebnis out/raw/fahrzeuge/<id>.png, weiter mit vehikel_build.py.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, API_BASE, BUDGET } from './config.mjs';
import { jobCost, checkBudget } from './plan-lib.mjs';
import { STYLE } from './spielgrafik.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const RAW = path.join(OUT, 'raw', 'fahrzeuge');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const flag = (n) => process.argv.includes(`--${n}`);
const CHROMA = 'Perfectly flat solid magenta background (#FF00FF) everywhere around the subject, no ground, no cast shadow, no floor, no text, no labels, no frame.';
const LEGION = 'Legion look: black lacquered armor plates, dark gunmetal, thin red light strips, a small trident-in-circle emblem.';

export const VEHICLES = {
  transport: 'a hovering troop transporter, boxy armored hull with a sliding side hatch, two small thruster pods underneath, no wheels, a small remote twin-gun turret on the front of the roof with its barrels pointing horizontally to the right (no crew visible, nobody sitting on it)',
  walker: 'a bipedal combat walker mech, two sturdy legs, armored cockpit torso, an arm-mounted autocannon',
  scout: 'a small fast hover scout skimmer, low wedge-shaped hull with a closed dark armored canopy (no pilot visible), small thrusters, a long light rail gun mounted under the nose pointing horizontally to the right',
  bunker: 'a heavy armored bunker transport on six big wheels, slab-sided hull with firing slits, a squat heavy autocannon turret on the roof with its barrel pointing horizontally to the right (no crew visible, nobody sitting on it)',
  striker: 'a light fast assault walker on two digitigrade legs, forward-leaning, twin guns under the chin',
  titan: 'a gigantic four-legged siege walker like a mobile fortress, a huge cannon on the back, heavy armor plates',
  bike: 'an UNMANNED robotic hunter hover bike drone, NO rider, NO person, NO pilot, nobody sitting on it: a closed armored body where the seat would be, a sensor eye at the front, long front fairing, twin guns under the fairing pointing horizontally to the right, low and long like a predator',
  artillery: 'a hovering self-propelled artillery piece, long barrel pointing up-forward at 30 degrees, stabilizer legs, heavy hull',
  stomper: 'a squat heavy stomper machine with massive piston legs and a huge crushing foot, short stubby cannon',
  prism: 'a tracked tank with a big prism crystal-lens cannon on the turret (cannon idle, NOT firing, no beam, no light rays, no glow beam), caterpillar tracks',
  miner: 'a mining crawler on caterpillar tracks with a huge rotating drill at the front, exhaust stacks, hazard stripes',
  medevac: 'a medical evacuation hover craft, rounded white-and-black hull with a stylized drop emblem, two rotor ducts, a green light',
  gunship: 'a heavy gunship aircraft, armored hull with stub wings, twin rotor ducts and chin cannons, hovering',
  carrier: 'a drone carrier aircraft, wide flat hull with launch bays on the sides, small drones docked on it, hovering',
  dropship: 'a dropship with a bulbous cockpit nose, a rear cargo ramp, two big engine pods on stub wings, hovering',
};

export function buildJobs() {
  return Object.entries(VEHICLES).map(([id, d]) => ({ id, size: '2K', aspect: '16:9', refs: ['@@anker/vanguard'], prompt: `${STYLE} The attached image shows the target art style, line weight and level of detail: match it exactly, but do NOT copy its character. Draw ONE military vehicle for a sci-fi mercenary game: ${d}. ${LEGION} Side view, facing right, whole vehicle visible with margin on all sides, strong readable silhouette. ${CHROMA}` }));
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
    ledger.push({ at: new Date().toISOString(), id: `fahrzeuge/${j.id}`, size: j.size, usd: res.ok ? cost(j) : 0, ok: !!img, status: res.status });
    fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 1));
    if (!img) { console.error(`${j.id}: kein Bild (${res.status}) ${JSON.stringify(data).slice(0, 200)}`); return; }
    fs.writeFileSync(path.join(RAW, `${j.id}.png`), Buffer.from((img.inlineData || img.inline_data).data, 'base64'));
    console.log(`${j.id}: gespeichert`);
  };
  for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(run));
}
