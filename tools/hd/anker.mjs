// Ankerpunkt-Tafel (lokal): npm run dev -- --port 5199; node tools/hd/anker.mjs <ausgabe.png> [id,id,...] [spalten]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = '/tmp/anker.png', ids = '', cols = '8'] = process.argv.slice(2);
const b = await chromium.launch(); const p = await b.newPage();
p.on('pageerror', (e) => console.log('PERR', e.message));
await p.goto('http://localhost:5199/tools/hd/anker.html'); await p.waitForTimeout(1500); await p.evaluate(() => window.ready);
const u = await p.evaluate(([i, c]) => window.sheet(i ? i.split(',') : [], Number(c)), [ids, cols]);
fs.writeFileSync(out, Buffer.from(u.split(',')[1], 'base64'));
await b.close();
