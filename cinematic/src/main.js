import * as THREE from 'three';
import { createAudio } from './core/audio.js';
import { createPost } from './core/post.js';
import { createSpeech } from './core/speech.js';
import { preload, disposeTree, loadEnv } from './core/assets.js';
import { damp, ease } from './core/kit.js';
import { CHAPTERS } from './chapters/index.js';

/* ============================================================================================
   Thozha film engine
   - One renderer, one post chain. Each chapter is a module with build(ctx) -> {scene, camera, steps, update}.
   - Streaming: only the active chapter and its neighbours exist on the GPU; others are disposed.
   - Navigation: one intentional gesture = one step. Wheel momentum tails are filtered by a quiet-gap
     detector + direction lock, but a NEW gesture is accepted during a transition (queued, max 1) so
     scrolling never feels dead. Steps inside a chapter are continuous (spring-damped progress k).
   - Transitions are rendered optical warps through the actual frame (post.js), with the incoming
     chapter's camera starting where the outgoing one dived.
   ============================================================================================ */
const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('reduced');
const isMobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
let quality = params.get('q') || localStorage.getItem('thozha-q') || (isMobile ? 'low' : 'high');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#stage'), antialias: false, powerPreference: 'high-performance', stencil: false });
} catch {
  document.documentElement.classList.add('static-mode');
  const transcript = $('#transcript');
  transcript.hidden = false;
  const list = transcript.querySelector('ol');
  for (const chapter of CHAPTERS) {
    const li = document.createElement('li'); li.textContent = chapter.nav; list.append(li);
  }
  transcript.focus();
}
if (renderer) boot();

function boot() {
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false;
const post = createPost(renderer);
const audio = createAudio();
const speech = createSpeech(audio, $('#captions'));
const pointer = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0, down: false, px: 0, py: 0 };
const ctx = { renderer, audio, speech, pointer, reduced, quality: () => quality, isMobile, env: {}, ui: $('#ui'), live: $('#live') };

/* environment maps shared by all chapters (CC0 Poly Haven HDRIs) */
const envReady = Promise.all([loadEnv(renderer, 'studio_small_09'), loadEnv(renderer, 'photo_studio_loft_hall')]).then(([a, b]) => { a.userData.shared = b.userData.shared = true; ctx.env.studio = a; ctx.env.loft = b; });

/* ---------- streaming ---------- */
const live = new Map(); // index -> built chapter
function ensure(i) {
  if (i < 0 || i >= CHAPTERS.length || live.has(i)) return live.get(i);
  const b = CHAPTERS[i].build(ctx); b.index = i; live.set(i, b); preload(CHAPTERS[i].assets || []);
  b.camera.aspect = innerWidth / innerHeight; b.camera.updateProjectionMatrix(); return b;
}
function stream(i) {
  [i, i + 1, i - 1].forEach(ensure);
  preload(CHAPTERS[i + 2]?.assets || []);
  for (const [j, b] of live) if (Math.abs(j - i) > 1) { b.dispose?.(); disposeTree(b.scene); live.delete(j); }
}

/* ---------- sizing + adaptive resolution ---------- */
let dprMax = Math.min(devicePixelRatio, quality === 'high' ? 1.5 : 1), dpr = dprMax;
function resize() {
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); post.setSize(innerWidth, innerHeight, dpr);
  for (const b of live.values()) { b.camera.aspect = innerWidth / innerHeight; b.camera.updateProjectionMatrix(); b.resize?.(); }
}
addEventListener('resize', resize);

/* ---------- state ---------- */
let cur = 0, step = 0, k = 0, tEnter = 0, trans = null, queued = 0, queuedChapter = null;
const clock = new THREE.Clock(); const now = () => clock.elapsedTime;

