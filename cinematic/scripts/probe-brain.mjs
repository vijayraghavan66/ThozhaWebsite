// Debug: dump chapter-4 scene graph stats (bounds, counts) to diagnose missing geometry.
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--force_high_performance_gpu'] });
const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
p.on('console', (m) => console.log('[console]', m.type(), m.text()));
p.on('pageerror', (e) => console.log('[pageerror]', e));
await p.goto('http://127.0.0.1:5190/#understanding', { waitUntil: 'networkidle' });
await p.waitForFunction(() => document.documentElement.dataset.ready === '1');
await p.waitForTimeout(5000);
console.log(await p.evaluate(() => {
  const c = window.__cine.live.get(window.__cine.cur); const out = [];
  c.scene.traverse((o) => { if (o.geometry) { o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere; out.push(`${o.type} v=${o.geometry.attributes.position.count} r=${s.radius.toFixed(3)} c=${s.center.toArray().map((x) => x.toFixed(2))} vis=${o.visible}`); } });
  let bad=0; c.scene.traverse((o)=>{ if(o.geometry&&o.geometry.attributes.normal&&o.geometry.attributes.position.count==18419){ const a=o.geometry.attributes.normal.array, q=o.geometry.attributes.position.array; for(let i=0;i<a.length;i++) if(!isFinite(a[i])||!isFinite(q[i])) bad++; out.push("idx="+o.geometry.index.count+" mat="+o.material.type+" depthFunc="+o.material.depthFunc);} }); out.push("bad="+bad); return `ready=${window.__cine.ready} cam=${c.camera.position.toArray().map((x) => x.toFixed(2))}\n` + out.join('\n');
}));
await b.close();
