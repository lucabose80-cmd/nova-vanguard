// Spielgrafik Etappe 2: Fraktions-Varianten aller 12 Unterklassen im Stil „Handgezeichnet neu“.
// Je Fraktion und Klasse EIN ganzes Bild (Ganzfiguren, siehe figur_build.py); keine Teile-Bögen mehr.
//
//   node tools/imagegen/fraktionen.mjs --fac xeno                      Probelauf: Kosten und Prompts
//   NODE_USE_ENV_PROXY=1 node tools/imagegen/fraktionen.mjs --fac xeno --live --proxy-key [--stage 1|2] [--only vanguard]
//
// Stil-Anker: die Legion-Figur Frontkämpfer (anker.py setzt sie aus public/art/h2/ zusammen, out/raw/anker/vanguard.png)
// plus das Fraktions-Stilblatt (Projektordner stilblaetter/<fraktion>.jpg, nach out/raw/stilblaetter/ kopieren) für Formen und Farben.
// Ergebnisse: out/raw/fraktionen/<origin>-<klasse>-ganz.png . Weiter: figur_build.py (nimmt vorhandene Bilder automatisch auf).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, API_BASE, BUDGET } from './config.mjs';
import { jobCost, checkBudget } from './plan-lib.mjs';
import { STYLE } from './spielgrafik.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const RAW = path.join(OUT, 'raw', 'fraktionen');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const flag = (n) => process.argv.includes(`--${n}`);

const CHROMA = 'Perfectly flat solid magenta background (#FF00FF) everywhere around the subject, no ground, no cast shadow, no floor, no text, no labels, no frame.';
// Haltung ab 0.9.166 (Owner 2026-12-18): strenge Seitenansicht, Waffe waagerecht im Anschlag. Das Spiel dreht keine Figur mehr,
// damit Läufe gerade aussehen; Schildträger halten ihren Schildgenerator VOR sich (davor projiziert das Spiel das Energieschild).
const POSE = 'Strict side profile view (exact 90-degree side view as in a 2D side-scrolling game), the character faces right. Firing stance: feet apart, knees slightly bent, both feet flat on the ground. Arms, legs and gear overlap the torso as little as possible (the image is cut at the hip for 2D cut-out animation). Whole figure visible with margin on all sides.';
const POSE_FLY = 'Strict side profile view (exact 90-degree side view as in a 2D side-scrolling game), the character faces right. Hovering in mid-air: NOT standing, legs dangling loosely below the body, knees slightly bent, toes pointing down, feet not on any ground. Arms, legs and gear overlap the torso as little as possible. Whole figure visible with margin on all sides.';
const FLY = new Set(['scout', 'jetpack']);
const AIM = (w) => `${w} is raised and aimed straight ahead: its barrel is perfectly horizontal (parallel to the ground) at chest height and points to the right, the muzzle is the right-most point of the whole figure, the head looks straight right along it. Never pointing down, never diagonal.`;

