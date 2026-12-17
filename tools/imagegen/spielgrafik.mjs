// Spielgrafik im Stil „Handgezeichnet neu“ (Owner-Entscheid 2026-12-16), Etappe 1: Rostwüste im echten Spiel.
// Erzeugt je Figur ein ganzes Bild (Stufe 1) und einen Teile-Bogen (Stufe 2) für die Teile-Animation.
//
//   node tools/imagegen/spielgrafik.mjs                          Probelauf: Prompts und Kosten
//   NODE_USE_ENV_PROXY=1 node tools/imagegen/spielgrafik.mjs --live --proxy-key --stage 1|2 [--only id]
//
// Stil-Anker: die Pilot-Figuren aus pilot.mjs Stufe 4 (out/raw/pilot/h2/*-ganz.png) als Referenz, damit
// Linienstärke, Farben und Maßstab über alle Figuren gleich bleiben. Bremse und Protokoll wie generate.mjs.
// Ergebnisse: out/raw/spiel/<id>-ganz.png, <id>-teile.png. Weiter: tools/imagegen/pilot_build.py --spiel.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, API_BASE, BUDGET } from './config.mjs';
import { jobCost, checkBudget } from './plan-lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const RAW = path.join(OUT, 'raw', 'spiel');
const PILOT = path.join(OUT, 'raw', 'pilot');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const flag = (n) => process.argv.includes(`--${n}`);

export const STYLE = 'Hand-drawn 2D game art made by a human illustrator for an indie game: brush-and-ink linework with confident, slightly uneven line weight, flat gouache-like color fills with at most two hard-edged shadow tones, limited muted palette (about 8 colors per subject plus one accent), simplified chunky shapes with a strong readable silhouette, very little surface detail. No gradients, no glossy or metallic highlights, no glow, no airbrush, no photo texture, no hyper detail, nothing that looks rendered or AI-generated.';
const CHROMA = 'Perfectly flat solid magenta background (#FF00FF) everywhere around the subject, no ground, no cast shadow, no floor, no text, no labels, no frame.';
const POSE = 'Full body, side view turned three-quarters, standing in a relaxed combat-ready stance, feet apart, arms held slightly away from the body so that the arms, the legs and the weapon overlap the torso as little as possible (the image will be cut apart for 2D cut-out animation). Whole figure visible with margin on all sides.';
const MATCH = 'Match the attached reference character exactly in art style, line weight, coloring, level of detail and scale (same head size and body height), but draw a different character as described.';
const LEGION = 'A soldier of the Legion, a disciplined dictatorship army: black plate armor with red light strips, pointed helmet with a red visor slit.';
const RAIDER = 'A member of a rusty scavenger raider gang: patched scrap armor, yellow-black hazard stripes, rags and spikes, painted toothy grins.';

// extra: zusätzliches Teil, das sich eigenständig bewegt (wird geworfen, aufgestellt, fliegt).
export const FIGS = {
  vanguard: { ref: 'bollwerk', face: 'right', desc: `${LEGION} Vanguard assault trooper, medium armor, holds a compact assault rifle with both hands at the hip.` },
  grenadier: { ref: 'bollwerk', face: 'right', extra: 'granate', extraDesc: 'a single round red-banded grenade', desc: `${LEGION} Grenadier with a bandolier of grenades, a stubby drum grenade launcher in the front hand and a round red-banded grenade in the rear hand.` },
  fieldmedic: { ref: 'fallensteller', face: 'right', extra: 'medkit', extraDesc: 'the medical injector kit', desc: `${LEGION} Field medic with a white armband with a red cross-free medical symbol (a stylized drop), backpack with medical supplies, a pistol in the front hand and a medical injector kit in the rear hand.` },
  dronedoc: { ref: 'fallensteller', face: 'right', extra: 'drohne', extraDesc: 'the small hovering medical drone (round body, two small rotors, green light)', desc: `${LEGION} Drone medic with a control gauntlet on the rear arm and a pistol in the front hand; a small round medical support drone with two little rotors and a green light hovers above the rear shoulder.` },
  marksman: { ref: 'fallensteller', face: 'right', desc: `${LEGION} Marksman with a long hooded cape over light armor, holds a very long precision rifle with a scope across the body.` },
  scout: { ref: 'fallensteller', face: 'right', desc: `${LEGION} Hover scout in light armor with small thruster pods on the back and on the boots (floating slightly, toes pointing down), a light carbine in the front hand.` },
  jetpack: { ref: 'bollwerk', face: 'right', desc: `${LEGION} Jetpack hunter with a big twin-nozzle jetpack on the back, a short flamer shotgun in the front hand.` },
  turret: { ref: 'koloss', face: 'right', extra: 'geschuetz', extraDesc: 'the deployable auto-turret on a small tripod', desc: `${LEGION} Combat engineer with a tool harness and welding visor, a heavy wrench in the front hand; a compact deployable auto-turret on a small tripod stands next to him.` },
  saboteur: { ref: 'fallensteller', face: 'right', extra: 'sender', extraDesc: 'the jammer device (small box with antenna and blue light)', desc: `${LEGION} Saboteur in slim dark armor with a long coat, a silenced pistol in the front hand and a small jammer device with an antenna and a blue light in the rear hand.` },
  scrapbot: { ref: 'varok', face: 'left', desc: 'A crude scrap robot built by scavengers from junk: rusty barrel torso, one red camera eye, mismatched arms ending in big claws, two stubby legs, yellow-black hazard paint.' },
  scrapGunner: { ref: 'varok', face: 'left', desc: 'A scavenger scrap robot gunner: rusty boxy body on two legs, a single red camera eye, a welded-on twin machine gun as the front arm, a claw as the rear arm, hazard stripes.' },
  raiderGrunt: { ref: 'varok', face: 'left', desc: `${RAIDER} Raider foot soldier with a gas mask, a big cleaver in the front hand and a rusty pistol in the rear hand.` },
  raiderHeavy: { ref: 'varok', face: 'left', desc: `${RAIDER} Heavy raider, very bulky, riveted scrap plates, a welding mask, a flamethrower with a fuel tank on the back.` },
};

