// Print a chapter scene's top-level children with descendant types/tri counts: node scripts/probe-children.mjs <ch>
import { chromium } from 'playwright';
const ch = +(process.argv[2] || 1);
const b = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
await p.goto('http://127.0.0.1:5190/?q=high'); await p.click('#silent');
await p.waitForFunction(() => document.documentElement.dataset.ready === '1');
await p.evaluate((c) => window.__cine.jump(c), ch); await p.waitForTimeout(5000);
console.log(await p.evaluate((c) => window.__cine.live.get(c).scene.children.map((o, i) => {
  let t = 0, n = 0; const kinds = new Set();
  o.traverse((m) => { kinds.add(m.type + (m.isReflector ? '(Reflector)' : '')); if (m.isMesh && m.geometry) { n++; const g = m.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  return `${i}: ${o.type} ${o.name} meshes=${n} tris=${Math.round(t)} [${[...kinds].slice(0, 6).join(',')}]`;
}).join('\n'), ch));
await b.close();
