// Isolates frame cost of scene parts in a chapter: node scripts/profile.mjs <chapterIndex>
import { chromium } from 'playwright';
const ch = +(process.argv[2] || 1);
const b = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
await p.goto('http://127.0.0.1:5190/?q=high'); await p.click('#silent');
await p.waitForFunction(() => document.documentElement.dataset.ready === '1');
await p.evaluate((c) => window.__cine.jump(c), ch); await p.waitForTimeout(4000);
await p.evaluate(() => { window.__cine.advance(1); window.__cine.advance(1); }); await p.waitForTimeout(3000);
const m = async (label) => { await p.evaluate(() => window.__cine.perfReset()); await p.waitForTimeout(1500); console.log(label.padEnd(26), JSON.stringify(await p.evaluate(() => window.__cine.perf()))); };
await m('baseline');
await p.evaluate(() => { window.__cine.dprLock = 1; }); await m('dpr lock 1');
const sub = process.argv[3] != null ? +process.argv[3] : null; // optional: profile children of scene.children[sub]
const get = sub == null ? 's' : `s.children[${sub}]`;
const names = await p.evaluate(([c, g]) => { const s = window.__cine.live.get(c).scene; return eval(g).children.map((o, i) => i + ':' + o.type + ':' + (o.name || '')); }, [ch, get]);
console.log(names.join(' | '));
for (let i = 0; i < names.length; i++) {
  await p.evaluate(([c, i, g]) => { const s = window.__cine.live.get(c).scene; eval(g).children[i].visible = false; }, [ch, i, get]);
  await m('hide ' + names[i]);
  await p.evaluate(([c, i, g]) => { const s = window.__cine.live.get(c).scene; eval(g).children[i].visible = true; }, [ch, i, get]);
}
await p.evaluate(() => { window.__cine.renderer.shadowMap.enabled = false; }); await m('no shadows');
await b.close();