const PARTS = (extra) => `Create a cut-out animation parts sheet of EXACTLY this character (same design, colors, proportions, scale and facing as the attached image): the character disassembled into separate pieces, laid out with wide magenta gaps so that no piece touches another. Pieces: head with helmet; torso with pelvis (and back gear); front arm complete with hand; rear arm complete with hand; front leg complete with boot; rear leg complete with boot; the weapon${extra ? `; ${extra}` : ''}. Draw every piece complete, including the areas that were hidden behind other pieces, with rounded, slightly overlapping joint ends (shoulder, hip, neck). Every piece keeps the same orientation as in the reference, nothing rotated. Same lighting. Keep exactly the same art style and line weight as the attached image.`;

const jobs = [];
for (const [id, c] of Object.entries(FIGS)) {
  jobs.push({ id: `${id}-ganz`, stage: 1, size: '2K', aspect: '1:1', refs: [`pilot:h2/${c.ref}-ganz`], prompt: `${STYLE} ${MATCH} ${c.desc} ${POSE} The character faces ${c.face}. ${CHROMA}` });
  // Stufe 3 (nur bei Bedarf, --only): ganze Figur aus genau diesen Teilen zusammensetzen, wenn der Teile-Bogen
  // nicht zum ganzen Bild aus Stufe 1 passt (spiel_build.py sucht die Teile dann in <id>-ganz2.png).
  jobs.push({ id: `${id}-ganz2`, stage: 3, size: '2K', aspect: '1:1', refs: [`@${id}-teile`], prompt: `${STYLE} Assemble EXACTLY these separate pieces into the complete standing character, like putting a cut-out puppet together: use every piece unchanged in design, size, colors and line weight, only move and rotate the pieces into place (head on the neck, arms at the shoulders, legs at the hips, weapon in the hand). Do not redraw or redesign anything. ${POSE} The character faces ${c.face}. ${CHROMA}` });
  jobs.push({ id: `${id}-teile`, stage: 2, size: '2K', aspect: '1:1', refs: [`@${id}-ganz`], prompt: `${STYLE} ${PARTS(c.extraDesc)} ${CHROMA}` });
}

// Falle des Fallenstellers (Owner: die alte Scheibe sah schlecht aus): drei Zustände nebeneinander, Seitenansicht.
jobs.push({ id: 'falle', stage: 4, size: '2K', aspect: '16:9', refs: ['pilot:h2/fallensteller-ganz'], prompt: `${STYLE} Match the attached image in art style, line weight and coloring. Three separate drawings of the same compact high-tech jaw trap of the Legion, side view, in a row with wide magenta gaps, all at the same scale: left: folded closed for carrying and throwing (a flat black armored puck with folded steel jaws on top and a red blinking light); middle: deployed open on the ground, two big curved serrated steel jaws spread wide apart like an open mouth, small anchor spikes, red light glowing; right: snapped shut, jaws clamped together, sparks. Black metal with red accents, readable chunky shapes. ${CHROMA}` });

// Pilot-Koloss: Teile-Bogen passt nicht zum ganzen Bild, daher aus den Teilen neu zusammensetzen (liegt bei den Pilotbildern).
jobs.push({ id: '../pilot/h2/koloss-ganz2', stage: 3, size: '2K', aspect: '1:1', refs: ['pilot:h2/koloss-teile'], prompt: jobs.find((j) => j.id === 'vanguard-ganz2').prompt.replace('faces right', 'faces right') });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stage = Number(arg('stage', 0));
  const only = arg('only');
  const live = flag('live');
  let todo = jobs.filter((j) => (!stage || j.stage === stage) && (!only || j.id.includes(only)));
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

  const refPath = (r) => (r.startsWith('@') ? path.join(RAW, `${r.slice(1)}.png`) : path.join(PILOT, `${r.replace('pilot:', '')}.png`));
  const inline = (f) => ({ inline_data: { mime_type: 'image/png', data: fs.readFileSync(f).toString('base64') } });
  fs.mkdirSync(RAW, { recursive: true });

  const run = async (j) => {
    const refs = j.refs.map(refPath);
    const missing = refs.find((f) => !fs.existsSync(f));
    if (missing) { console.error(`${j.id}: Referenz fehlt (${missing}).`); return; }
    const body = {
      contents: [{ parts: [{ text: j.prompt }, ...refs.map(inline)] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { imageSize: j.size, aspectRatio: j.aspect } },
    };
    const res = await fetch(`${API_BASE}/models/${MODEL}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { 'x-goog-api-key': key } : {}) }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    const img = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
    const usage = data?.usageMetadata;
    ledger.push({ at: new Date().toISOString(), id: `spiel/${j.id}`, size: j.size, usd: res.ok ? cost(j) : 0, ok: !!img, status: res.status, tokens: usage?.totalTokenCount });
    fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 1));
    if (!img) { console.error(`${j.id}: kein Bild (${res.status}) ${JSON.stringify(data).slice(0, 300)}`); return; }
    fs.writeFileSync(path.join(RAW, `${j.id}.png`), Buffer.from((img.inlineData || img.inline_data).data, 'base64'));
    console.log(`${j.id}: gespeichert (${usage?.totalTokenCount ?? '?'} Tokens)`);
  };
  for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(run));
}
