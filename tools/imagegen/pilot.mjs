// Grafik-Pilot (Rostwüste / Absturzstelle bis Varok): erzeugt die Bilder für den Vergleich
// alt (Pixel-Rig) / A (KI-Einzelteile am Rig) / B (KI-Sprite-Frames).
//
//   node tools/imagegen/pilot.mjs                         Probelauf: Prompts und Kosten, kein Aufruf
//   NODE_USE_ENV_PROXY=1 node tools/imagegen/pilot.mjs --live --proxy-key [--stage 1|2] [--only id]
//
// Stufe 1: Hintergrund, ganze Figuren, Schiff (Stil-Referenz: Fraktions-Stilblatt aus dem Projektordner).
// Stufe 2: Teile-Bögen (A) und Sprite-Bögen (B), jeweils mit der ganzen Figur aus Stufe 1 als Referenz,
// damit Gesicht, Rüstung und Farben gleich bleiben. Stufe 3: dieselben Bögen in anderen Stilen (hand/, pixel/). Bremse und Protokoll wie generate.mjs (out/ledger.json).
// Ergebnisse: out/raw/pilot/<id>.png. Weiterverarbeitung: tools/imagegen/pilot_build.py.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, API_BASE, BUDGET } from './config.mjs';
import { jobCost, checkBudget } from './plan-lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const RAW = path.join(OUT, 'raw', 'pilot');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const flag = (n) => process.argv.includes(`--${n}`);
// Stilblätter liegen im Projektordner (Owner mag sie), Pfad per IMAGEGEN_STYLESHEETS überschreibbar.
const SHEETS = process.env.IMAGEGEN_STYLESHEETS || '/mnt/project-files/nova-vanguard/stilblaetter';

const STYLE = 'Original science-fiction 2D game art in the exact rendering style of the attached reference sheet: clean dark ink outlines, painterly cel shading with soft gradients, gritty worn military look, high detail but readable silhouette. Key light from the upper left, cool blue rim light from the right.';
const CHROMA = 'Perfectly flat solid magenta background (#FF00FF) everywhere around the subject, no ground, no cast shadow, no floor, no text, no labels, no frame.';
const POSE = 'Full body, side view turned three-quarters, standing in a relaxed combat-ready stance, feet apart, arms held slightly away from the body so that the arms, the legs and the weapon overlap the torso as little as possible (the image will be cut apart for 2D cut-out animation). Whole figure visible with margin on all sides.';

const CHARS = {
  bollwerk: { ref: 'legion.jpg', face: 'right', desc: 'A Legion shield bearer: heavy black plate armor with red light strips, tall pointed helmet with a red visor slit, carries a large rectangular energy tower shield with a glowing red generator core on the front (left) arm and a compact heavy pistol in the rear hand.',
    attack: 'shield slam: raises the tower shield, plants it into the ground, red energy flares from the generator, then returns' },
  koloss: { ref: 'legion.jpg', face: 'right', desc: 'A Legion colossus: an enormous, very broad heavy trooper in thick black slab armor with red light strips and a small red visor slit, carries a massive slab shield with a glowing red emitter on the front arm and a short heavy cannon in the rear hand.',
    attack: 'heavy stomp and shield push forward, cannon recoil' },
  fallensteller: { ref: 'legion.jpg', face: 'right', desc: 'A Legion trapper: lighter black armor with red strips, hooded helmet with a red visor slit, utility belt with traps, holds a folded round mechanical jaw trap (disc with teeth and a red blinking light) in the rear hand, carbine slung on the back.',
    attack: 'trap throw: winds up the arm behind the head, throws the disc trap forward in an arc, follow-through' },
  varok: { ref: 'piraten.jpg', face: 'left', desc: 'Warlord Varok, the boss of a scavenger raider gang: huge brute in rusty patched power armor with yellow-black hazard stripes, spiked shoulder plates, painted toothy grin on the chest plate, gas mask, tattered red banner on the back, a heavy rotary chaingun as his right arm and a big armored fist.',
    attack: 'chaingun burst: braces his stance, spins up and fires the chaingun with strong recoil, muzzle flashes' },
};

