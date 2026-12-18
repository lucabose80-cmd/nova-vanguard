// Schaukasten prüfen (lokal): npm run dev -- --port 5199; node tools/hd/galerie-probe.mjs <reiter> <fraktion> <zeile2> <ausgabe.png>
//   reiter: Mit Truppe | Effekte; fraktion: Kurzname wie im Schaukasten; zeile2: Fahrzeug- oder Klassenname
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [tab = 'Mit Truppe', fac = '', row2 = '', out = '/tmp/galerie.png', wait = '2500'] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
p.on('pageerror', (e) => console.log('Seitenfehler', e.message));
await p.goto('http://localhost:5199/galerie.html'); await p.waitForTimeout(1500);
await p.locator('#tabs button', { hasText: tab }).first().click();
if (fac) await p.locator('#opts button', { hasText: fac }).first().click();
if (row2) await p.locator('#opts2 button', { hasText: row2 }).first().click();
await p.waitForTimeout(Number(wait));
await p.locator('#sc').screenshot({ path: out });
await b.close();
