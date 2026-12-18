// Effekt-Galerie (lokal): Szene mit Figuren und Effekten Bild für Bild fotografieren.
//   npm run dev -- --port 5199; node tools/hd/fx-gallery.mjs <fig,fig> <Feuerbilder,z.B. 2> <Anzahl Bilder> <Ausgabe-Präfix> [Schritt s] [Treffer-Bild] [guardian]
//   Figuren-IDs wie in figuren.json (z. B. xeno-marksman). Danach z. B. mit Pillow zu einer Tafel zusammensetzen.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [figs, fire, frames, outp, step='0.06', hit='0', guardian=''] = process.argv.slice(2);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 800, height: 448 } });
p.on('console', m => m.type()==='error' && console.log('ERR', m.text()));
p.on('pageerror', e => console.log('PERR', e.message));
await p.goto('http://localhost:5199/tools/hd/fx-gallery.html'); await p.evaluate(() => window.ready);
const urls = await p.evaluate(([f, fi, n, s, h, g]) => window.run(f.split(','), fi.split(',').map(Number), Number(n), Number(s), { hit: Number(h), guardian: !!g }), [figs, fire, frames, step, hit, guardian]);
urls.forEach((u, i) => fs.writeFileSync(`${outp}-${i}.jpg`, Buffer.from(u.split(',')[1], 'base64')));
await b.close();
