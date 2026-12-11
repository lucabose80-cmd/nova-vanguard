// Sucht in der Karte eine Ansicht mit Basis-/HQ-Sprite und macht Bilder (Globus, optional gedreht): node hq-shot.mjs <save> <prefix>
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [save, prefix] = process.argv.slice(2);
const s = readFileSync(save, 'utf8');
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const p = await c.newPage();
await p.addInitScript(([s]) => { const o = JSON.parse(s); o.lastTick = Date.now(); localStorage.setItem('nova-vanguard-save-v1', JSON.stringify(o)); localStorage.setItem('nova-vanguard-cutscenes', 'off'); }, [s]);
await p.goto('http://localhost:5173/'); await p.waitForTimeout(1500);
await p.locator('.guide-off').click({ timeout: 1000 }).catch(() => {});
for (let k = 0; k < 3; k++) await p.keyboard.press('Escape');
await p.getByRole('button', { name: /Karte/ }).first().click(); await p.waitForTimeout(400);
const crumb = (re) => p.getByRole('button', { name: re }).first();
await crumb(/✦ (?!Galaxien)/).click(); await p.waitForTimeout(300);
const nsys = await p.locator('svg.sm-svg g.sm-planet').count();
let n = 0;
for (let i = 0; i < nsys && n < 3; i++) {
  await crumb(/✦ (?!Galaxien)/).click().catch(() => {});
  await p.locator('svg.sm-svg g.sm-planet').nth(i).dispatchEvent('click');
  await p.getByRole('button', { name: /System öffnen/ }).click().catch(() => {});
  await p.waitForTimeout(300);
  const np = await p.locator('svg.sm-svg g.sm-planet').count();
  for (let k = 0; k < np && n < 3; k++) {
    await p.locator('svg.sm-svg g.sm-planet').nth(k).dispatchEvent('click');
    const open = p.getByRole('button', { name: /Planet öffnen|Weltkarte öffnen/ });
    if (!(await open.count())) continue;
    await open.click(); await p.waitForTimeout(500);
    if (await p.locator('svg.pg-svg g.pg-mark image').count()) {
      const svg = p.locator('svg.pg-svg');
      await svg.screenshot({ path: `${prefix}-globus-${n}.png` });
      // drehen, damit der Rand sichtbar wird
      const bb = await svg.boundingBox();
      await p.mouse.move(bb.x + bb.width * 0.5, bb.y + bb.height * 0.5);
      await p.mouse.down(); await p.mouse.move(bb.x + bb.width * 0.5 - 90, bb.y + bb.height * 0.5, { steps: 6 }); await p.mouse.up();
      await p.waitForTimeout(300);
      await svg.screenshot({ path: `${prefix}-globus-${n}-gedreht.png` });
      n++;
    }
    await crumb(/☀/).click().catch(() => {});
  }
}
console.log('Bilder', n);
await b.close();
