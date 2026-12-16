// Gibt die Prompts der Fraktions-Stilblätter aus, zum Einfügen in Google AI Studio oder zum Prüfen.
// Kostet nichts. node tools/imagegen/stilblatt.mjs [--style stil2] [fraktion-id]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFactionPrompt, NEUTRAL_STYLE } from './plan-lib.mjs';
import { loadFactions } from './game-data.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const i = process.argv.indexOf('--style');
const style = i < 0 ? NEUTRAL_STYLE : JSON.parse(fs.readFileSync(path.join(HERE, 'styles', process.argv[i + 1], 'style.json'), 'utf8'));
const only = process.argv.slice(2).find((a, k, all) => !a.startsWith('--') && all[k - 1] !== '--style');
for (const f of loadFactions().filter((x) => !only || x.id === only)) {
  console.log(`\n===== ${f.name} (stilblatt/${f.id}, 2K, 1:1) =====\n`);
  console.log(buildFactionPrompt(style, f));
}