// Klassen: Ausrüstung neutral beschrieben, der Fraktions-Look kommt dazu. aim = Haltung der Hauptwaffe.
export const CLASSES = {
  vanguard: { desc: 'Vanguard assault trooper in medium armor with a compact assault rifle shouldered with both hands.', aim: AIM('The assault rifle') },
  grenadier: { desc: 'Grenadier with a bandolier of grenades and a stubby drum grenade launcher held with both hands.', aim: AIM('The grenade launcher') },
  shieldbearer: { desc: 'Bulwark shield bearer in heavy armor. The front arm is stretched forward and holds a big shield generator (a thick armored vertical plate as tall as the torso, with a glowing emitter strip along its front edge) directly IN FRONT of the body, so the plate is the right-most part of the figure and covers chest to thigh. The rear hand holds a short pistol low at the hip.', aim: 'The shield plate stands upright and faces right; nothing sticks out to the right beyond the plate.' },
  colossus: { desc: 'Colossus, a very bulky heavily armored heavy trooper, much wider than the others. Holds a huge upright tower shield (with an emitter strip along its front edge) directly IN FRONT of the body with the front arm, covering chest to knees; the shield is the right-most part of the figure. A big short-barreled heavy gun rests on the rear hip, pointing right horizontally behind the shield.', aim: 'The tower shield stands upright and faces right.' },
  fieldmedic: { desc: 'Field medic with a backpack of medical supplies and a clear medical symbol (a stylized drop, no red cross). The front arm is stretched forward and aims a pistol; a medical injector kit hangs at the belt.', aim: AIM('The pistol') },
  dronedoc: { desc: 'Drone medic with a control gauntlet; the front arm is stretched forward and aims a pistol; a small round medical support drone with two little rotors and a green light hovers above and behind the rear shoulder, clearly separate from the body.', aim: AIM('The pistol') },
  marksman: { desc: 'Marksman in light armor with a hooded cape, a very long precision rifle with a scope shouldered with both hands, eye at the scope.', aim: AIM('The long precision rifle') },
  scout: { desc: 'Hover scout in light armor with small thruster pods on the back and on the boots (floating slightly, toes pointing down, legs relaxed), a light carbine held with both hands.', aim: AIM('The carbine') },
  jetpack: { desc: 'Jetpack hunter flying, a big twin-nozzle jetpack on the back with nozzles pointing down, legs hanging relaxed. Holds a compact shoulder-fired rocket launcher (short tube with a visible rocket tip at the front) on the front shoulder with both hands.', aim: AIM('The rocket launcher') },
  trapper: { desc: 'Trapper bounty hunter with a rope and net harness and trophy tags. The front arm is stretched forward and aims a compact pistol; the rear hand holds a closed jaw trap (a flat armored puck with folded steel jaws) low at the hip.', aim: AIM('The pistol') },
  turret: { desc: 'Combat engineer with a tool harness and welding visor, a heavy wrench in the rear hand. A compact deployable auto-turret on a small tripod stands on the ground IN FRONT of him (to the right), its short barrel pointing horizontally to the right, clearly separate from his body.', aim: 'The turret barrel is horizontal and is the right-most point of the image.' },
  saboteur: { desc: 'Saboteur in slim dark armor with a long coat. The front arm is stretched forward and aims a silenced pistol; the rear hand holds a small jammer device with an antenna and a blue light at chest height.', aim: AIM('The silenced pistol') },
};

// Reihenfolge der Teile im Raster (zeilenweise von oben links). Wird in spiel_build.py gleich verwendet.
export const GRID = ['kopf', 'torso', 'armR', 'armL', 'beinR', 'beinL', 'waffe'];

const factions = {};
for (const f of fs.readdirSync(path.join(HERE, 'factions')).filter((n) => n.endsWith('.json'))) {
  const d = JSON.parse(fs.readFileSync(path.join(HERE, 'factions', f), 'utf8'));
  factions[d.origin] = d;
}
const look = (d) => `FACTION LOOK (${d.name}, ${d.archetyp}): ${d.kern} Shapes: ${d.form} Materials: ${d.material} Colors: main ${d.palette.haupt}, shadow ${d.palette.schatten}, light ${d.palette.licht}, accent ${d.palette.akzent}. Trademark: ${d.merkmal} Typical soldier: ${d.einheit} Avoid: ${d.vermeiden}`;

