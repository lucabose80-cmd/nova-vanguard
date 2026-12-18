// Klasseneffekte ansehen (Playwright, lokal): erzeugt einen Spielstand mit Trupp einer Fraktion und fotografiert den Kampf.
//   npm run dev -- --port 5199   (anderes Terminal)
//   node tools/hd/fx-probe.mjs <herkunft> <unterklasse,unterklasse,...> <ausgabe.png> (schreibt ausgabe-0.png, -1.png ...) [n Bilder] [url]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { newGame, makeCharacter } from '../../src/game/engine.js';
import { SUBCLASSES } from '../../src/game/data.js';

const [origin = 'xeno', subs = 'shieldbearer,colossus,marksman,jetpack,saboteur', out = '/tmp/fx.png', n = '8', url = 'http://localhost:5199/'] = process.argv.slice(2);
const state = newGame();
const chars = subs.split(',').map((s, i) => makeCharacter(SUBCLASSES[s].classId, 'rare', `T${i}`, { origin, subclassId: s }));
chars.forEach((c) => { c.level = Number(process.env.LEVEL ?? 1); });
state.roster = [state.roster[0], ...chars];
state.team = chars.map((c) => c.id);
if (process.env.VEH) { // z. B. VEH=stomper,transport,walker,scout (erstes = aktiv, Rest = Armee)
  const ids = process.env.VEH.split(',');
  state.vehicles = { owned: Object.fromEntries(ids.map((i) => [i, true])), count: Object.fromEntries(ids.map((i) => [i, 1])), active: ids[0], army: ids.slice(1) };
}
if (process.env.LOC) { const [planet, region] = process.env.LOC.split(':'); state.location = { planet, region, zone: 'z1', zoneIndex: 1 }; } // z. B. LOC=p1:r2 (alte Pixelgrafik)
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.on('console', (m) => m.type() === 'error' && console.log('Konsole', m.text().slice(0, 300)));
page.on('pageerror', (e) => console.log('Seitenfehler', e.message));
await page.addInitScript(([s]) => { const o = JSON.parse(s); o.lastTick = Date.now(); localStorage.setItem('nova-vanguard-save-v1', JSON.stringify(o)); localStorage.setItem('nova-vanguard-cutscenes', 'off'); }, [JSON.stringify(state)]);
await page.goto(url);
await page.waitForTimeout(2500); await page.getByText('Keine Einführungen mehr').click({ timeout: 1500 }).catch(() => {}); await page.screenshot({ path: out.replace('.png', '-start.png') }); await page.waitForSelector('.arena canvas', { timeout: 20000 });
await page.waitForTimeout(3000);
const cv = page.locator('.arena canvas').first();
const shots = [];
for (let i = 0; i < Number(n); i++) { shots.push(await cv.screenshot({ type: 'png' })); await page.waitForTimeout(260); }
shots.forEach((b, i) => fs.writeFileSync(out.replace('.png', `-${i}.png`), b));
await browser.close();
console.log('fertig', out);
