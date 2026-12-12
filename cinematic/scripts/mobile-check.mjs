import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const url = process.env.THOZHA_URL || 'http://127.0.0.1:5190/';
const output = 'evidence/final-check';
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const report = { errors: [], chapters: [] };
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', e => report.errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
  await page.goto(url);
  await page.locator('#silent').click();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
  assert.equal(await page.locator('#quality').textContent(), 'Quality: light');
  for (let i = 0; i < 15; i++) {
    await page.locator('#rail button').nth(i).click();
    await page.waitForFunction(i => __cine.cur === i && __cine.ready, i);
    await page.waitForTimeout(160);
    const chapter = await page.evaluate(() => {
      const bounds = document.querySelector('#cap').getBoundingClientRect();
      const nav = document.querySelector('#rail').getBoundingClientRect();
      const header = document.querySelector('header').getBoundingClientRect();
      return { title: document.querySelector('h1').textContent, current: document.querySelector('[aria-current=step]').getAttribute('aria-label'), captionFits: bounds.left >= 0 && bounds.right <= innerWidth && bounds.bottom <= nav.top && bounds.top >= header.bottom };
    });
    assert.ok(chapter.title && chapter.captionFits, JSON.stringify(chapter));
    report.chapters.push(chapter);
    await page.screenshot({ path: `${output}/mobile-${String(i + 1).padStart(2, '0')}.png` });
  }
  await page.keyboard.press('Home');
  await page.waitForFunction(() => __cine.cur === 0);
  const before = await page.evaluate(() => [__cine.cur, __cine.step]);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(([c, s]) => __cine.cur > c || __cine.step > s, before);
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(([c, s]) => __cine.cur === c && __cine.step === s, before);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 190, y: 300 }] });
  await page.waitForTimeout(60);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 190, y: 200 }] });
  await page.waitForTimeout(60);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(() => __cine.cur > 0 || __cine.step > 0);
  report.touch = true;
  assert.deepEqual(report.errors, []);
  const fallback = await browser.newPage();
  await fallback.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type.includes('webgl') ? null : get.call(this, type, ...args); }; });
  await fallback.goto(url);
  await fallback.locator('#transcript').waitFor({ state: 'visible' });
  assert.equal(await fallback.locator('#transcript li').count(), 15);
  report.fallback = true;
} finally {
  writeFileSync(`${output}/mobile-report.json`, JSON.stringify(report, null, 2));
  await browser.close();
}