/* ---------- DOM: chapter rail + caption ---------- */
const rail = $('#rail');
CHAPTERS.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<span class="n">${String(i + 1).padStart(2, '0')}</span><span class="l">${c.nav}</span>`; b.setAttribute('aria-label', `Chapter ${i + 1}: ${c.nav}`); b.onclick = () => go(i); rail.append(b); });
function setCaption() {
  const c = CHAPTERS[cur], b = live.get(cur), cap = $('#cap');
  const s = (b.copy && b.copy[step]) || {};
  const kicker = `${String(cur + 1).padStart(2, '0')} — ${c.nav}`, title = s.title ?? c.title, text = s.text ?? c.text, badge = s.badge ?? c.badge;
  const key = kicker + title + text;
  if (cap.dataset.key === key) return; cap.dataset.key = key; cap.classList.add('out');
  clearTimeout(setCaption.t); setCaption.t = setTimeout(() => {
    $('#kicker').textContent = kicker; $('#title').textContent = title; $('#text').textContent = text || '';
    const bd = $('#badge'); bd.hidden = !badge; bd.textContent = badge || ''; cap.dataset.pos = s.pos || c.pos || 'left'; cap.classList.remove('out');
  }, reduced ? 0 : 320);
  rail.querySelectorAll('button').forEach((x, i) => (i === cur ? x.setAttribute('aria-current', 'step') : x.removeAttribute('aria-current')));
  document.title = `${c.nav} — Thozha`;
  $('#progress').style.transform = `scaleX(${(cur + (b.steps > 1 ? step / (b.steps - 1) : 1)) / CHAPTERS.length})`;
}

function enter(i, fromEnd) {
  live.get(cur)?.exit?.(); speech.stop(); audio.cut?.(); ctx.ui.replaceChildren(); ctx.live.textContent = '';
  cur = i; stream(i); const b = live.get(i); step = fromEnd ? b.steps - 1 : 0; k = b.goals ? b.goals[step] : (fromEnd ? 1 : 0);
  if (!fromEnd) k = 0; tEnter = now(); b.enter?.({ fromEnd }); setCaption();
  audio.play(CHAPTERS[i].sound || 'beat'); audio.setScene?.(CHAPTERS[i].intensity ?? 0.3, i);
  $('#hint').style.opacity = i === CHAPTERS.length - 1 ? 0 : 1;
  history.replaceState(null, '', `#${CHAPTERS[i].id}`);
}
function go(i, dir) {
  if (i < 0 || i >= CHAPTERS.length) return;
  if (trans) { queuedChapter = i; queued = 0; return; }
  if (i === cur) return;
  const d = dir || (i > cur ? 1 : -1); stream(cur); ensure(i);
  if (reduced) { enter(i, d < 0); return; }
  audio.play('warp', d);
  // authored hand-off: forward uses the incoming chapter's transition, reverse replays the outgoing one backwards
  const h = (d > 0 ? CHAPTERS[i].hand : CHAPTERS[cur].hand) || { mode: 0, center: [0.5, 0.5], dur: 0.95 };
  post.U.uMode.value = h.mode; post.U.uCenter.value.set(...(h.center || [0.5, 0.5])); post.U.uTravel.value.set(...(h.travel || [1, 0])).multiplyScalar(d);
  trans = { from: cur, to: i, t0: now(), dur: h.dur, dir: d, swapped: false };
}
function advance(dir) {
  if (trans) { queued = dir; queuedChapter = null; return; }
  const b = live.get(cur); const ns = step + dir;
  if (ns >= b.steps) return go(cur + 1, 1);
  if (ns < 0) return go(cur - 1, -1);
  step = ns; b.onStep?.(step, dir); setCaption(); audio.play('beat', dir);
}

