// Browser acceptance + visual capture. Usage: node tests/site.mjs [url]
// Writes screenshots, an ordered scroll frame sequence and results.json to docs/evidence/.
import { chromium } from "playwright";
import fs from "node:fs";

const url = process.argv[2] || "http://127.0.0.1:4300/";
const out = "docs/evidence";
fs.mkdirSync(`${out}/frames`, { recursive: true });
const results = []; const ok = (name, pass, info = "") => { results.push({ name, pass, info }); console.log(pass ? "PASS" : "FAIL", name, info); };

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const t0 = Date.now();
await page.goto(url);
await page.waitForSelector(".loader.done", { state: "attached", timeout: 30000 });
ok("loads", true, `${Date.now() - t0} ms to ready`);
await page.mouse.move(720, 450);
await page.waitForTimeout(2500);

// Section stills, reached by real wheel input.
const ids = ["top", "intro", "features", "showcase", "how", "close"];
for (let i = 0; i < ids.length; i++) {
  if (i) for (let k = 0; k < 11; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(40); }
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${out}/desktop-${i}-${ids[i]}.jpg`, quality: 88 });
}
const p = await page.evaluate(() => window.__thozha.progress());
ok("reaches closing section by wheel", p > 4.6, `progress ${p.toFixed(2)}`);

// Big flick must not teleport the camera: camera should still be moving 400 ms later.
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(2500);
await page.mouse.wheel(0, 3000);
const camA = await page.evaluate(() => window.__thozha.stage().cam.position.toArray());
await page.waitForTimeout(400);
const camB = await page.evaluate(() => window.__thozha.stage().cam.position.toArray());
const d = Math.hypot(...camA.map((v, i) => v - camB[i]));
ok("large flick eases camera (no snap)", d > 0.05, `moved ${d.toFixed(2)} after 400 ms`);

// Gentle scroll produces visible camera change.
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(3000);
const g0 = await page.evaluate(() => window.__thozha.stage().cam.position.toArray());
for (let k = 0; k < 4; k++) { await page.mouse.wheel(0, 30); await page.waitForTimeout(60); }
await page.waitForTimeout(800);
const g1 = await page.evaluate(() => window.__thozha.stage().cam.position.toArray());
ok("gentle scroll moves camera", Math.hypot(...g0.map((v, i) => v - g1[i])) > 0.02);

// Pointer dent on the glass: sweep across form, press, release, recover.
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(3000);
for (let x = 560; x < 880; x += 16) { await page.mouse.move(x, 430); await page.waitForTimeout(16); }
const dentMove = await page.evaluate(() => window.__thozha.stage().dent);
await page.mouse.move(720, 430); await page.mouse.down(); await page.waitForTimeout(500);
const dentPress = await page.evaluate(() => window.__thozha.stage().dent);
await page.screenshot({ path: `${out}/interaction-press.jpg`, quality: 88 });
await page.mouse.up(); await page.mouse.move(80, 860); await page.waitForTimeout(2000);
const dentRest = await page.evaluate(() => window.__thozha.stage().dent);
ok("pointer dents glass", dentMove > 0.1, dentMove.toFixed(3));
ok("press deepens dent", dentPress > dentMove, dentPress.toFixed(3));
ok("release recovers", Math.abs(dentRest) < 0.02, dentRest.toFixed(4));

// Approval illustration.
await page.evaluate(() => document.getElementById("showcase").scrollIntoView()); await page.waitForTimeout(2500);
await page.click('[data-a="yes"]');
ok("approval allow updates", (await page.textContent(".d-out")).includes("576"));
await page.click('[data-a="no"]');
ok("approval decline updates", (await page.textContent(".d-out")).includes("Declined"));
await page.click("#sound");
ok("sound opt-in toggles", (await page.getAttribute("#sound", "aria-pressed")) === "true");

// Frame timing during continuous scroll + pointer motion.
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(1500);
await page.evaluate(() => { window.__ft = []; let l = performance.now(); const f = (t) => { window.__ft.push(t - l); l = t; if (window.__ft.length < 900) requestAnimationFrame(f); }; requestAnimationFrame(f); });
let fi = 0;
for (let k = 0; k < 70; k++) {
  await page.mouse.wheel(0, 60); await page.mouse.move(500 + Math.sin(k / 5) * 300, 450 + Math.cos(k / 4) * 150);
  await page.waitForTimeout(110);
  if (k % 2 === 0) await page.screenshot({ path: `${out}/frames/${String(fi++).padStart(3, "0")}.jpg`, quality: 70 });
}
await page.waitForTimeout(2000);
const ft = (await page.evaluate(() => window.__ft)).slice(5).sort((a, b) => a - b);
const q = (x) => ft[Math.floor(ft.length * x)].toFixed(1);
const perf = { samples: ft.length, median: q(0.5), p95: q(0.95), p99: q(0.99), over33: ft.filter((v) => v > 33.4).length, note: "Includes screenshot stalls every 2nd step." };
ok("frame timing recorded", true, JSON.stringify(perf));

// Mobile + reduced motion.
const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
await m.goto(url); await m.waitForSelector(".loader.done", { state: "attached", timeout: 30000 }); await m.waitForTimeout(1500);
await m.screenshot({ path: `${out}/mobile-0.jpg`, quality: 85 });
await m.evaluate(() => document.getElementById("showcase").scrollIntoView()); await m.waitForTimeout(1500);
await m.screenshot({ path: `${out}/mobile-showcase.jpg`, quality: 85 });
ok("mobile reduced-motion renders", true);

// WebGL unavailable → still layout.
const f = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await f.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
await f.goto(url); await f.waitForSelector(".loader.done", { state: "attached", timeout: 15000 });
ok("no-WebGL fallback", await f.evaluate(() => document.documentElement.classList.contains("no-gl")));
await f.screenshot({ path: `${out}/fallback.jpg`, quality: 80 });

ok("no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
fs.writeFileSync(`${out}/results.json`, JSON.stringify({ url, date: new Date().toISOString(), perf, results }, null, 2));
await browser.close();
process.exit(results.every((r) => r.pass) ? 0 : 1);
