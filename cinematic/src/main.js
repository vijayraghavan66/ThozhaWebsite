import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { createAudio } from './audio.js';
import { makeEnv, makeScreen, ease } from './common.js';
import * as c1 from './chapters/c1_title.js';
import * as c2 from './chapters/c2_laptop.js';
import * as c3 from './chapters/c3_voice.js';
import * as c4 from './chapters/c4_neural.js';

const $ = (s) => document.querySelector(s), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CH = [
  { mod: c1, kicker: 'Chapter 1', title: 'Thozha', text: 'A personal voice assistant that works your computer. Say it, and it is done.', sound: 'open' },
  { mod: c2, kicker: 'Chapter 2 · Your computer comes alive', title: 'It starts on your own machine.', text: 'Thozha runs on your desktop and talks to you through your speakers and microphone.', sound: 'activate', badge: 'The laptop is a 3D model. The screen is an illustrative recreation of the real desktop HUD.' },
  { mod: c3, kicker: 'Chapter 3 · Voice', title: 'You speak. It listens.', text: 'Choose something to say. Watch the sound travel to the machine and become text.', sound: 'transform', badge: 'Locally generated sample. Your microphone is not used and nothing is sent anywhere.' },
  { mod: c4, kicker: 'Chapter 4 · Understanding', title: 'Making sense of the request.', text: '', sound: 'beat', badge: 'A visual metaphor for processing, not a depiction of the model’s internal reasoning.' },
];

const renderer = new THREE.WebGLRenderer({ canvas: $('#stage'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
RectAreaLightUniformsLib.init();
const env = makeEnv(renderer), shared = { screen: makeScreen() }, audio = createAudio();
const built = CH.map((c) => c.mod.build({ env, shared }));
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = -((e.clientY / innerHeight) * 2 - 1); });

let cur = 0, step = 0, k = 0, tEnter = 0, locked = false;
const info = { stage: 0 }, dpr = Math.min(devicePixelRatio, 1.75);
function resize() { renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); built.forEach((b) => { b.camera.aspect = innerWidth / innerHeight; b.camera.updateProjectionMatrix(); }); }
addEventListener('resize', resize); resize();

/* ---- text / UI ---- */
const dots = $('#dots'); CH.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', c.kicker); b.onclick = () => go(i); dots.append(b); });
function setText() {
  const c = CH[cur], cap = $('.cap'); cap.classList.add('out');
  setTimeout(() => {
    $('#kicker').textContent = c.kicker; $('#title').textContent = c.title; $('#text').textContent = c.text; const bd = $('#badge'); bd.hidden = !c.badge; bd.textContent = c.badge || '';
    const chips = $('#chips'); chips.hidden = cur !== 2; chips.replaceChildren();
    if (cur === 2) c3.SAMPLES.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = '“' + s.label + '”'; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { chips.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); built[2].speak(i, now()); audio.play('press'); $('#live').textContent = ''; setTimeout(() => $('#live').textContent = s.kind === 'task' ? 'Understood as: a task to carry out' : 'Understood as: a conversation', 4200); }; chips.append(b); });
    $('#live').textContent = ''; cap.classList.remove('out');
  }, 380);
  dots.querySelectorAll('button').forEach((b, i) => b.toggleAttribute('aria-current', i === cur) || (i === cur ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  document.title = `${c.title} — Thozha`;
}
const clock = new THREE.Clock(); const now = () => clock.elapsedTime;

/* ---- chapter transition: light warp, swap at the peak ---- */
function warp(done) {
  const w = $('.warp'), cv = $('#stage');
  if (reduced) { done(); return; }
  locked = true; let a = 0, swapped = false; const t0 = performance.now();
  (function f() { const p = (performance.now() - t0) / 1300, q = p < 0.5 ? ease(p * 2) : 1 - ease((p - 0.5) * 2); w.style.opacity = q * 0.9; cv.style.filter = `blur(${q * 10}px) brightness(${1 + q * 0.6})`; cv.style.transform = `scale(${1 + q * 0.08})`;
    if (p >= 0.5 && !swapped) { swapped = true; done(); } if (p < 1) requestAnimationFrame(f); else { w.style.opacity = 0; cv.style.filter = ''; cv.style.transform = ''; locked = false; } })();
}
function enterChapter(i, fromEnd) {
  cur = i; tEnter = now(); step = fromEnd ? built[i].steps - 1 : 0; k = 0; setText(); built[i].enter?.(); audio.play(CH[i].sound);
  $('#hint').style.opacity = i === CH.length - 1 ? 0 : 1;
}
function go(i) { if (i === cur || locked || i < 0 || i >= CH.length) return; const rev = i < cur; warp(() => enterChapter(i, rev)); }
function advance(dir) {
  if (locked) return; const b = built[cur];
  const ns = step + dir;
  if (ns >= b.steps) { if (cur < CH.length - 1) go(cur + 1); return; }
  if (ns < 0) { if (cur > 0) go(cur - 1); return; }
  step = ns; audio.play('beat', dir);
}
/* gesture gate: one intentional gesture = one step, momentum is ignored until the wheel goes quiet */
let acc = 0, gate = false, quietT;
addEventListener('wheel', (e) => { e.preventDefault(); acc += e.deltaY; clearTimeout(quietT); quietT = setTimeout(() => { acc = 0; gate = false; }, 140); if (!gate && Math.abs(acc) > 40) { gate = true; advance(acc > 0 ? 1 : -1); } }, { passive: false });
addEventListener('keydown', (e) => { if (['ArrowDown', 'PageDown', ' ', 'ArrowRight'].includes(e.key)) { e.preventDefault(); advance(1); } if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); advance(-1); } });
let ty = null; addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; }, { passive: true });
addEventListener('touchend', (e) => { if (ty == null) return; const d = ty - e.changedTouches[0].clientY; ty = null; if (Math.abs(d) > 50) advance(d > 0 ? 1 : -1); }, { passive: true });

/* sound */
const sb = $('#sound'); audio.onchange = (on) => { sb.textContent = on ? 'Sound on' : 'Sound off'; sb.setAttribute('aria-pressed', on); }; sb.onclick = () => audio.toggle();

/* neural chapter step text */
function stageText() { if (cur !== 3) return; const s = c4.STAGES[info.stage]; const t = $('#text'); if (t.dataset.s !== String(info.stage)) { t.dataset.s = info.stage; t.textContent = s.name; $('#title').textContent = ['It hears the words.', 'It recalls what is relevant.', 'It works out what you mean.', 'It decides what kind of request this is.', 'It keeps only what matters.'][info.stage]; } }

/* loop */
let frames = 0, tf = 0; S_expose();
function S_expose() { window.__THREE = THREE; window.__cine = { get cur() { return cur; }, get step() { return step; }, go, advance, fps: 0, renderer, built, audio }; }
setText(); enterChapter(0); document.documentElement.dataset.ready = '1';
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime, b = built[cur];
  pointer.sx += (pointer.x - pointer.sx) * 0.08; pointer.sy += (pointer.y - pointer.sy) * 0.08;
  const goal = b.goals ? b.goals[step] : (b.steps === 1 ? 1 : step / (b.steps - 1));
  k += (goal - k) * (1 - Math.exp(-dt * 1.6));
  b.update(t - tEnter, dt, 0, k, { x: pointer.sx, y: pointer.sy }, info); stageText();
  renderer.render(b.scene, b.camera);
  frames++; if (t - tf > 1) { window.__cine.fps = Math.round(frames / (t - tf)); frames = 0; tf = t; }
});
