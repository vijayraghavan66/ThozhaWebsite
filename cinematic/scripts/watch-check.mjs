// Verifies Watch Experience mode advances on its own and that manual input hands control back.
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'msedge', args: ['--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto('http://127.0.0.1:5190/'); await p.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 60000 });
await p.click('#silent');
await p.click('#watch');
const s0 = await p.evaluate(() => [__cine.cur, __cine.step]);
await p.waitForTimeout(25000);
const s1 = await p.evaluate(() => [__cine.cur, __cine.step, __watch.on]);
await p.mouse.move(800, 450); await p.mouse.wheel(0, 120); await p.waitForTimeout(300);
const s2 = await p.evaluate(() => __watch.on);
await p.keyboard.press('w'); const s3 = await p.evaluate(() => __watch.on);
console.log(JSON.stringify({ start: s0, after25s: s1, watchAfterWheel: s2, watchAfterW: s3, perf: await p.evaluate(() => __cine.perf()), errs }));
await b.close();
