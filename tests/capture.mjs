import { chromium } from "playwright";
import fs from "node:fs";
const URL = process.env.URL || "http://127.0.0.1:4300/?build";
const out = "docs/evidence/cairn"; fs.mkdirSync(out + "/frames", { recursive: true });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await p.goto(URL); await p.waitForSelector(".loader.done", { timeout: 60000 });
const build = await p.evaluate(() => window.__thozha.build);
const n = await p.evaluate(() => document.querySelectorAll("[data-shot]").length);
for (let i = 0; i < n; i++) {
  await p.evaluate((i) => document.querySelectorAll("[data-shot]")[i].scrollIntoView({ block: "center" }), i);
  await p.waitForTimeout(3200);
  await p.screenshot({ path: `${out}/shot-${i}.png` });
}
// pointer push + drag on hero
await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(3500);
await p.mouse.move(700, 450);
for (let k = 0; k < 30; k++) { await p.mouse.move(560 + k * 12, 300 + Math.sin(k / 3) * 40); await p.waitForTimeout(16); }
const pushed = await p.evaluate(() => window.__thozha.stage().disturbance);
// find a grabbable stone by scanning screen points
await p.waitForTimeout(2500);
const [x, y] = await p.evaluate(() => window.__thozha.stage().project(4));
await p.mouse.move(x, y); await p.mouse.down();
const grabbed = await p.evaluate(() => window.__thozha.stage().grabbing);
for (let k = 0; k < 20; k++) { await p.mouse.move(x + k * 6, y - k * 5); await p.waitForTimeout(16); }
const dragged = await p.evaluate(() => window.__thozha.stage().disturbance);
await p.screenshot({ path: `${out}/drag.png` });
await p.mouse.up();
const fr = [];
for (let k = 0; k < 24; k++) { await p.waitForTimeout(100); fr.push(+(await p.evaluate(() => window.__thozha.stage().disturbance)).toFixed(4)); if (k % 3 == 0) await p.screenshot({ path: `${out}/frames/release-${String(k).padStart(2,"0")}.png` }); }
// frame timing during scroll + pointer
const times = await p.evaluate(async () => {
  const t = []; let last = performance.now(); let y = 0;
  await new Promise((res) => { const f = (now) => { t.push(now - last); last = now; y += 9; scrollTo(0, y); if (t.length < 600) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  return t.slice(5).sort((a, b) => a - b);
});
// continuous scroll frames
await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(3000);
const H = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
for (let k = 0; k <= 48; k++) { await p.mouse.wheel(0, H / 48); await p.waitForTimeout(140); await p.screenshot({ path: `${out}/frames/scroll-${String(k).padStart(2,"0")}.png` }); }
const q = (a, f) => a[Math.floor(a.length * f)].toFixed(1);
const res = { build, grabbed, pushed, dragged, release: fr, frameMs: { p50: q(times, .5), p95: q(times, .95), p99: q(times, .99), over33: times.filter((x) => x > 33.4).length, n: times.length }, errors: errs };
// mobile
const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await m.goto(URL); await m.waitForSelector(".loader.done", { timeout: 60000 }); await m.waitForTimeout(3000);
await m.screenshot({ path: `${out}/mobile-0.png` });
await m.evaluate(() => document.querySelector("#showcase").scrollIntoView()); await m.waitForTimeout(3200);
await m.screenshot({ path: `${out}/mobile-2.png` });
fs.writeFileSync(`${out}/results.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await b.close();
