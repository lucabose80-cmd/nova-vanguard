// Erzeugt Bilder über die Gemini API. Standard ist ein Probelauf: zeigt Prompts und Kosten, ruft nichts auf.
//
//   node tools/imagegen/generate.mjs --style <name> --group crew --limit 5          (Probelauf)
//   GEMINI_API_KEY=... node tools/imagegen/generate.mjs --style <name> --group crew --limit 5 --live
//
// Sicherungen: ohne --live kein Netzaufruf; ohne freigegebenen Stil nur die Gruppe "probe";
// Ausgabenbremse je Lauf und gesamt (config.mjs BUDGET, Protokoll out/ledger.json).
// Ergebnisse: out/raw/<job-id>.png. Danach slice.py (zerschneiden, freistellen, WebP) und approve.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, API_BASE, BUDGET } from './config.mjs';
import { buildJobs, buildPrompt, buildFactionPrompt, jobCost, checkBudget } from './plan-lib.mjs';
import { gameData, loadFactions } from './game-data.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const flag = (n) => process.argv.includes(`--${n}`);

const styleName = arg('style');
const group = arg('group');
const only = arg('only');
const limit = Number(arg('limit', 5));
const live = flag('live');
const redo = flag('redo');

if (!styleName) { console.error('Bitte --style <name> angeben (Ordner unter tools/imagegen/styles/).'); process.exit(1); }
const styleDir = path.join(HERE, 'styles', styleName);
const style = JSON.parse(fs.readFileSync(path.join(styleDir, 'style.json'), 'utf8'));

let jobs = buildJobs(gameData());
if (group) jobs = jobs.filter((j) => j.group === group);
if (only) jobs = jobs.filter((j) => j.id.includes(only));
// Ohne freigegebenen Stil nur Stilproben dieses Stils und Fraktions-Stilblätter.
if (!style.freigegeben) jobs = jobs.filter((j) => j.group === 'stilblatt' || (j.group === 'probe' && j.id.includes(`stil${style.probeNr}-`)));
if (!redo) jobs = jobs.filter((j) => !fs.existsSync(path.join(OUT, 'raw', `${j.id}.png`)));
jobs = jobs.slice(0, limit);
if (!jobs.length) { console.log('Nichts zu tun (Filter, fehlende Freigabe oder schon erzeugt; --redo erzwingt neu).'); process.exit(0); }

const planned = jobs.reduce((s, j) => s + jobCost(j), 0);
const ledgerPath = path.join(OUT, 'ledger.json');
const ledger = fs.existsSync(ledgerPath) ? JSON.parse(fs.readFileSync(ledgerPath, 'utf8')) : [];
const budget = checkBudget(ledger, planned, BUDGET);
console.log(`${jobs.length} Bilder, ca. ${planned.toFixed(2)} $. Bisher ausgegeben: ${budget.spent.toFixed(2)} $ von ${BUDGET.totalUsd} $.`);

const factions = Object.fromEntries(loadFactions().map((f) => [f.id, f]));
const promptOf = (j) => (j.faction ? buildFactionPrompt(style, factions[j.faction]) : buildPrompt(style, j, style.zusatz?.[j.group]));
const refFiles = (style.referenzen || []).map((f) => path.join(styleDir, f)).filter((f) => fs.existsSync(f));
for (const j of jobs) {
  console.log(`\n--- ${j.id} (${j.size}, ${j.grid.join('x')}, ${jobCost(j).toFixed(3)} $)`);
  if (!live) console.log(promptOf(j));
}
if (!live) { console.log('\nProbelauf. Mit --live wirklich erzeugen.'); process.exit(0); }
if (!budget.ok) { console.error(`Abbruch: ${budget.reason}`); process.exit(2); }
const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
// --proxy-key: der Schlüssel wird unterwegs eingesetzt (Claude-Umgebung mit hinterlegtem Zugang), daher keinen Header senden.
if (!key && !flag('proxy-key')) { console.error('GEMINI_API_KEY fehlt (nur als Umgebungsvariable, nie ins Repo). In der Claude-Umgebung: --proxy-key.'); process.exit(1); }

const inline = (f) => ({ inline_data: { mime_type: f.endsWith('.png') ? 'image/png' : 'image/jpeg', data: fs.readFileSync(f).toString('base64') } });
fs.mkdirSync(path.join(OUT, 'raw'), { recursive: true });
for (const j of jobs) {
  const refs = refFiles.slice(0, j.refs);
  const body = {
    contents: [{ parts: [{ text: promptOf(j) }, ...refs.map(inline)] }],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { imageSize: j.size, aspectRatio: j.faction ? '1:1' : j.id.startsWith('planet/') && j.grid[0] === 1 ? '2:1' : (j.size === '2K' && !j.chroma ? '16:9' : '1:1') } },
  };
  const res = await fetch(`${API_BASE}/models/${MODEL}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { 'x-goog-api-key': key } : {}) }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  const img = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
  const usd = res.ok ? jobCost({ ...j, refs: refs.length }) : 0;
  ledger.push({ at: new Date().toISOString(), id: j.id, size: j.size, usd, ok: !!img, status: res.status });
  fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 1));
  if (!img) { console.error(`${j.id}: kein Bild (${res.status}) ${JSON.stringify(data).slice(0, 300)}`); continue; }
  const file = path.join(OUT, 'raw', `${j.id}.png`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from((img.inlineData || img.inline_data).data, 'base64'));
  console.log(`${j.id}: gespeichert`);
}
