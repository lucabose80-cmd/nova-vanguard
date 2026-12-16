// Browser-Rauchtest (Playwright, lokal): läuft durch alle Tabs, Fenster und Gebiete und schlägt an bei
// Seitenfehlern, Konsolenfehlern, Ersatzanzeigen (.safe-fallback) und ausgefallenen Kampfszenen (.scene-dead).
//   npm run dev -- --port 5199   (in einem anderen Terminal)
//   node tools/smoke/smoke.mjs [save.json] [url]
// Umgebungsvariablen: DEV=handy-390,pc-1440 (Geräte), ZONES=1,10,20, QUICK=1 (nur ein Gebiet je Gerät).
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';
import { WORLD } from '../../src/game/data.js';

const [savePath, url = 'http://localhost:5199/'] = process.argv.slice(2);
const baseSave = savePath && existsSync(savePath) ? JSON.parse(readFileSync(savePath, 'utf8')) : null;
const DEVICES = [
  { name: 'handy-390', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  { name: 'pc-1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
].filter((d) => !process.env.DEV || process.env.DEV.split(',').includes(d.name));
const ZONES = (process.env.ZONES ?? '1,20').split(',').map(Number);
const SKIP_BTN = /löschen|zurücksetzen|reset|abmelden|neu laden|export|import|spielstand|kaufen|verlassen|aufgeben|opfern|verkaufen|entlassen|test-modus/i;

const problems = [];
const browser = await chromium.launch();
let checks = 0;

for (const dev of DEVICES) {
  const ctx = await browser.newContext({ viewport: dev.viewport, isMobile: dev.isMobile, hasTouch: dev.hasTouch, deviceScaleFactor: dev.deviceScaleFactor });
  const page = await ctx.newPage();
  let where = 'start';
  const note = (kind, msg) => { const t = `${dev.name} @ ${where}: ${kind}: ${String(msg).split('\n')[0].slice(0, 220)}`; if (!problems.includes(t)) { problems.push(t); console.log('❌', t); } };
  page.on('pageerror', (e) => note('Seitenfehler', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|firestore|firebase|ingest\.|favicon/i.test(m.text())) note('Konsolenfehler', m.text()); });

  const load = async (save) => {
    await page.addInitScript(([s]) => {
      if (s) { const o = JSON.parse(s); o.lastTick = Date.now(); localStorage.setItem('nova-vanguard-save-v1', JSON.stringify(o)); }
      localStorage.setItem('nova-vanguard-cutscenes', 'off');
    }, [save ? JSON.stringify(save) : null]);
  };
  const settle = async (ms = 800) => {
    await page.waitForTimeout(ms);
    checks++;
    if (await page.locator('.safe-fallback').count()) note('Ersatzanzeige', await page.locator('.safe-fallback').first().innerText());
    if (await page.locator('.scene-dead').count()) note('Kampfszene ausgefallen', where);
  };
  const dismiss = async () => {
    await page.locator('.modal-backdrop .btn').first().click({ timeout: 800 }).catch(() => {});
    await page.locator('.guide-off').click({ timeout: 800 }).catch(() => {});
    for (let k = 0; k < 2; k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); }
  };

  // --- A: Gebiete und Zonen (Szenen, Gegner, Bosse) ---
  await page.goto('about:blank');
  const regions = WORLD.flatMap((p) => p.regions.map((r) => [p.id, r.id]));
  for (const [pid, rid] of process.env.QUICK ? regions.slice(0, 1) : regions) {
    for (const z of ZONES) {
      const s = baseSave ? structuredClone(baseSave) : null;
      if (!s) continue;
      s.location = { planet: pid, region: rid, zone: `z${z}`, zoneIndex: z };
      const p2 = await ctx.newPage();
      p2.on('pageerror', (e) => note('Seitenfehler', e.message));
      p2.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|firestore|firebase|ingest\.|favicon/i.test(m.text())) note('Konsolenfehler', m.text()); });
      await p2.addInitScript(([t]) => { const o = JSON.parse(t); o.lastTick = Date.now(); localStorage.setItem('nova-vanguard-save-v1', JSON.stringify(o)); localStorage.setItem('nova-vanguard-cutscenes', 'off'); }, [JSON.stringify(s)]);
      where = `Gebiet ${pid}/${rid} Zone ${z}`;
      await p2.goto(url);
      await p2.waitForTimeout(1200);
      checks++;
      if (await p2.locator('.scene-dead').count()) note('Kampfszene ausgefallen', where);
      if (await p2.locator('.safe-fallback').count()) note('Ersatzanzeige', where);
      await p2.close();
    }
  }

  // --- B: Tabs und alle Knöpfe darin ---
  await load(baseSave);
  where = 'Tabs';
  await page.goto(url);
  await page.waitForTimeout(1500);
  await dismiss();
  const tabs = await page.locator('nav.tabs button').count();
  for (let i = 0; i < tabs; i++) {
    const tab = page.locator('nav.tabs button').nth(i);
    const label = (await tab.innerText()).replace(/\s+/g, ' ').trim();
    where = `Tab ${label}`;
    await tab.click().catch(() => {});
    await settle(500);
    const btns = page.locator('.panel-scroll button:visible, .battle-col button:visible');
    const n = Math.min(await btns.count(), 40);
    for (let b = 0; b < n; b++) {
      const el = btns.nth(b);
      const txt = ((await el.innerText().catch(() => '')) || (await el.getAttribute('aria-label').catch(() => '')) || '').replace(/\s+/g, ' ').trim();
      if (SKIP_BTN.test(txt)) continue;
      where = `Tab ${label} > ${txt.slice(0, 30) || `Knopf ${b}`}`;
      await el.click({ timeout: 1500, trial: false }).catch(() => {});
      await settle(250);
      await dismiss();
      if (!(await page.locator('nav.tabs').count())) { where += ' (Seite verlassen?)'; note('Tab-Leiste weg', where); break; }
    }
  }
  await ctx.close();
}
await browser.close();
console.log(`${checks} Prüfungen, ${problems.length} Befunde`);
for (const p of [...new Set(problems)]) console.log('❌', p);
process.exit(problems.length ? 1 : 0);