const jobs = [];
// Stufe 1
jobs.push({ id: 'bg-rostwueste', stage: 1, size: '2K', aspect: '16:9', refs: ['piraten.jpg'],
  prompt: `${STYLE} Wide side-view battlefield background for a 2D side-scrolling idle game, no characters, no text. Location: "Rust Desert, crash site" on an alien desert planet: rust-red and ochre sand dunes, scattered scrap metal and the burning, half-buried wreck of a large crashed spaceship in the middle distance, rock mesas far behind, hazy dusty sky with a pale sun high on the upper left and a faint ringed moon. The ground is a flat, open, walkable sand plane covering the lower third of the image (characters will stand on it), only small debris at the edges. Atmospheric perspective, warm dusty palette, cinematic.` });
for (const [id, c] of Object.entries(CHARS)) {
  jobs.push({ id: `${id}-ganz`, stage: 1, size: '2K', aspect: '1:1', refs: [c.ref],
    prompt: `${STYLE} ${c.desc} ${POSE} The character faces ${c.face}. ${CHROMA}` });
}
jobs.push({ id: 'schiff-ganz', stage: 1, size: '2K', aspect: '16:9', refs: ['legion.jpg'],
  prompt: `${STYLE} A Legion drop ship (troop lander): angular black armored hull shaped like a dagger, red light strips, the faction emblem (stylized trident in a circle) on the side, two large swivelling engine nacelles underneath glowing deep red, a side troop door, a chin turret. Pure side view, nose pointing right, slightly from below. ${CHROMA}` });

// Stufe 2: Teile (A) und Sprite-Frames (B) je Figur
const PARTS = 'Create a cut-out animation parts sheet of EXACTLY this character (same design, colors, proportions, scale and facing as the attached image): the character disassembled into separate pieces, laid out with wide magenta gaps so that no piece touches another. Pieces: head with helmet; torso with pelvis (and back gear); front arm complete with hand; rear arm complete with hand; front leg complete with boot; rear leg complete with boot; the weapon; the carried item (shield or trap or banner) if any. Draw every piece complete, including the areas that were hidden behind other pieces, with rounded, slightly overlapping joint ends (shoulder, hip, neck). Every piece keeps the same orientation as in the reference, nothing rotated. Same lighting.';
for (const [id, c] of Object.entries(CHARS)) {
  jobs.push({ id: `${id}-teile`, stage: 2, size: '2K', aspect: '1:1', refs: [`@${id}-ganz`],
    prompt: `${STYLE} ${PARTS} ${CHROMA}` });
  jobs.push({ id: `${id}-frames`, stage: 2, size: '2K', aspect: '16:9', refs: [`@${id}-ganz`],
    prompt: `${STYLE} Sprite animation sheet of EXACTLY this character (same design, colors, proportions and facing as the attached image), 4 columns x 2 rows of equal cells, the character at the same scale and the same position in every cell, feet on the same baseline. Row 1: idle breathing loop, 4 frames with subtle chest and shoulder movement. Row 2: attack, 4 frames: ${c.attack}. No grid lines, no numbers. ${CHROMA}` });
}
jobs.push({ id: 'schiff-teile', stage: 2, size: '2K', aspect: '16:9', refs: ['@schiff-ganz'],
  prompt: `${STYLE} Cut-out animation parts sheet of EXACTLY this drop ship (same design, colors, scale and facing): separate pieces with wide magenta gaps, no piece touching another: the main hull without engines; the front engine nacelle; the rear engine nacelle; the chin turret; the side troop door. Draw hidden areas complete. Same orientation, same lighting. ${CHROMA}` });
jobs.push({ id: 'schiff-frames', stage: 2, size: '2K', aspect: '16:9', refs: ['@schiff-ganz'],
  prompt: `${STYLE} Sprite animation sheet of EXACTLY this drop ship, 4 columns x 2 rows of equal cells, same scale and position in every cell. Row 1: flying loop, 4 frames with flickering red engine exhaust and slight hull bob. Row 2: landing, 4 frames: engines swivel downward, thrust blast, troop door opens. No grid lines, no numbers. ${CHROMA}` });

