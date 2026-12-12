// Captures every chapter/step + perf stats with real Chrome (GPU) via Playwright.
// Usage: node scripts/capture.mjs [outDir] [--mobile] [--url=http://127.0.0.1:5190/]
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'evidence/shots';
const mobile = process.argv.includes('--mobile');
const url = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://127.0.0.1:5190/').slice(6);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', headless: process.env.HEADED ? false : true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1600, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 60000 });
await page.click('#silent').catch(() => {});
const gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
const report = { url, mobile, gpu, chapters: [], errors };
const n = await page.evaluate(() => window.__cine.chapters);
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean).map(Number);
for (let c = 0; c < n; c++) {
  if (only.length && !only.includes(c + 1)) continue;
  await page.evaluate((c) => window.__cine.jump(c), c);
  await page.waitForFunction(() => window.__cine.ready, null, { timeout: 60000 }).catch(() => {});
  const steps = await page.evaluate(() => window.__cine.steps);
  for (let s = 0; s < steps; s++) {
    if (s > 0) await page.evaluate(() => window.__cine.advance(1));
    await page.evaluate(() => window.__cine.demo?.());
    await page.waitForTimeout(s === 0 ? 3600 : 2600);
    await page.evaluate(() => window.__cine.perfReset());
    await page.waitForTimeout(1500);
    const perf = await page.evaluate(() => window.__cine.perf());
    const f = `${out}/ch${String(c + 1).padStart(2, '0')}_s${s}.png`;
    await page.screenshot({ path: f });
    report.chapters.push({ chapter: c + 1, step: s, file: f, ...perf });
    console.log(f, JSON.stringify(perf));
  }
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
console.log('GPU', gpu, 'errors', errors.length, errors.slice(0, 5));
await browser.close();
