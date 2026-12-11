// Erzeugt späte Bot-Spielstände (optimizer) als JSON für den Lesbarkeitstest: node tools/readability/mksave.mjs <stunden> <out>
import { writeFileSync } from 'node:fs';
import * as G from '../../src/game/engine.js';
import { BOTS } from '../playtest/bots.js';
import { runOne } from '../playtest/sim.js';
import { restore } from '../playtest/rng.js';
const hours = Number(process.argv[2] ?? 72);
const run = runOne(BOTS.optimizer, 1, { hours, dt: 0.5 });
restore();
const s = { ...run.finalState, lastTick: Date.now() };
writeFileSync(process.argv[3] ?? `/tmp/save-${hours}.json`, G.serialize(s));
console.log('ok', hours, run.finalState.location);
