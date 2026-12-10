import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:4173';
const ARTIFACT_DIR = path.resolve('artifacts/independent');
const CHAPTER_IDS = Array.from({ length: 9 }, (_, index) => `chapter-${String(index).padStart(2, '0')}`);

function collectPageErrors(page, errors, label) {
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`[${label}] console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`[${label}] pageerror: ${error.message}`));
}

async function screenshot(page, name) {
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, name),
    fullPage: false,
    animations: 'disabled',
  });
}

async function main() {
  await mkdir(ARTIFACT_DIR, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const errors = [];
  const failures = [];
  const check = async (name, fn) => {
    try {
      await fn();
      console.log(`PASS ${name}`);
    } catch (error) {
      failures.push(`${name}: ${error?.stack || error}`);
      console.error(`FAIL ${name}: ${error?.message || error}`);
    }
  };

  try {
    const desktop = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    collectPageErrors(desktop, errors, 'desktop');
    await desktop.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await desktop.locator('h1').first().waitFor({ state: 'visible' });

    await check('hero h1 is visible and has content', async () => {
      const heading = desktop.locator('h1').first();
      assert.ok((await heading.innerText()).trim().length > 0, 'hero h1 should contain text');
      assert.ok(await heading.isVisible(), 'hero h1 should be visible');
    });

    await check('all nine chapter sections exist', async () => {
      for (const id of CHAPTER_IDS) {
        const section = desktop.locator(`#${id}`);
        assert.equal(await section.count(), 1, `expected exactly one #${id}`);
        assert.ok(await section.evaluate((element) => element.tagName.toLowerCase() === 'section'), `#${id} should be a section`);
      }
    });

    await check('persistent world canvas remains the same through native scrolling', async () => {
      const world = desktop.locator('#world');
      assert.equal(await world.count(), 1, 'expected a single #world canvas');
      assert.equal(await world.evaluate((element) => element.tagName.toLowerCase()), 'canvas', '#world should be a canvas');
      const before = await world.evaluate((element) => ({
        node: element,
        width: element.width,
        height: element.height,
        connected: element.isConnected,
      }));
      assert.ok(before.width > 0 && before.height > 0, 'canvas should have a non-zero drawing buffer');

      const scrollTarget = desktop.locator('#chapter-04');
      await scrollTarget.scrollIntoViewIfNeeded();
      await desktop.waitForFunction(() => window.scrollY > 0, { timeout: 5000 });
      const after = await world.evaluate((element) => ({
        node: element,
        width: element.width,
        height: element.height,
        connected: element.isConnected,
      }));
      assert.ok(after.connected, '#world should remain attached after scrolling');
      assert.strictEqual(after.node, before.node, '#world should retain the same DOM node while scrolling');
      assert.equal(after.width, before.width, 'canvas buffer width should remain stable');
      assert.equal(after.height, before.height, 'canvas buffer height should remain stable');
      assert.ok(await scrollTarget.isVisible(), 'native scroll should reveal chapter 04');
    });

    await screenshot(desktop, 'desktop-chapter-04.png');

    await check('mobile viewport supports touch scrolling', async () => {
      const mobile = await browser.newPage({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      collectPageErrors(mobile, errors, 'mobile');
      await mobile.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      const mobileH1 = mobile.locator('h1').first();
      await mobileH1.waitFor({ state: 'visible' });
      assert.ok(await mobileH1.isVisible(), 'hero heading should be visible on mobile');
      assert.ok(await mobile.evaluate(() => 'ontouchstart' in window), 'mobile context should expose touch input');
      const startY = await mobile.evaluate(() => window.scrollY);
      const box = await mobile.locator('#chapter-03').boundingBox();
      assert.ok(box, '#chapter-03 should have a layout box on mobile');
      await mobile.touchscreen.tap(Math.min(300, box.x + box.width / 2), Math.min(650, box.y + box.height / 2));
      await mobile.evaluate(() => window.scrollBy({ top: Math.round(window.innerHeight * 0.7), behavior: 'instant' }));
      await mobile.waitForFunction((previousY) => window.scrollY > previousY, startY, { timeout: 5000 });
      await screenshot(mobile, 'mobile-touched-scroll.png');
      await mobile.close();
    });

    await check('reduced-motion preference is honored by the page context', async () => {
      const reduced = await browser.newPage({
        viewport: { width: 1280, height: 800 },
        reducedMotion: 'reduce',
      });
      collectPageErrors(reduced, errors, 'reduced-motion');
      await reduced.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      assert.equal(await reduced.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
      assert.ok(await reduced.locator('h1').first().isVisible(), 'hero heading should remain visible with reduced motion');
      await screenshot(reduced, 'reduced-motion-hero.png');
      await reduced.close();
    });

    await check('graphics=off provides a readable non-graphics page', async () => {
      const offUrl = new URL(BASE_URL);
      offUrl.searchParams.set('graphics', 'off');
      const noGraphics = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      collectPageErrors(noGraphics, errors, 'graphics-off');
      await noGraphics.goto(offUrl.toString(), { waitUntil: 'domcontentloaded' });
      await noGraphics.locator('h1').first().waitFor({ state: 'visible' });
      assert.ok((await noGraphics.locator('h1').first().innerText()).trim().length > 0, 'hero text should remain available');
      const canvas = noGraphics.locator('#world');
      if (await canvas.count()) {
        const style = await canvas.evaluate((element) => ({
          display: getComputedStyle(element).display,
          visibility: getComputedStyle(element).visibility,
          opacity: Number(getComputedStyle(element).opacity),
          rect: element.getBoundingClientRect().toJSON(),
        }));
        const visuallyAbsent = style.display === 'none' || style.visibility === 'hidden' || style.opacity === 0 || style.rect.width === 0 || style.rect.height === 0;
        const visuallyCovered = await canvas.evaluate((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          if (!width || !height) return true;
          const center = document.elementFromPoint(x + width / 2, y + height / 2);
          return center !== element && !element.contains(center);
        });
        assert.ok(visuallyAbsent || visuallyCovered, '#world should be visually disabled when graphics=off');
      }
      assert.ok(await noGraphics.locator('#chapter-00').count(), 'chapter content should remain available when graphics are off');
      await screenshot(noGraphics, 'graphics-off-hero.png');
      await noGraphics.close();
    });

    await check('all expected chapter anchors can be reached by native scroll', async () => {
      for (const id of CHAPTER_IDS) {
        const section = desktop.locator(`#${id}`);
        await section.scrollIntoViewIfNeeded();
        assert.ok(await section.isVisible(), `#${id} should be visible after native scroll`);
      }
      await screenshot(desktop, 'desktop-chapter-08.png');
    });
  } finally {
    await browser.close();
  }

  if (errors.length) {
    console.error('\nBrowser console errors:');
    for (const error of errors) console.error(`- ${error}`);
    failures.push(`${errors.length} browser console/page error(s)`);
  }

  if (failures.length) {
    console.error(`\n${failures.length} smoke review check(s) failed.`);
    process.exitCode = 1;
  } else {
    console.log(`\nIndependent browser smoke review passed. Screenshots: ${ARTIFACT_DIR}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
