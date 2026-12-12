// Records one continuous pass through all 15 chapters using real wheel gestures (not jumps), so the
// recording shows the actual transitions. Output: evidence/film.webm (+ an mp4 via ffmpeg if available).
// Also verifies reverse navigation and keyboard navigation and writes evidence/nav.json.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readdirSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
mkdirSync('evidence/video', { recursive: true });
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
const p = await ctx.newPage();
// continuous capture via CDP screencast (frames carry real timestamps -> variable frame rate concat)
const cdp = await ctx.newCDPSession(p); const frames = []; let fi = 0;
cdp.on('Page.screencastFrame', async (f) => { const name = `evidence/video/f${String(fi++).padStart(6, '0')}.jpg`; writeFileSync(name, Buffer.from(f.data, 'base64')); frames.push([name, f.metadata.timestamp]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 }); const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto('http://127.0.0.1:5190/'); await p.click('#silent'); await p.waitForFunction(() => document.documentElement.dataset.ready === '1');
await p.mouse.move(640, 360);
const nav = { forward: [], reverse: [], keyboard: null, momentumTail: null };
const wheel = async (dy = 120) => { await p.mouse.wheel(0, dy); };
await p.waitForTimeout(4500);
// a single physical flick with a long momentum tail must advance exactly one step
const before = await p.evaluate(() => [window.__cine.cur, window.__cine.step]);
for (const d of [140, 110, 80, 60, 40, 28, 18, 12, 8, 5, 3]) { await wheel(d); await p.waitForTimeout(16); }
await p.waitForTimeout(1600);
const after = await p.evaluate(() => [window.__cine.cur, window.__cine.step]);
nav.momentumTail = { before, after, advancedSteps: (after[0] - before[0]) * 10 + (after[1] - before[1]) };
let guard = 0;
while (guard++ < 80) {
  const s = await p.evaluate(() => [window.__cine.cur, window.__cine.step, window.__cine.steps]);
  nav.forward.push(s); console.log('at', JSON.stringify(s)); if (s[0] === 14 && s[1] === s[2] - 1) break;
  await p.mouse.move(400 + Math.random() * 500, 250 + Math.random() * 250, { steps: 12 });
  await wheel(130); await p.waitForTimeout(s[0] === 2 || s[0] === 7 || s[0] === 11 ? 4200 : 2600);
  if (s[0] === 10 && s[1] === 2) { await p.click('.ui .chip.ok', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(1500); }
}
await p.waitForTimeout(3500);
for (let i = 0; i < 4; i++) { await wheel(-130); await p.waitForTimeout(1800); nav.reverse.push(await p.evaluate(() => [window.__cine.cur, window.__cine.step])); }
await p.keyboard.press('Home'); await p.waitForTimeout(1800); const k0 = await p.evaluate(() => window.__cine.cur);
await p.keyboard.press('ArrowDown'); await p.waitForTimeout(1500); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(1800);
nav.keyboard = { afterHome: k0, afterTwoDown: await p.evaluate(() => [window.__cine.cur, window.__cine.step]) };
nav.verify = await p.evaluate(() => window.__verify ? { first: window.__verify.r1.res, second: window.__verify.r2.res, hash: window.__verify.r2.hex } : null);
nav.errors = errors;
await cdp.send('Page.stopScreencast').catch(() => {}); await ctx.close(); await b.close();
writeFileSync('evidence/nav.json', JSON.stringify(nav, null, 1));
const list = frames.map(([n, ts], i) => `file '${n.replace('evidence/', '')}'\nduration ${Math.max(0.001, ((frames[i + 1]?.[1] ?? ts + 0.033) - ts)).toFixed(4)}`).join('\n');
writeFileSync('evidence/frames.txt', list);
const dur = frames.length ? frames.at(-1)[1] - frames[0][1] : 0;
console.log('captured frames', frames.length, 'over', dur.toFixed(1), 's =', (frames.length / dur).toFixed(1), 'fps delivered by screencast');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'evidence/frames.txt', '-fps_mode', 'cfr', '-r', '30', '-c:v', 'libx264', '-crf', '26', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', 'evidence/film.mp4']);
for (const x of readdirSync('evidence/video')) if (x.endsWith('.jpg')) { try { (await import('node:fs')).unlinkSync('evidence/video/' + x); } catch {} }
void renameSync;
writeFileSync('evidence/nav.json', JSON.stringify(nav, null, 1));
console.log(JSON.stringify({ momentumTail: nav.momentumTail, forwardSteps: nav.forward.length, end: nav.forward.at(-1), reverse: nav.reverse, keyboard: nav.keyboard, verify: !!nav.verify, errors }, null, 1));
