// Lesbarkeits-/Bedienbarkeitstest der Karten mit Playwright. Nutzung:
//   node tools/readability/check.mjs <save.json> <outdir> [url]
// Misst je Ansicht: überlappende Beschriftungen, zu kleine Tippflächen (<36 px) und zu kleine Schrift (<8 px effektiv).
import { chromium } from 'playwright';
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';

const [save, out, url = 'http://localhost:5173/'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const saveText = save && existsSync(save) ? readFileSync(save, 'utf8') : null;
const DEVICES = [
  { name: 'handy-390', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'se-375', viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'pc-1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
];

// läuft im Browser: Befunde einer Ansicht
function measure() {
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const labels = [...document.querySelectorAll('svg text.sm-name, svg text.sm-sub, svg text.pm-name, svg text.pm-pct, svg .sm-exit text.sm-sub, svg .pg-tag')].filter(vis);
  const rects = labels.map((el) => { const r = el.getBoundingClientRect(); return { el, t: el.textContent.trim(), x0: r.left, x1: r.right, y0: r.top, y1: r.bottom, fs: parseFloat(getComputedStyle(el).fontSize) * (el.ownerSVGElement.getScreenCTM()?.a ?? 1) }; });
  const overlaps = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    if (ox > 2 && oy > 2) overlaps.push(`${a.t} × ${b.t}`);
  }
  // Etikett über Planetenkörper
  const bodies = [...document.querySelectorAll('svg .sm-body')].filter(vis).map((el) => el.getBoundingClientRect());
  const onBody = [];
  for (const a of rects) for (const b of bodies) {
    const ox = Math.min(a.x1, b.right) - Math.max(a.x0, b.left), oy = Math.min(a.y1, b.bottom) - Math.max(a.y0, b.top);
    if (ox > 3 && oy > 3) onBody.push(a.t);
  }
  // Planeten, die sich überdecken
  const planetOverlap = [];
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const a = bodies[i], b = bodies[j];
    const d = Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2);
    if (d < (a.width + b.width) / 2 - 1) planetOverlap.push(Math.round(d));
  }
  const touch = matchMedia('(pointer: coarse)').matches;
  const small = !touch ? [] : [...document.querySelectorAll('.warmap button, nav.tabs button, .rm-info button, svg g.sm-planet > circle[fill="transparent"], svg .pm-label rect, svg .pg-mark circle.pg-mark-bg')].filter(vis).map((el) => { const r = el.getBoundingClientRect(); return { n: (el.textContent || el.className.baseVal || el.tagName).trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => Math.min(x.w, x.h) < 36);
  const tiny = rects.filter((r) => r.fs < 8).map((r) => `${r.t} (${r.fs.toFixed(1)}px)`);
  return { labels: rects.length, overlaps, onBody, planetOverlap, small, tiny, scrollX: document.documentElement.scrollWidth > innerWidth + 2 };
}

const report = [];
const browser = await chromium.launch();
const only = process.env.DEV?.split(',');
const sysOnly = process.env.SYS?.split(',').map(Number);
for (const dev of DEVICES.filter((d) => !only || only.includes(d.name))) {
  const ctx = await browser.newContext({ viewport: dev.viewport, isMobile: dev.isMobile, hasTouch: dev.hasTouch, deviceScaleFactor: dev.deviceScaleFactor });
  const page = await ctx.newPage();
  await page.addInitScript(([s]) => { if (s) { const o = JSON.parse(s); o.lastTick = Date.now(); localStorage.setItem('nova-vanguard-save-v1', JSON.stringify(o)); } localStorage.setItem('nova-vanguard-cutscenes', 'off'); }, [saveText]);
  page.on('pageerror', (e) => report.push(`## ${dev.name}: Seitenfehler ${e.message}`));
  await page.goto(url);
  await page.waitForTimeout(1500);
  await page.locator('.modal-backdrop .btn').first().click({ timeout: 1500 }).catch(() => {});
  await page.locator('.guide-off').click({ timeout: 1500 }).catch(() => {});
  for (let k = 0; k < 3; k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
  const shot = async (name) => {
    const m = await page.evaluate(measure);
    await page.screenshot({ path: `${out}/${dev.name}-${name}.png` });
    const bad = m.overlaps.length + m.onBody.length + m.planetOverlap.length + m.small.length + m.tiny.length + (m.scrollX ? 1 : 0);
    report.push(`- ${bad ? '❌' : '✅'} ${dev.name} ${name}: ${m.labels} Etiketten${m.overlaps.length ? `, Überlappung: ${[...new Set(m.overlaps)].slice(0, 6).join('; ')}` : ''}${m.onBody.length ? `, Text auf Planet: ${[...new Set(m.onBody)].join(', ')}` : ''}${m.planetOverlap.length ? `, Planeten überdeckt: ${m.planetOverlap.length}` : ''}${m.small.length ? `, kleine Tippflächen: ${m.small.slice(0, 5).map((x) => `${x.n} ${x.w}x${x.h}`).join('; ')}` : ''}${m.tiny.length ? `, Schrift zu klein: ${m.tiny.slice(0, 4).join('; ')}` : ''}${m.scrollX ? ', Quer-Scrollen' : ''}`);
  };
  const clickText = async (txt) => { const l = page.getByRole('button', { name: txt }).first(); if (await l.count()) { await l.click(); await page.waitForTimeout(400); return true; } return false; };
  await clickText(/Karte/);
  await page.waitForTimeout(500);
  await shot('karte-start');
  if (await clickText(/✦ (?!Galaxien)/)) {
    await shot('galaxie');
    const sysCount = await page.locator('svg.sm-svg g.sm-planet').count();
    for (let i = 0; i < sysCount; i++) {
      if (sysOnly && !sysOnly.includes(i)) continue;
      await clickText(/✦ (?!Galaxien)/);
      await page.locator('svg.sm-svg g.sm-planet').nth(i).dispatchEvent('click');
      await page.waitForTimeout(200);
      if (await clickText(/System öffnen/)) {
        await page.waitForTimeout(300);
        await shot(`system-${i}`);
        // jeden Planeten einmal antippen (Auswahl wechselt die Etiketten)
        const n = await page.locator('svg.sm-svg g.sm-planet').count();
        for (const k of [0, Math.floor(n / 2), n - 1]) {
          if (k < 0 || k >= n) continue;
          await page.locator('svg.sm-svg g.sm-planet').nth(k).dispatchEvent('click');
          await page.waitForTimeout(150);
          await shot(`system-${i}-sel${k}`);
        }
      }
    }
    // Planetenansicht des aktuellen Planeten
    await page.getByRole('button', { name: /☀/ }).first().click().catch(() => {});
    if (await clickText(/Planet öffnen|Weltkarte öffnen/)) { await page.waitForTimeout(500); await shot('planet'); if (await clickText(/Gebietskarte öffnen/)) { await page.waitForTimeout(500); await shot('gebiet'); } }
  }
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/bericht.md`, report.join('\n') + '\n');
console.log(report.join('\n'));
