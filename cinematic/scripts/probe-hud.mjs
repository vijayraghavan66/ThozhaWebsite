// A/B the laptop HUD texture cost in a chapter: live canvas vs. frozen snapshot. node scripts/probe-hud.mjs <ch>
import { chromium } from 'playwright';
const ch = +(process.argv[2] || 1);
const b = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
await p.goto('http://127.0.0.1:5190/?q=high'); await p.click('#silent');
await p.waitForFunction(() => document.documentElement.dataset.ready === '1');
await p.evaluate((c) => window.__cine.jump(c), ch); await p.waitForTimeout(5000);
await p.evaluate(() => { window.__cine.dprLock = 1; });
const m = async (l) => { await p.evaluate(() => window.__cine.perfReset()); await p.waitForTimeout(2000); console.log(l.padEnd(14), JSON.stringify(await p.evaluate(() => window.__cine.perf()))); };
await m('live');
const info = await p.evaluate((c) => {
  let scr = null; window.__cine.live.get(c).scene.traverse((o) => { if (o.isMesh && o.material && o.material.map && o.material.map.isCanvasTexture && !scr) scr = o; });
  if (!scr) return 'no canvas mesh';
  const t = scr.material.map; window.__probeTex = t;
  const ctx2 = t.image.getContext('2d'); const attrs = ctx2.getContextAttributes ? JSON.stringify(ctx2.getContextAttributes()) : '';
  Object.defineProperty(t, 'needsUpdate', { set() {}, configurable: true }); return `${scr.name} ${t.image.width}x${t.image.height} ${attrs}`;
}, ch);
console.log(info);
await m('frozen');
await p.evaluate(() => { const t = window.__probeTex; delete t.needsUpdate; t.colorSpace = ''; t.dispose(); t.needsUpdate = true; });
const v0 = await p.evaluate(() => window.__probeTex.version);
await m('linear-fmt');
console.log('uploads during linear window:', (await p.evaluate(() => window.__probeTex.version)) - v0);
await b.close();
