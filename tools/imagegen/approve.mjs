// Gibt geprüfte Teile frei: kopiert out/review/<job-id>/ nach public/art/<job-id>/ und trägt sie in
// public/art/manifest.json ein. Nur was hier freigegeben wird, kommt ins Spiel.
//   node tools/imagegen/approve.mjs crew/vanguard-terran [weitere IDs ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REVIEW = path.join(HERE, 'out', 'review');
const ART = path.join(HERE, '..', '..', 'public', 'art');
const ids = process.argv.slice(2);
if (!ids.length) { console.error('Job-IDs angeben, z. B. crew/vanguard-terran'); process.exit(1); }

const manPath = path.join(ART, 'manifest.json');
const manifest = fs.existsSync(manPath) ? JSON.parse(fs.readFileSync(manPath, 'utf8')) : {};
for (const id of ids) {
  const src = path.join(REVIEW, id);
  if (!fs.existsSync(src)) { console.error(`${id}: nicht im Prüfordner`); continue; }
  const dst = path.join(ART, id);
  fs.mkdirSync(dst, { recursive: true });
  const parts = fs.readdirSync(src).filter((f) => f.endsWith('.webp'));
  for (const f of parts) fs.copyFileSync(path.join(src, f), path.join(dst, f));
  manifest[id] = { parts: parts.map((f) => f.replace(/\.webp$/, '')), at: new Date().toISOString().slice(0, 10) };
  console.log(`${id}: ${parts.length} Teile freigegeben`);
}
fs.mkdirSync(ART, { recursive: true });
fs.writeFileSync(manPath, JSON.stringify(manifest, null, 1) + '\n');
