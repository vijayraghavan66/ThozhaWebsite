// Finds which scene children contribute most to frame brightness: node scripts/brightprobe.mjs <chapterIndex> [steps]
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
const ch = +(process.argv[2] || 1), steps = +(process.argv[3] || 0);
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11'] });
const p = await (await b.newContext({ viewport: { width: 800, height: 450 } })).newPage();
await p.goto('http://127.0.0.1:5190/'); await p.click('#silent'); await p.waitForFunction(() => document.documentElement.dataset.ready === '1');
await p.evaluate((c) => window.__cine.jump(c), ch); await p.waitForTimeout(4000);
for (let i = 0; i < steps; i++) { await p.evaluate(() => window.__cine.advance(1)); await p.waitForTimeout(2500); }
const lum = async () => { const buf = await p.screenshot(); const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', '-', '-vf', 'scale=80:45,format=gray', '-f', 'rawvideo', '-'], { input: buf }); return [...raw].reduce((a, v) => a + v, 0) / raw.length; };
const base = await lum(); console.log('base', base.toFixed(1));
const path = process.argv[4] != null ? `.children[${process.argv[4]}]` : '';
const names = await p.evaluate(([c, path]) => eval('window.__cine.live.get(c).scene' + path).children.map((o, i) => i + ':' + o.type + ':' + (o.name || '') + (o.material?.type ? ':' + o.material.type : '') + (o.material?.color ? ':' + o.material.color.getHexString() : '')), [ch, path]);
for (let i = 0; i < names.length; i++) {
  await p.evaluate(([c, i, path]) => (eval('window.__cine.live.get(c).scene' + path).children[i].visible = false), [ch, i, path]); await p.waitForTimeout(200);
  const l = await lum(); console.log(names[i].padEnd(40), (l - base).toFixed(1));
  await p.evaluate(([c, i, path]) => (eval('window.__cine.live.get(c).scene' + path).children[i].visible = true), [ch, i, path]);
}
const cam = await p.evaluate((c) => { const b = window.__cine.live.get(c); return [b.camera.position.toArray().map((v) => v.toFixed(2)), b.camera.fov]; }, ch); console.log('camera', JSON.stringify(cam));
await b.close();