/* ---------- input ---------- */
// Wheel: accumulate within a gesture; fire once when |acc| crosses threshold; ignore the rest of that
// gesture (momentum tail) until either the wheel is quiet for 180 ms or the direction reverses with force.
let acc = 0, fired = false, quietT = 0, lastDir = 0, lastMag = 0;
addEventListener('wheel', (e) => {
  if (e.target.closest?.('.scrollable')) return; e.preventDefault();
  const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY; const dir = Math.sign(dy), mag = Math.abs(dy);
  stopWatch();
  clearTimeout(quietT); quietT = setTimeout(() => { acc = 0; fired = false; lastMag = 0; }, 140);
  if (fired) { // a rising magnitude after decay = a new deliberate flick riding on the tail
    if ((dir !== lastDir && mag > 12) || (mag > lastMag * 1.8 && mag > 40)) { fired = false; acc = 0; } else { lastMag = mag * 0.9 + lastMag * 0.1; return; }
  }
  acc += dy; lastMag = mag; lastDir = dir;
  if (Math.abs(acc) > 28) { fired = true; advance(acc > 0 ? 1 : -1); acc = 0; }
}, { passive: false });
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input,textarea,select,dialog')) return;
  if (e.key === 'w' || e.key === 'W') { toggleWatch(); return; }
  if (['ArrowDown', 'PageDown', ' ', 'ArrowRight'].includes(e.key)) { if (e.key === ' ' && e.target.closest?.('button,a')) return; e.preventDefault(); stopWatch(); advance(1); }
  if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); stopWatch(); advance(-1); }
  if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); stopWatch(); go(e.key === 'Home' ? 0 : CHAPTERS.length - 1); }
  if (e.key === 'm' || e.key === 'M') audio.toggle();
});
let ty = null, tx = null, tt = 0;
addEventListener('touchstart', (e) => { if (e.target.closest?.('button,.scrollable')) { ty = null; return; } ty = e.touches[0].clientY; tx = e.touches[0].clientX; tt = performance.now(); }, { passive: true });
addEventListener('touchend', (e) => { if (ty == null) return; const d = ty - e.changedTouches[0].clientY, dx = tx - e.changedTouches[0].clientX; ty = null; if (Math.abs(d) > 46 && Math.abs(d) > Math.abs(dx) && performance.now() - tt < 900) advance(d > 0 ? 1 : -1); }, { passive: true });
addEventListener('pointermove', (e) => { const x = (e.clientX / innerWidth) * 2 - 1, y = -((e.clientY / innerHeight) * 2 - 1); pointer.vx = x - pointer.x; pointer.vy = y - pointer.y; pointer.x = x; pointer.y = y; pointer.px = e.clientX; pointer.py = e.clientY; });
addEventListener('pointerdown', (e) => { if (e.target === $('#stage')) { pointer.down = true; live.get(cur)?.press?.(pointer); } });
addEventListener('pointerup', () => { pointer.down = false; });

/* ---------- controls ---------- */
const sb = $('#sound'), vol = $('#vol');
audio.onchange = (on) => { sb.querySelector('span').textContent = on ? 'Sound on' : 'Sound off'; sb.setAttribute('aria-pressed', on); vol.hidden = !on; if (on) audio.setScene(CHAPTERS[cur].intensity ?? 0.3, cur); };
sb.onclick = () => audio.toggle(); vol.oninput = () => audio.setVolume(+vol.value);
const qb = $('#quality'); const setQ = (q) => { quality = q; localStorage.setItem('thozha-q', q); qb.textContent = q === 'high' ? 'Quality: high' : 'Quality: light'; dprMax = Math.min(devicePixelRatio, q === 'high' ? 1.5 : 1); dpr = dprMax; renderer.shadowMap.enabled = q === 'high'; resize(); };
qb.onclick = () => setQ(quality === 'high' ? 'low' : 'high');
$('#start').onclick = async () => { await audio.enable(); $('#intro').classList.add('gone'); $('#stage').focus?.(); };
$('#silent').onclick = () => { $('#intro').classList.add('gone'); };
/* ---------- Watch Experience: uninterrupted autoplay through every step of every chapter.
   Each step dwells until its speech line (if any) has finished, then at least `minDwell`. Any manual
   navigation input (wheel, nav keys, touch swipe, rail click) hands control back to the visitor. ---------- */
const wb = $('#watch'); let watching = false, watchT = 0, watchSince = 0;
function setWatch(on) { watching = on; wb.setAttribute('aria-pressed', on); wb.textContent = on ? 'Pause' : 'Watch'; watchSince = now(); ctx.live.textContent = on ? 'Watch mode playing' : ''; }
function stopWatch() { if (watching) setWatch(false); }
function toggleWatch() { if (!watching && cur === CHAPTERS.length - 1 && step === (live.get(cur)?.steps ?? 1) - 1) { trans = null; enter(0, false); } setWatch(!watching); }
function watchTick() {
  if (!watching || trans) { watchSince = trans ? now() : watchSince; return; }
  const minDwell = (reduced ? 1.5 : 1) * (CHAPTERS[cur].dwell ?? 4.2);
  if (speech.tick().id) { watchSince = now(); return; } // wait for dialogue to finish
  if (now() - watchSince < minDwell) return;
  const b = live.get(cur); if (cur === CHAPTERS.length - 1 && step >= b.steps - 1) { setWatch(false); return; }
  watchSince = now(); advance(1);
}
wb.onclick = () => toggleWatch();
rail.addEventListener('click', stopWatch, true);
addEventListener('touchstart', (e) => { if (!e.target.closest?.('button')) stopWatch(); }, { passive: true });
window.__watch = { get on() { return watching; }, toggle: toggleWatch };
$('#credits-btn').onclick = () => $('#credits').showModal();

