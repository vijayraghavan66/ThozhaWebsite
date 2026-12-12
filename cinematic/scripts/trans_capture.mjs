import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const pairs = (process.argv[3] || '1,2,3,4,5,6,7,8,9,10,11,12,13,14').split(',').map(Number);
const rev = process.argv.includes('--rev');
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errors = []; page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:5196/#silent', { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 });
await page.click('#silent').catch(() => {});
for (const p of pairs) { // pair p = chapter p -> p+1 (1-based)
  const a = rev ? p : p - 1, b = rev ? p - 1 : p;
  await page.evaluate((a) => window.__cine.jump(a), a); await page.waitForTimeout(2500);
  await page.evaluate((b) => window.__cine.go(b), b);
  for (const f of [0.2, 0.4, 0.55, 0.75]) { await page.evaluate((f) => (window.__cine.hold = f), f); await page.waitForTimeout(450); await page.screenshot({ path: `${out}/${rev ? 'r' : 'p'}${String(p).padStart(2, '0')}_${Math.round(f * 100)}.png` }); }
  await page.evaluate(() => (window.__cine.hold = null));
  await page.waitForTimeout(1800);
}
console.log('errors', errors.length, errors.slice(0, 5)); await browser.close();
