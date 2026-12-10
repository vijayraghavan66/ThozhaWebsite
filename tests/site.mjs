import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const baseURL = process.env.THOZHA_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

try {
  const response = await page.goto(baseURL, { waitUntil: 'networkidle' });
  assert.equal(response?.status(), 200, 'home page should respond successfully');
  await page.getByRole('heading', { name: /a little closer to getting things done/i }).waitFor();
  assert.equal(await page.locator('#hero-canvas').count(), 1, 'interactive hero canvas should be present');
  assert.equal(await page.locator('#capabilities .capability').count(), 3, 'capability list should render all evidence-qualified items');
  assert.match(await page.locator('.product-window').innerText(), /not a live capture/i);

  const makeStage = page.getByRole('button', { name: '02 Make' });
  await makeStage.click();
  assert.equal(await makeStage.getAttribute('aria-pressed'), 'true', 'workflow stage selector should update the 3D scene target');

  await page.getByRole('link', { name: /what it can do/i }).click();
  await page.getByRole('heading', { name: /more than a good conversation/i }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.getByRole('button', { name: /menu/i });
  await menu.click();
  assert.equal(await menu.getAttribute('aria-expanded'), 'true', 'mobile menu should open');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'How it works' }).click();
  assert.equal(await menu.getAttribute('aria-expanded'), 'false', 'mobile menu should close after navigation');
  await page.getByRole('heading', { name: /from “i have an idea” to “here it is”/i }).waitFor();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('link', { name: 'Back to top ↑' }).click();
  await page.getByRole('heading', { name: /a little closer to getting things done/i }).waitFor();
  assert.deepEqual(errors, [], `page should not throw runtime errors: ${errors.join('; ')}`);
  console.log('Site acceptance passed: copy, 3D canvas, mobile navigation, natural anchors, reduced-motion mode.');
} finally {
  await browser.close();
}