/* ---------- perf instrumentation (exposed for scripts/capture.mjs) ---------- */
const frameTimes = []; let lastF = performance.now(), slow = 0, fast = 0;
const perf = () => { const a = [...frameTimes].sort((x, y) => x - y); const q = (p) => +(a[Math.min(a.length - 1, Math.floor(a.length * p))] || 0).toFixed(2); const info = renderer.info; return { frames: a.length, median: q(0.5), p95: q(0.95), p99: q(0.99), long: a.filter((x) => x > 33.4).length, calls: info.render.calls, tris: info.render.triangles, geos: info.memory.geometries, texs: info.memory.textures, dpr }; };
window.__cine = {
  chapters: CHAPTERS.length, get cur() { return cur; }, get step() { return step; }, get steps() { return live.get(cur)?.steps; }, get ready() { return !trans && (live.get(cur)?.isReady?.() ?? true); },
  go, advance, jump: (i) => { trans = null; enter(i, false); }, demo: () => live.get(cur)?.demo?.(), perf, perfReset: () => (frameTimes.length = 0), renderer, audio, live,
};

/* ---------- loop ---------- */
function frame() {
  const t = now(), dt = Math.min(0.05, clock.getDelta() || 0.016); renderer.info.reset();
  const pf = performance.now(), ft = pf - lastF; lastF = pf; frameTimes.push(ft); if (frameTimes.length > 600) frameTimes.shift();
  // adaptive resolution: hold 60 fps by trading pixels before effects
  if (window.__cine.dprLock) { if (dpr !== window.__cine.dprLock) { dpr = window.__cine.dprLock; resize(); } } else if (ft > 22) slow++; else if (ft < 14) fast++; if (slow > 40) { dpr = Math.max(0.6, dpr - 0.1); resize(); slow = fast = 0; } else if (fast > 240 && dpr < dprMax) { dpr = Math.min(dprMax, dpr + 0.1); resize(); slow = fast = 0; }
  pointer.sx = damp(pointer.sx, pointer.x, 5, dt); pointer.sy = damp(pointer.sy, pointer.y, 5, dt); pointer.vx *= 0.9; pointer.vy *= 0.9;

  let warp = 0;
  if (trans) {
    const p = (t - trans.t0) / trans.dur;
    if (p >= 0.5 && !trans.swapped) { trans.swapped = true; enter(trans.to, trans.dir < 0); }
    warp = p < 0.5 ? ease(p * 2) : 1 - ease((p - 0.5) * 2);
    if (p >= 1) {
      trans = null; warp = 0; post.U.uCenter.value.set(0.5, 0.5);
      const destination = queuedChapter, direction = queued;
      queuedChapter = null; queued = 0;
      if (destination !== null) go(destination);
      else if (direction) advance(direction);
    }
  }
  const b = live.get(cur);
  const goal = b.goals ? b.goals[step] : (b.steps === 1 ? 1 : step / (b.steps - 1));
  k = reduced ? goal : damp(k, goal, b.kRate || 1.7, dt);
  const sp = speech.tick();
  // during the first half of a transition the outgoing chapter keeps playing and dives (exit = warp)
  b.update({ t: t - tEnter, dt, k, step, pointer: { x: pointer.sx, y: pointer.sy, rx: pointer.x, ry: pointer.y, vx: pointer.vx, vy: pointer.vy, down: pointer.down }, speech: sp, exit: trans && !trans.swapped ? warp * trans.dir : 0, enter: trans && trans.swapped ? warp * trans.dir : 0, abs: t });
  post.U.uTime.value = t; post.U.uWarp.value = warp; post.U.uDir.value = trans ? trans.dir : 1;
  post.render(b.scene, b.camera, b.post || {});
  watchTick();
}

/* ---------- boot ---------- */
const startHash = CHAPTERS.findIndex((c) => '#' + c.id === location.hash);
envReady.finally(() => {
  setQ(quality); stream(Math.max(0, startHash)); resize(); enter(Math.max(0, startHash), false);
  document.documentElement.dataset.ready = '1'; renderer.setAnimationLoop(frame);
  const bar = $('#loadbar'); if (bar) bar.style.opacity = 0;
});
}