export function buildJobs(origin) {
  const d = factions[origin];
  if (!d) throw new Error(`unbekannte Fraktion ${origin}`);
  // Anker: die neue Legion-Figur Frontkämpfer (gibt Stil UND Haltung vor), solange es sie nicht gibt die alte (nur Stil)
  const v2 = fs.existsSync(path.join(OUT, 'raw', 'fraktionen', 'terran-vanguard-ganz.png'));
  const refs = [v2 && origin !== 'terran' ? '@fraktionen-anker' : '@@anker/vanguard'];
  // Stilblatt nur, wenn vorhanden (Gilde, Miliz, Syndikat haben noch keins: dann nur Text)
  const sheet = `@@stilblaetter/${d.id}`;
  const hasSheet = fs.existsSync(path.join(OUT, 'raw', `stilblaetter/${d.id}.png`));
  if (hasSheet) refs.push(sheet);
  const jobs = [];
  for (const [id, c] of Object.entries(CLASSES)) {
    const key = `${origin}-${id}`;
    jobs.push({ id: `${key}-ganz`, stage: 1, size: '2K', aspect: '1:1', refs, prompt: `${STYLE} The FIRST attached image shows the target art style, line weight, level of detail and scale: match it exactly (same head size and body height) but do NOT copy its design, colors or faction${v2 && origin !== 'terran' ? '; copy its strict side view and its level, horizontal weapon pose' : ''}. ${hasSheet ? 'The SECOND attached image is a concept sheet of the faction: take shapes, materials, colors and trademarks from its soldier. ' : ''}Draw ONE character: ${c.desc} ${look(d)} The class must stay clearly readable through its gear, the faction must stay clearly readable through its look. ${FLY.has(id) ? POSE_FLY : POSE} ${c.aim} ${CHROMA}` });
  }
  return jobs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const origin = arg('fac');
  const stage = Number(arg('stage', 0));
  const only = arg('only');
  const live = flag('live');
  if (!origin) { console.error(`--fac <${Object.keys(factions).join('|')}>`); process.exit(1); }
  let todo = buildJobs(origin).filter((j) => (!stage || j.stage === stage) && (!only || j.id.includes(only)));
  if (!flag('redo')) todo = todo.filter((j) => !fs.existsSync(path.join(RAW, `${j.id}.png`)));
  const cost = (j) => jobCost({ size: j.size, refs: j.refs.length });
  const planned = todo.reduce((s, j) => s + cost(j), 0);
  const ledgerPath = path.join(OUT, 'ledger.json');
  const ledger = fs.existsSync(ledgerPath) ? JSON.parse(fs.readFileSync(ledgerPath, 'utf8')) : [];
  const budget = checkBudget(ledger, planned, BUDGET);
  console.log(`${todo.length} Bilder, ca. ${planned.toFixed(2)} $ (Listenpreis, ohne Denk-Tokens). Bisher: ${budget.spent.toFixed(2)} $.`);
  for (const j of todo) console.log(`--- ${j.id} (Stufe ${j.stage}, Referenzen: ${j.refs.join(', ')})${live ? '' : `\n${j.prompt}`}`);
  if (!live) { console.log('\nProbelauf. Mit --live --proxy-key wirklich erzeugen.'); process.exit(0); }
  if (!budget.ok) { console.error(`Abbruch: ${budget.reason}`); process.exit(2); }
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!key && !flag('proxy-key')) { console.error('GEMINI_API_KEY fehlt. In der Claude-Umgebung: --proxy-key.'); process.exit(1); }
  const refPath = (r) => (r === '@fraktionen-anker' ? path.join(RAW, 'terran-vanguard-ganz.png') : r.startsWith('@@') ? path.join(OUT, 'raw', `${r.slice(2)}.png`) : path.join(RAW, `${r.slice(1)}.png`));
  const inline = (f) => ({ inline_data: { mime_type: 'image/png', data: fs.readFileSync(f).toString('base64') } });
  fs.mkdirSync(RAW, { recursive: true });
  const run = async (j) => {
    const refs = j.refs.map(refPath);
    const missing = refs.find((f) => !fs.existsSync(f));
    if (missing) { console.error(`${j.id}: Referenz fehlt (${missing}).`); return; }
    const body = { contents: [{ parts: [{ text: j.prompt }, ...refs.map(inline)] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { imageSize: j.size, aspectRatio: j.aspect } } };
    const res = await fetch(`${API_BASE}/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { 'x-goog-api-key': key } : {}) }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    const img = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
    ledger.push({ at: new Date().toISOString(), id: `fraktionen/${j.id}`, size: j.size, usd: res.ok ? cost(j) : 0, ok: !!img, status: res.status, tokens: data?.usageMetadata?.totalTokenCount });
    fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 1));
    if (!img) { console.error(`${j.id}: kein Bild (${res.status}) ${JSON.stringify(data).slice(0, 300)}`); return; }
    fs.writeFileSync(path.join(RAW, `${j.id}.png`), Buffer.from((img.inlineData || img.inline_data).data, 'base64'));
    console.log(`${j.id}: gespeichert`);
  };
  for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(run));
}
