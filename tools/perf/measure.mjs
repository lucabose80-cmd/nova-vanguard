// Messung der Render-Last: node tools/perf/measure.mjs [url] [sekunden]
// Misst Skript-/Task-Zeit und Layout-Arbeit pro Tab bei 4x gedrosselter CPU (Handy-Näherung).
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const secs = Number(process.argv[3] || 8);
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await cdp.send('Performance.enable');
await page.goto(url);
await page.waitForTimeout(1500);
const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
const out = {};
for (const label of ['Kampf', 'Crew', 'Markt', 'Karte']) {
  const tab = page.locator('.tabs .tab', { hasText: label });
  if (await tab.count()) await tab.first().click();
  await page.waitForTimeout(500);
  const a = await metrics();
  await page.waitForTimeout(secs * 1000);
  const b = await metrics();
  const d = (k) => (b[k] - a[k]) / secs;
  out[label] = { 'Skript ms/s': +(d('ScriptDuration') * 1000).toFixed(1), 'Task ms/s': +(d('TaskDuration') * 1000).toFixed(1), 'Layout ms/s': +(d('LayoutDuration') * 1000).toFixed(1), 'Style ms/s': +(d('RecalcStyleDuration') * 1000).toFixed(1) };
}
console.table(out);
await browser.close();
