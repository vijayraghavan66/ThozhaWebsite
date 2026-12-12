// Record the authored Watch timeline, without jump/advance calls. The screencast is video-only.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, createWriteStream } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright';

const out = resolve(process.argv[2] ?? 'evidence/watch-film');
mkdirSync(out, { recursive: true });
const video = !process.argv.includes('--no-video');
const temp = video ? await mkdtemp(join(tmpdir(), 'thozha-film-')) : null;
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
const report = { errors: [], steps: [], transitions: [], shots: [], audio: process.argv.includes('--sound') };
const frames = [];
try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', e => report.errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
  await page.goto(process.env.THOZHA_URL?.trim() || 'http://127.0.0.1:5190/');
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
  const cdp = await context.newCDPSession(page);
  report.gpu = await page.evaluate(() => { const gl = __cine.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; });
  if (video) {
    cdp.on('Page.screencastFrame', f => {
      void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
      if (!Number.isFinite(f.metadata.timestamp)) return;
      const file = `${frames.length}.jpg`;
      writeFileSync(join(temp, file), Buffer.from(f.data, 'base64'));
      frames.push({ file, t: f.metadata.timestamp });
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 1280, maxHeight: 720 });
  }
  await page.click(report.audio ? '#start' : '#silent');
  await page.click('#watch');
  const state = () => page.evaluate(() => ({ chapter: __cine.cur + 1, step: __cine.step, count: __cine.steps, watch: __watch.on, ready: __cine.ready, perf: __cine.perf() }));
  const start = Date.now();
  let last, inTransition = false;
  while (Date.now() - start < 420_000) {
    const s = await state();
    if (s.ready && (!last || last.chapter !== s.chapter || last.step !== s.step)) {
      report.steps.push({ ...s, seconds: (Date.now() - start) / 1000 });
      if (last?.chapter !== s.chapter) {
        const file = `chapter-${String(s.chapter).padStart(2, '0')}.png`;
        await page.screenshot({ path: join(out, file) }); report.shots.push(file);
      }
      last = s;
    }
    if (last && s.ready !== !inTransition) {
      inTransition = !s.ready;
      if (!inTransition) report.transitions.push({ chapter: s.chapter, ...s.perf });
    }
    if (!s.watch) break;
    await page.waitForTimeout(190);
  }
  if (video) await cdp.send('Page.stopScreencast');
  report.frames = frames.length;
  report.seconds = frames.length > 1 ? frames.at(-1).t - frames[0].t : null;
  const end = await state();
  assert.equal(end.watch, false, 'Watch must stop after the finale');
  assert.equal(end.chapter, 15);
  assert.equal(end.step, end.count - 1);
  assert.deepEqual([...new Set(report.steps.map(s => s.chapter))], Array.from({ length: 15 }, (_, i) => i + 1));
  for (const s of report.steps.filter(s => s.step === 0)) assert.equal(report.steps.filter(r => r.chapter === s.chapter).length, s.count);
  assert.deepEqual(report.errors, []);
  report.completed = true;
  if (video) {
    const list = frames.map(({file,t}, i) => `file '${file}'\nduration ${Math.max(.001, (frames[i+1]?.t ?? t + .033) - t).toFixed(4)}`).join('\n');
    writeFileSync(join(temp, 'frames.txt'), `${list}\nfile '${frames.at(-1).file}'\n`);
    const encoder = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'frames.txt', '-fps_mode', 'cfr', '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', join(out, 'watch.mp4')], { cwd: temp, stdio: 'inherit' });
    const [code] = await once(encoder, 'exit');
    assert.equal(code, 0, 'Video encode failed');
  }
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  await browser.close();
  if (temp) await rm(temp, { recursive: true });
}
