// Layout gate: no overlap between #cap, #rail (gutter), #captions, #ui at any chapter/step; header never wraps.
// Usage: node scripts/layout-check.mjs [outDir] [--url=http://127.0.0.1:5197/] [--shots]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'evidence/layout';
const url = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://127.0.0.1:5197/').slice(6);
const shots = process.argv.includes('--shots'); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const sizes = [[1920, 1080], [1280, 720], [1024, 768], [390, 844]];
const errors = [], bad = [];
for (const [w, h] of sizes) {
  const mobile = w < 500;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${w}: ${e}`)); page.on('console', (m) => m.type() === 'error' && errors.push(`${w}: ${m.text()}`));
  await page.goto(url); await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 60000 });
  await page.click('#silent');
  await page.waitForFunction(() => window.__cine, null, { timeout: 30000 });
  const n = await page.evaluate(() => __cine.chapters);
  for (let c = 0; c < n; c++) {
   for (let attempt = 0; attempt < 4; attempt++) { try {
    await page.evaluate((c) => __cine.jump(c), c);
    await page.waitForFunction(() => __cine.ready, null, { timeout: 60000 }).catch(() => {});
    const steps = await page.evaluate(() => __cine.steps);
    for (let s = 0; s < steps; s++) {
      if (s) await page.evaluate(() => __cine.advance(1));
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const cap = document.getElementById('captions'); cap.hidden = false; cap.innerHTML = '<b>Owner · sample voice</b><br>Open the project and run the tests, then tell me what failed and why please.';
        const box = (sel) => { const e = document.querySelector(sel); if (!e || e.offsetParent === null && getComputedStyle(e).position !== 'fixed') return null; const b = e.getBoundingClientRect(); return b.width && b.height ? { l: b.left, t: b.top, r: b.right, b: b.bottom } : null; };
        const o = { cap: box('#cap'), rail: box('#rail'), captions: box('#captions'), ui: box('#ui') };
        const hdr = document.querySelector('.hdr'); const kids = [...hdr.querySelectorAll('.ctl>*,.mark')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
        const hdrOk = hdr.getBoundingClientRect().height < 80 && kids.every((k) => Math.abs((k.top + k.bottom) / 2 - (kids[0].top + kids[0].bottom) / 2) < 30) && hdr.scrollWidth <= innerWidth + 1;
        const names = Object.keys(o).filter((k) => o[k]); const ov = [];
        for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) { const a = o[names[i]], b = o[names[j]]; if (a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) ov.push(names[i] + '/' + names[j]); }
        const inView = names.every((k) => o[k].l >= -1 && o[k].r <= innerWidth + 1 && o[k].b <= innerHeight + 1 && o[k].t >= -1);
        return { pos: document.getElementById('cap').dataset.pos, ov, hdrOk, inView, cap: o.cap, ui: o.ui };
      });
      if (r.ov.length || !r.hdrOk || !r.inView) { bad.push({ w, c: c + 1, s, ...r }); }
      if (shots && (s === 0 || c % 3 === 0)) await page.screenshot({ path: `${out}/${w}_ch${String(c + 1).padStart(2, '0')}_s${s}.png` });
    }
    break; } catch (e) { if (!/context was destroyed|navigation/.test(String(e))) throw e; await page.waitForLoadState('load'); await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 60000 }); await page.click('#silent').catch(() => {}); } }
  }
  await ctx.close();
}
console.log(JSON.stringify({ bad, errors: errors.filter((e) => !/deprecated/.test(e)) }, null, 1));
await browser.close();