// Stufe 3: Umzeichnen in andere Stile (Owner 2026-12-16: „weniger nach KI aussehen“ und „hochwertige Pixel-Art“).
// Bild-zu-Bild mit dem Bogen aus Stufe 1/2 als Vorlage, Lage und Größe der Teile bleiben gleich,
// damit dieselben Gelenke (src/pilot/rigs.js) passen.
const KEEP = 'Redraw the attached image in a different art style. Keep everything else exactly identical: the same pieces, the same positions and sizes on the canvas, the same silhouettes, poses and proportions, the same color scheme, the same composition. Where the attached image has a flat magenta (#FF00FF) background, keep it perfectly flat pure magenta with no texture.';
const RESTYLE = {
  hand: 'New style: hand-inked 2D game illustration like a printed graphic novel: confident black ink lines with clearly varying line weight, large solid shadow shapes, flat color fills with at most two hard-edged shadow tones, muted limited palette, no gradients, no airbrush, no glossy or wet highlights, no glow, far less tiny surface detail (no micro scratches, fewer rivets and panel lines), deliberately simplified shapes. It must look drawn by a human illustrator, not rendered.',
  pixel: 'New style: high-quality hand-crafted pixel art by a professional pixel artist for a modern 2D game: a clearly visible uniform pixel grid where every art pixel is a square block of about 8x8 image pixels, crisp hard pixel edges, no anti-aliasing, no blur, no gradients, a limited palette of about 24 colors with hue-shifted shading ramps, clean readable pixel clusters, 1-pixel dark selective outlines, no noise and no dithering on large areas.',
};
for (const [set, style] of Object.entries(RESTYLE)) {
  jobs.push({ id: `${set}/bg-rostwueste`, stage: 3, size: '2K', aspect: '16:9', refs: ['@bg-rostwueste'], prompt: `${KEEP} ${style}`.replace(' Where the attached image has a flat magenta (#FF00FF) background, keep it perfectly flat pure magenta with no texture.', '') });
  for (const id of ['bollwerk', 'koloss', 'fallensteller', 'varok']) jobs.push({ id: `${set}/${id}-teile`, stage: 3, size: '2K', aspect: '1:1', refs: [`@${id}-teile`], prompt: `${KEEP} ${style}` });
  jobs.push({ id: `${set}/schiff-teile`, stage: 3, size: '2K', aspect: '16:9', refs: ['@schiff-teile'], prompt: `${KEEP} ${style}` });
}

// Stufe 4: komplett neu gezeichnet, ohne Vorlage (Owner 2026-12-16: „nicht so KI-generiert“, Pixel-Art „nicht nur Filter“).
// Je Stil: Wüste, 4 ganze Figuren, danach deren Teile-Bögen, Weltraum-Hintergrund und ein Schiffsbogen für die Raumschiff-Ansicht.
const FRESH = {
  h2: 'Hand-drawn 2D game art made by a human illustrator for an indie game: brush-and-ink linework with confident, slightly uneven line weight, flat gouache-like color fills with at most two hard-edged shadow tones, limited muted palette (about 8 colors per subject plus one accent), simplified chunky shapes with a strong readable silhouette, very little surface detail. No gradients, no glossy or metallic highlights, no glow, no airbrush, no photo texture, no hyper detail, nothing that looks rendered or AI-generated.',
  p2: 'Native pixel art drawn pixel by pixel for a 16-bit style game, shown enlarged with nearest-neighbor so every art pixel is a perfect square block of exactly 16x16 image pixels on a strict grid. Limited palette of 16 colors with hue-shifted shading ramps, 1-pixel dark outline, chunky readable shapes, deliberate pixel clusters, no anti-aliasing, no gradients, no blur, no details smaller than one pixel block, no dithering noise.',
};
const SIZE_NOTE = { h2: '', p2: ' The character is about 64 art pixels tall.' };
const SHIPS = 'Four separate spaceships, one in each quadrant of the image with wide magenta gaps, pure side view, all at a similar scale: top-left a small black Legion escort gunship with red light strips facing right; top-right a large black Legion cruiser, long dagger-shaped hull, red engine glow, facing right; bottom-left a rusty scavenger raider gunship with yellow-black hazard stripes and a painted toothy grin, facing left; bottom-right a scavenger station built into a small asteroid with cranes, containers and red banners.';
for (const [set, style] of Object.entries(FRESH)) {
  jobs.push({ id: `${set}/bg-rostwueste`, stage: 4, size: '2K', aspect: '16:9', refs: [], prompt: `${style} Wide side-view battlefield background for a 2D side-scrolling game, no characters, no text: a rust-red alien desert with dunes, scattered scrap and the half-buried wreck of a crashed spaceship in the middle distance with some smoke, rock mesas behind, dusty sky with a pale sun upper left. The lower third is a flat, open sand plane where characters will stand.${set === 'p2' ? ' The whole image is about 320x180 art pixels.' : ''}` });
  jobs.push({ id: `${set}/bg-weltraum`, stage: 4, size: '2K', aspect: '16:9', refs: [], prompt: `${style} Wide space background for a 2D side-view space battle, no ships, no text: deep blue-black space with sparse stars, a soft nebula band, a large rust-colored desert planet in the lower left with a thin atmosphere rim, a small moon upper right.${set === 'p2' ? ' The whole image is about 320x180 art pixels.' : ''}` });
  for (const [id, c] of Object.entries(CHARS)) {
    jobs.push({ id: `${set}/${id}-ganz`, stage: 4, size: '2K', aspect: '1:1', refs: [], prompt: `${style} ${c.desc} ${POSE} The character faces ${c.face}.${SIZE_NOTE[set]} ${CHROMA}` });
    jobs.push({ id: `${set}/${id}-teile`, stage: 5, size: '2K', aspect: '1:1', refs: [`@${set}/${id}-ganz`], prompt: `${style} ${PARTS} Keep exactly the same art style and${set === 'p2' ? ' the same pixel block size' : ' line weight'} as the attached image. ${CHROMA}` });
  }
  jobs.push({ id: `${set}/schiffe`, stage: 4, size: '2K', aspect: '16:9', refs: [], prompt: `${style} ${SHIPS}${set === 'p2' ? ' Each ship is about 60 to 90 art pixels long.' : ''} ${CHROMA}` });
}

// ---- Ablauf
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
for (const j of todo) console.log(`--- ${j.id} (Stufe ${j.stage}, ${j.size} ${j.aspect}, Referenzen: ${j.refs.join(', ')})${live ? '' : `\n${j.prompt}`}`);
if (!live) { console.log('\nProbelauf. Mit --live --proxy-key wirklich erzeugen.'); process.exit(0); }
if (!budget.ok) { console.error(`Abbruch: ${budget.reason}`); process.exit(2); }
const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
if (!key && !flag('proxy-key')) { console.error('GEMINI_API_KEY fehlt. In der Claude-Umgebung: --proxy-key.'); process.exit(1); }

const refPath = (r) => (r.startsWith('@') ? path.join(RAW, `${r.slice(1)}.png`) : path.join(SHEETS, r));
const inline = (f) => ({ inline_data: { mime_type: f.endsWith('.png') ? 'image/png' : 'image/jpeg', data: fs.readFileSync(f).toString('base64') } });
fs.mkdirSync(RAW, { recursive: true });

async function run(j) {
  const refs = j.refs.map(refPath);
  const missing = refs.find((f) => !fs.existsSync(f));
  if (missing) { console.error(`${j.id}: Referenz fehlt (${missing}), erst Stufe 1.`); return; }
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
  ledger.push({ at: new Date().toISOString(), id: `pilot/${j.id}`, size: j.size, usd: res.ok ? cost(j) : 0, ok: !!img, status: res.status, tokens: usage?.totalTokenCount });
  fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 1));
  if (!img) { console.error(`${j.id}: kein Bild (${res.status}) ${JSON.stringify(data).slice(0, 300)}`); return; }
  fs.mkdirSync(path.dirname(path.join(RAW, `${j.id}.png`)), { recursive: true });
  fs.writeFileSync(path.join(RAW, `${j.id}.png`), Buffer.from((img.inlineData || img.inline_data).data, 'base64'));
  console.log(`${j.id}: gespeichert (${usage?.totalTokenCount ?? '?'} Tokens)`);
}
// Wenige gleichzeitig, damit die Bremse greifbar bleibt.
for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(run));
