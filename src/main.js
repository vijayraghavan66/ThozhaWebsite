import './style.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createAudio } from './audio.js';

gsap.registerPlugin(ScrollTrigger);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { paused: reduced, fps: 0, frames: 0, ready: false, interacted: false, dial: 0, pattern: 0, howProg: 0, beat: 0, pointerOnScene: false };
window.__thozha = state;

/* ---------- sound (opt-in; nothing plays before the user presses Sound) ---------- */
const audio = createAudio(); window.__thozha_audio = audio;
const soundBtn = document.getElementById('sound');
audio.onchange = (on) => { soundBtn.setAttribute('aria-pressed', on); soundBtn.querySelector('span').textContent = on ? 'Sound on' : 'Sound off'; };
soundBtn.addEventListener('click', () => audio.toggle());
const scr = (x, y) => [x, y];

/* ---------- boot ---------- */
const canvas = document.getElementById('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { document.getElementById('fallback').hidden = false; throw e; }
const mobile = matchMedia('(max-width: 48rem)').matches || navigator.maxTouchPoints > 0 && innerWidth < 900;
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#16130F');
scene.fog = new THREE.FogExp2('#16130F', 1.1);
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.01, 20);

/* ---------- environment: warm softbox + cool strip, baked to PMREM ---------- */
{
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: '#241d17', side: THREE.BackSide }));
  env.add(room);
  const panel = (w, h, col, int, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(int), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  panel(3.5, 2.2, '#ffcf99', 9, [-3.5, 2.8, 2.5], [0, 0, 0]);   // warm key softbox
  panel(5, 0.5, '#a9c4ff', 6, [3.8, 1.5, -3.2], [0, 0, 0]);       // cool rim strip
  panel(8, 0.25, '#ffe2bd', 3, [0, 2.9, -1], [0, 0, 0]);          // overhead strip
  panel(2, 2, '#E3A33B', 1.6, [0, -2.5, 1], [0, 0, 0]);           // turmeric bounce
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.035).texture;
  scene.environmentIntensity = 0.42;
  pm.dispose();
}

/* ---------- procedural micro-detail textures ---------- */
function noiseTex(size, grain, rep) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const id = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) { const v = 128 + (Math.random() - 0.5) * 255 * grain; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; return t;
}
const grainFine = noiseTex(512, 0.55, 6);
const grainSlate = noiseTex(512, 0.9, 10);

/* ---------- materials ---------- */
const P = (o) => new THREE.MeshPhysicalMaterial(o);
const mats = {
  Titanium: P({ color: '#77736d', roughness: 0.42, metalness: 1 }),
  Ceramic: P({ color: '#E9E1D3', roughness: 0.22, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
  Brass: P({ color: '#B88532', roughness: 0.32, metalness: 1 }),
  Silicone: P({ side: THREE.DoubleSide, color: '#2A2420', roughness: 0.7, metalness: 0, sheen: 0.5, sheenColor: new THREE.Color('#6B5A4A'), sheenRoughness: 0.6, bumpMap: grainSlate, bumpScale: 0.35 }),
  Glass: P({ color: '#ffffff', roughness: 0.04, metalness: 0, transmission: 1, ior: 1.5, thickness: 0.012, attenuationColor: new THREE.Color('#E3A33B'), attenuationDistance: 0.02 }),
  Iris: new THREE.MeshStandardMaterial({ color: '#E3A33B', emissive: '#E3A33B', emissiveIntensity: 2.5, roughness: 0.4 }),
  Slate: P({ color: '#2B2723', roughness: 0.85, metalness: 0, bumpMap: grainSlate, bumpScale: 0.9, roughnessMap: grainSlate }),
  Enamel: P({ color: '#C2412D', roughness: 0.3, clearcoat: 1 }),
};
const byIndex = { OuterRing: ['Titanium', 'Brass', 'Enamel'], MiddleRing: ['Ceramic', 'Brass'] };

/* ---------- lights ---------- */
const key = new THREE.DirectionalLight('#ffc48a', 3.4);
key.position.set(-0.35, 0.6, 0.4);
key.castShadow = true;
key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -0.3, right: 0.3, top: 0.3, bottom: -0.3, near: 0.1, far: 2 });
key.shadow.bias = -0.0006; key.shadow.normalBias = 0.003; key.shadow.radius = 4;
const rim = new THREE.DirectionalLight('#9fb8ff', 1.6); rim.position.set(0.4, 0.25, -0.45);
const bounce = new THREE.PointLight('#E3A33B', 0.5, 1.2, 2); bounce.position.set(0, 0.0, 0.12);
scene.add(key, key.target, rim, bounce);

const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.MeshStandardMaterial({ color: '#1d1813', roughness: 0.55, metalness: 0.1 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.0151; floor.receiveShadow = true; scene.add(floor);

/* ---------- model ---------- */
const parts = {}; let studMesh, litAttr, membrane, memBase, memDisp, memVel, outerRingMesh, plinth;
const N = 13, PITCH = 0.024, NS = N * N;
const studState = { lift: new Float32Array(NS), vel: new Float32Array(NS), lit: new Float32Array(NS) };
const core = new THREE.Group(); core.position.set(0, 0.15, 0); core.rotation.x = 0.62;
const outerG = new THREE.Group(), midG = new THREE.Group(), innerG = new THREE.Group();
core.add(outerG); outerG.add(midG); midG.add(innerG); scene.add(core);
const iris = { mesh: null, off: new THREE.Vector2() }; const irisScale = { x: 1, v: 0 }; let midRot = 0;

new GLTFLoader().load('/models/threshold.glb', (gltf) => {
  const root = gltf.scene;
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const nm = o.name || o.parent.name; parts[nm] = o;
  });
  // materials by node name
  const setMat = (o, name) => {
    const list = byIndex[name];
    if (list && Array.isArray(o.material)) o.material = o.material.map((_, i) => mats[list[i] || list[0]]);
    else o.material = mats[list ? list[0] : name];
  };
  const find = (n) => { let r = null; root.traverse((o) => { if (!r && o.name === n) r = o; }); return r; };
  const nodes = {};
  ['Plinth', 'Stud', 'Yoke', 'OuterRing', 'MiddleRing', 'InnerRing', 'PinsOuter', 'PinsMiddle', 'PinsInner', 'Membrane', 'LensGlass', 'LensBezel', 'Iris'].forEach((n) => { nodes[n] = find(n); });
  const mapName = { Plinth: 'Slate', Stud: 'Brass', Yoke: 'Titanium', OuterRing: 'OuterRing', MiddleRing: 'MiddleRing', InnerRing: 'Brass', PinsOuter: 'Titanium', PinsMiddle: 'Titanium', PinsInner: 'Brass', Membrane: 'Silicone', LensGlass: 'Glass', LensBezel: 'Brass', Iris: 'Iris' };
  for (const [n, o] of Object.entries(nodes)) {
    if (!o) { console.warn('missing node', n); continue; }
    o.traverse((m) => { if (m.isMesh) { setMat(m, mapName[n]); m.castShadow = n !== 'Iris'; m.receiveShadow = (n === 'Plinth' || n === 'Stud'); } });
  }
  const meshOf = (n) => { let r = null; nodes[n]?.traverse((m) => { if (!r && m.isMesh) r = m; }); return r; };
  scene.add(nodes.Plinth, nodes.Yoke);
  const reset = (o) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); return o; };
  outerG.add(reset(nodes.OuterRing), reset(nodes.PinsOuter), reset(nodes.PinsMiddle));
  midG.add(reset(nodes.MiddleRing), reset(nodes.PinsInner));
  innerG.add(reset(nodes.InnerRing), reset(nodes.Membrane), reset(nodes.LensGlass), reset(nodes.LensBezel), reset(nodes.Iris));
  outerRingMesh = nodes.OuterRing; plinth = meshOf('Plinth'); iris.mesh = nodes.Iris;
  // membrane deformation buffers
  membrane = meshOf('Membrane'); const pos = membrane.geometry.attributes.position;
  memBase = Float32Array.from(pos.array); memDisp = new Float32Array(pos.count); memVel = new Float32Array(pos.count);
  // instanced studs sharing the model's stud geometry
  const sg = meshOf('Stud').geometry;
  litAttr = new THREE.InstancedBufferAttribute(new Float32Array(NS), 1); sg.setAttribute('aLit', litAttr);
  const sm = mats.Brass.clone();
  sm.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLit;\nvarying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.89,0.64,0.23) * vLit * 1.9;');
  };
  studMesh = new THREE.InstancedMesh(sg, sm, NS); studMesh.castShadow = true; studMesh.receiveShadow = true;
  studMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(studMesh);
  nodes.Stud.visible = false; scene.add(nodes.Stud);
  state.ready = true; document.documentElement.dataset.ready = '1';
});

/* ---------- springs & helpers ---------- */
const spring = (s, target, k, c, dt) => { const a = k * (target - s.x) - c * s.v; s.v += a * dt; s.x += s.v * dt; };
const sp = (x = 0) => ({ x, v: 0 });
const tilt = { oX: sp(), mZ: sp(), iX: sp(), iY: sp() };
const dial = { a: sp(), drag: false, last: 0, vel: 0 };
const ptr = { x: 0, y: 0, nx: 0, ny: 0, in: false };
const ray = new THREE.Raycaster(); const v2 = new THREE.Vector2();
const dent = { active: 0, x: 0, z: 0, ripple: [], hover: sp() };
const plinthHit = { x: 0, z: 0, on: 0 };
const ripples = []; // {x,z,t,studs}

function pick(objs) { v2.set(ptr.nx, ptr.ny); ray.setFromCamera(v2, camera); return ray.intersectObjects(objs.filter(Boolean), true)[0]; }

addEventListener('pointermove', (e) => {
  ptr.x = e.clientX; ptr.y = e.clientY; ptr.nx = (e.clientX / innerWidth) * 2 - 1; ptr.ny = -(e.clientY / innerHeight) * 2 + 1; ptr.in = true;
  if (dial.drag) {
    const c = core.getWorldPosition(new THREE.Vector3()).project(camera);
    const cx = (c.x * 0.5 + 0.5) * innerWidth, cy = (-c.y * 0.5 + 0.5) * innerHeight;
    const ang = Math.atan2(e.clientY - cy, e.clientX - cx); let d = ang - dial.last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    dial.last = ang; dial.a.x += d; dial.vel = d / Math.max(1 / 240, dial.dt || 1 / 60); dial.a.v = 0;
  }
});
addEventListener('pointerdown', (e) => {
  if (e.target.closest('a,button,nav')) return;
  if (!state.interacted) audio.play('activate');
  state.interacted = true; document.getElementById('hint').style.opacity = 0;
  ptr.nx = (e.clientX / innerWidth) * 2 - 1; ptr.ny = -(e.clientY / innerHeight) * 2 + 1;
  const hit = pick([outerRingMesh]);
  if (hit) {
    dial.drag = true; document.body.style.cursor = 'grabbing'; audio.play('detent', ptr.nx, ptr.ny);
    const c = core.getWorldPosition(new THREE.Vector3()).project(camera);
    dial.last = Math.atan2(e.clientY - (-c.y * 0.5 + 0.5) * innerHeight, e.clientX - (c.x * 0.5 + 0.5) * innerWidth); dial.vel = 0;
    return;
  }
  const m = pick([membrane]);
  if (m) { audio.play('press', ptr.nx, ptr.ny); const p = membrane.worldToLocal(m.point.clone()); ripples.push({ x: p.x, z: p.z, t: 0, kind: 'mem' }); tilt.iX.v += 6; tilt.mZ.v -= 3; ripples.push({ x: 0, z: 0, t: 0, kind: 'studs' }); return; }
  const h = pick([plinth]); if (h) ripples.push({ x: h.point.x, z: h.point.z, t: 0, kind: 'studs' });
});
const endDrag = () => { dial.drag = false; document.body.style.cursor = ''; };
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);

/* ---------- scroll architecture: one Lenis loop driving camera anchors ---------- */
const lenis = new Lenis({ lerp: 0.09, smoothWheel: !reduced, duration: 1.2 });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.lagSmoothing(0);
const poses = [
  { p: [0.2, 0.33, 0.56], t: [0, 0.1, 0], f: 30 },       // hero
  { p: [0, 0.274, 0.12], t: [0, 0.15, 0], f: 30 },      // hears: macro membrane
  { p: [0.02, 0.222, 0.075], t: [0, 0.153, 0], f: 28 }, // sees: lens
  { p: [0.24, 0.3, 0.3], t: [0, 0.15, 0], f: 30 },      // acts: dial
  { p: [0.03, 0.55, 0.3], t: [0, 0.02, 0], f: 34 },     // remembers: studs
  { p: [-0.22, 0.26, 0.4], t: [0, 0.14, 0], f: 32 },    // right tool
  { p: [0.28, 0.1, 0.36], t: [0, 0.15, 0], f: 30 },     // background
  { p: [0, 0.78, 0.02], t: [0, 0.1, 0], f: 30 },       // showcase top-down
  { p: [0, 0.62, 0.12], t: [0, 0, 0], f: 34 },          // how
  { p: [0.16, 0.3, 0.58], t: [0, 0.11, 0], f: 32 },     // closing
];
let anchors = [];
function measure() {
  const vh = innerHeight; const top = (id) => document.getElementById(id);
  const f = top('features'), fy = f.offsetTop, fh = f.offsetHeight - vh;
  anchors = [0];
  for (let i = 0; i < 6; i++) anchors.push(fy + ((i + 0.5) / 6) * fh);
  const s = top('arc-core'), h = top('how'), c = top('closing');
  anchors.push(s.offsetTop + s.offsetHeight * 0.3, h.offsetTop + h.offsetHeight * 0.4, c.offsetTop + c.offsetHeight * 0.5 - vh * 0.5);
  for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
  measure.fy = fy; measure.fh = fh; measure.hy = h.offsetTop; measure.hh = h.offsetHeight;
}
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const cur = { p: new THREE.Vector3(...poses[0].p), t: new THREE.Vector3(...poses[0].t), f: poses[0].f, shift: 0 };
const tgt = { p: new THREE.Vector3(), t: new THREE.Vector3(), f: 32, shift: 0 };
function scrollPose(y) {
  let i = 0; while (i < anchors.length - 2 && y > anchors[i + 1]) i++;
  const a = anchors[i], b = anchors[i + 1]; const t = ease(THREE.MathUtils.clamp((y - a) / (b - a), 0, 1));
  const A = poses[i], B = poses[i + 1];
  tgt.p.set(...A.p).lerp(new THREE.Vector3(...B.p), t); tgt.t.set(...A.t).lerp(new THREE.Vector3(...B.t), t); tgt.f = A.f + (B.f - A.f) * t;
  const sh = mobile ? 0 : (innerWidth > 1100 ? 0.26 : 0.22); // desktop: instrument sits right of the copy through hero + features
  const fromShift = i < 7 ? sh : 0, toShift = i + 1 < 7 || i + 1 === 7 ? (i + 1 <= 6 ? sh : 0) : 0;
  tgt.shift = fromShift + (toShift - fromShift) * t;
  tgt.mobileUp = mobile ? 0.12 : 0;
  // features beat + pattern
  const fp = THREE.MathUtils.clamp((y - measure.fy) / measure.fh, 0, 0.9999);
  const inF = y >= measure.fy - 1 && y <= measure.fy + measure.fh + innerHeight * 0.5;
  state.beat = inF ? Math.floor(fp * 6) : -1;
  const hp = (y - measure.hy + innerHeight * 0.3) / (measure.hh);
  state.howProg = THREE.MathUtils.clamp(hp, 0, 1);
  state.pattern = state.beat === 3 ? 1 : (y > measure.hy - innerHeight * 0.4 && y < measure.hy + measure.hh) ? 2 : 0;
}
const beatEls = [...document.querySelectorAll('.beat')];
let lastBeat = -2;
function updateBeats() { if (state.beat === lastBeat) return; if (lastBeat !== -2) { audio.play('beat', state.beat > lastBeat ? 1 : -1); if (state.beat === 1 || state.beat === 2) audio.play('transform'); } if (state.beat === 3 || state.beat === 4 || state.beat === 5) audio.play('pin', 0.2);  lastBeat = state.beat; beatEls.forEach((el, i) => el.classList.toggle('on', i === state.beat)); }

/* arc ticks + kolam line draw + arc paths */
{
  const g = document.getElementById('ticks'); let s = '';
  for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2, l = i % 10 === 0 ? 16 : 7; s += `<line x1="${Math.sin(a) * 270}" y1="${-Math.cos(a) * 270}" x2="${Math.sin(a) * (270 - l)}" y2="${-Math.cos(a) * (270 - l)}"/>`; }
  g.innerHTML = s;
  const kl = document.getElementById('kline'); const len = kl.getTotalLength(); kl.style.strokeDasharray = len; kl.style.strokeDashoffset = reduced ? 0 : len;
  if (!reduced) gsap.to(kl, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '.how', start: 'top 70%', end: 'bottom 70%', scrub: 0.6 } });
}

/* pause control */
const pauseBtn = document.getElementById('pause');
const syncPause = () => { document.documentElement.classList.toggle('paused', state.paused); pauseBtn.textContent = state.paused ? 'Play motion' : 'Pause motion'; };
pauseBtn.addEventListener('click', () => { state.paused = !state.paused; syncPause(); }); syncPause();

/* ---------- glow: additive soft points (iris + lit studs) ---------- */
const glowMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uScale: { value: 400 }, uSize: { value: 0.03 }, uCol: { value: new THREE.Color('#E3A33B') } },
  vertexShader: 'attribute float aA; varying float vA; uniform float uScale; uniform float uSize; void main(){ vA=aA; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=uSize*uScale/-mv.z; gl_Position=projectionMatrix*mv; }',
  fragmentShader: 'varying float vA; uniform vec3 uCol; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=pow(max(1.-d,0.),2.2); gl_FragColor=vec4(uCol*g*vA,1.); }',
});
const glowPts = (n, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(n), 1)); const m = glowMat.clone(); m.uniforms = THREE.UniformsUtils.clone(glowMat.uniforms); m.uniforms.uSize.value = size; const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5; scene.add(p); return p; };
const studGlow = glowPts(NS, 0.034), irisGlow = glowPts(1, 0.12);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
  camera.aspect = w / h; measure(); ScrollTrigger.refresh();
  const sc = h * renderer.getPixelRatio() * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / 2; studGlow.material.uniforms.uScale.value = irisGlow.material.uniforms.uScale.value = sc;
}
addEventListener('resize', resize); resize();

/* ---------- main loop ---------- */
const tmp = new THREE.Object3D(); const clock = new THREE.Clock(); let fpsT = 0, fpsN = 0;
const D2R = Math.PI / 180;
function frame(time) {
  lenis.raf(time);
  const dt = Math.min(clock.getDelta(), 1 / 30); const t = clock.elapsedTime; dial.dt = dt;
  fpsT += dt; fpsN++; if (fpsT > 1) { state.fps = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; }
  scrollPose(lenis.scroll); updateBeats();
  const k = reduced ? 1 : 1 - Math.exp(-dt * 5);
  cur.p.lerp(tgt.p, k); cur.t.lerp(tgt.t, k); cur.f += (tgt.f - cur.f) * k; cur.shift += (tgt.shift - cur.shift) * k;
  camera.position.copy(cur.p); camera.lookAt(cur.t); camera.fov = cur.f;
  const w = innerWidth, h = innerHeight;
  camera.setViewOffset(w, h, -w * cur.shift, mobile ? h * 0.12 : 0, w, h); camera.updateProjectionMatrix();

  if (state.ready) {
    const idle = !state.paused ? 1 : 0;
    // ring tilt toward pointer, inner leads (listening)
    const ax = ptr.in ? ptr.nx : 0, ay = ptr.in ? ptr.ny : 0;
    spring(tilt.oX, -ay * 8 * D2R, 120, 14, dt); spring(tilt.mZ, ax * 12 * D2R, 120, 14, dt); spring(tilt.iX, -ay * 18 * D2R, 120, 14, dt); spring(tilt.iY, ax * 6 * D2R, 120, 14, dt);
    outerG.rotation.x = tilt.oX.x; midG.rotation.z = tilt.mZ.x; innerG.rotation.x = tilt.iX.x; innerG.rotation.z = tilt.iY.x;
    // beat poses on the dial
    // dial: friction + magnetic detents every 30deg
    if (!dial.drag) {
      dial.vel *= Math.pow(0.94, dt * 60);
      const det = Math.PI / 6; const off = dial.a.x - Math.round(dial.a.x / det) * det;
      dial.vel += -off * 420 * dt; dial.a.x += dial.vel * dt;
      if (state.beat === 2 && !state.interacted) dial.a.x += (Math.PI / 3 - dial.a.x) * (1 - Math.exp(-dt * 2));
    }
    outerRingMesh.rotation.y = dial.a.x;
    const dIdx = Math.round(-dial.a.x / (Math.PI / 6)); if (dIdx !== state._di) { if (state._di !== undefined) audio.play('detent', 0.3, 0); state._di = dIdx; }
    audio.friction(dial.drag || Math.abs(dial.vel) > 0.2 ? dial.vel : 0);
    state.dial = ((dIdx % 12) + 12) % 12;
    // iris follows pointer + breathes (0.2Hz)
    iris.mesh.position.x += ((ax * 0.004) - iris.mesh.position.x) * 0.12; iris.mesh.position.z += ((-ay * 0.004) - iris.mesh.position.z) * 0.12;
    mats.Iris.emissiveIntensity = 2.4 + idle * Math.sin(t * Math.PI * 0.4) * 0.9 + (dial.drag ? 0.8 : 0);

    // transformations tied to beats: lens aperture opens on 'Sees'; middle ring orbits on 'background work'
    const wantIris = state.beat === 1 ? 1.55 : 1; irisScale.x += 0; spring(irisScale, wantIris, 90, 12, dt); iris.mesh.scale.setScalar(irisScale.x);
    if (state.beat === 5 && idle) midRot += dt * 0.9; else midRot += (Math.round(midRot / (Math.PI / 2)) * (Math.PI / 2) - midRot) * Math.min(1, dt * 3) * 0; 
    midG.rotation.y = state.beat === 5 ? midRot : midG.rotation.y;
    // spatial annotation: thin leader anchored to the real part
    if (!mobile) {
      const a = state.beat;
      const co = document.getElementById('callout');
      if (a >= 0 && a <= 2) {
        const o = a === 0 ? membrane : a === 1 ? iris.mesh : outerRingMesh;
        const lp = a === 0 ? new THREE.Vector3(0.03, 0, 0.02) : a === 1 ? new THREE.Vector3(0.013, 0.004, 0) : new THREE.Vector3(0.098, 0, 0);
        const wp = o.localToWorld(lp.clone()).project(camera);
        const x = (wp.x * 0.5 + 0.5) * innerWidth, y = (-wp.y * 0.5 + 0.5) * innerHeight;
        co.style.transform = `translate(${x}px,${y}px)`; co.dataset.on = '1';
        document.getElementById('callout-t').textContent = ['Membrane — hears', 'Lens — looks', 'Dial — acts'][a];
      } else co.dataset.on = '0';
    }
    // pointer vs scene
    let hitM = null, hitP = null;
    if (ptr.in && !dial.drag) { hitM = pick([membrane]); if (!hitM) hitP = pick([plinth]); }
    const hov = hitM ? 1 : 0; if (hov && !state._h) audio.play('hoverDent', ptr.nx, ptr.ny); state._h = hov; spring(dent.hover, hov, 220, 18, dt);
    if (hitM) { const p = membrane.worldToLocal(hitM.point.clone()); dent.x = p.x; dent.z = p.z; }
    document.body.style.cursor = dial.drag ? 'grabbing' : (pick([outerRingMesh]) ? 'grab' : '');
    // membrane vertex dynamics (dent + damped ripples)
    const pos = membrane.geometry.attributes.position; const arr = pos.array; const n = pos.count;
    for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].t += dt; if (ripples[i].t > 2.2) ripples.splice(i, 1); }
    for (let i = 0; i < n; i++) {
      const x = memBase[i * 3], z = memBase[i * 3 + 2];
      let target = 0;
      const d = Math.hypot(x - dent.x, z - dent.z); target -= 0.0025 * dent.hover.x * Math.exp(-(d * d) / (0.018 * 0.018) * 0.5);
      for (const r of ripples) { if (r.kind !== 'mem') continue; const rr = Math.hypot(x - r.x, z - r.z); target += 0.0016 * Math.sin(18 * rr * 55 - 9 * r.t * 5.5) * Math.exp(-r.t / 0.6) * Math.exp(-rr * 18); }
      const a = 220 * (target - memDisp[i]) - 18 * memVel[i]; memVel[i] += a * dt; memDisp[i] += memVel[i] * dt;
      arr[i * 3 + 1] = memBase[i * 3 + 1] + memDisp[i];
    }
    pos.needsUpdate = true; if ((state.frames++ & 1) === 0) membrane.geometry.computeVertexNormals();

    // studs: pin-screen rise near pointer + ripple wave + lit patterns
    const ph = hitP ? hitP.point : null;
    const ring = state.dial;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const id = i * N + j; const x = (i - 6) * PITCH, z = (j - 6) * PITCH;
      let target = 0;
      if (ph) { const d = Math.hypot(x - ph.x, z - ph.z); target += 0.004 * Math.max(0, 1 - d / 0.05) ** 2; if (d < 0.02 && studState.lift[id] < 0.0008 && target > 0.0012) audio.play('pin', d / 0.05, ptr.nx, ptr.ny); }
      if (hitM) { const mp = hitM.point; const d = Math.hypot(x - mp.x, z - mp.z); target += 0.0015 * Math.max(0, 1 - d / 0.08) ** 2; }
      for (const r of ripples) { if (r.kind !== 'studs') continue; const d = Math.hypot(x - r.x, z - r.z); const front = r.t * 0.4; target += 0.0035 * Math.exp(-Math.pow((d - front) / 0.02, 2)) * Math.exp(-r.t / 0.9); }
      const a = 180 * (target - studState.lift[id]) - 12 * studState.vel[id]; studState.vel[id] += a * dt; studState.lift[id] += studState.vel[id] * dt;
      // lit targets
      let lit = idle * 0.12 * (0.5 + 0.5 * Math.sin(Math.hypot(i - 6, j - 6) * 0.9 - t * 1.4));
      const L1 = Math.abs(i - 6) + Math.abs(j - 6);
      if (state.pattern === 1) { const on = L1 <= 6 && L1 % 2 === 0; const trace = ((t * 5) % 28); lit = on ? 0.55 + 0.45 * (Math.abs(((L1 * 4 + trace) % 28) - 14) < 4 ? 1 : 0) : 0.05; }
      if (state.pattern === 2) { const lineOn = (i - 6) <= -6 + 12 * state.howProg && Math.abs(j - 6) === 0; lit = lineOn ? 1 : (Math.abs(j - 6) === 3 && (i % 2 === 0) && (i - 6) <= -6 + 12 * state.howProg ? 0.5 : lit * 0.5); }
      const ang = state.dial * Math.PI / 6; const px = Math.sin(-ang) * 0.096, pz = -Math.cos(-ang) * 0.096; // detent marker on a ring of studs
      if (Math.hypot(x - px, z - pz) < 0.013) lit = Math.max(lit, state.interacted ? 1 : 0.0);
      studState.lit[id] += (lit - studState.lit[id]) * (1 - Math.exp(-dt * 6));
      litAttr.array[id] = studState.lit[id];
      tmp.position.set(x, 0.0135 + studState.lift[id], z); tmp.updateMatrix(); studMesh.setMatrixAt(id, tmp.matrix);
    }
    studMesh.instanceMatrix.needsUpdate = true; litAttr.needsUpdate = true;
    { const gp = studGlow.geometry.attributes.position.array, ga = studGlow.geometry.attributes.aA.array;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const id = i * N + j; gp[id * 3] = (i - 6) * PITCH; gp[id * 3 + 1] = 0.0135 + 0.0098 + studState.lift[id]; gp[id * 3 + 2] = (j - 6) * PITCH; ga[id] = studState.lit[id] * 0.55; }
      studGlow.geometry.attributes.position.needsUpdate = studGlow.geometry.attributes.aA.needsUpdate = true;
      const ip = iris.mesh.getWorldPosition(new THREE.Vector3()); irisGlow.geometry.attributes.position.array.set([ip.x, ip.y, ip.z]); irisGlow.geometry.attributes.position.needsUpdate = true;
      irisGlow.geometry.attributes.aA.array[0] = 0.35 + (mats.Iris.emissiveIntensity - 2.4) * 0.15; irisGlow.geometry.attributes.aA.needsUpdate = true; }
    { const near = lenis.scroll > anchors[anchors.length - 1] - innerHeight * 0.6; if (near && !state._closed) { state._closed = true; audio.play('close'); } if (lenis.scroll < anchors[anchors.length - 1] - innerHeight * 1.5) state._closed = false; }
    // warm the key light towards the close
    key.color.set('#ffc48a').lerp(new THREE.Color('#ffb067'), THREE.MathUtils.clamp((lenis.scroll - anchors[anchors.length - 2]) / (innerHeight * 1.2), 0, 1));
  }
  const fs = h * renderer.getPixelRatio() * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / 2; studGlow.material.uniforms.uScale.value = irisGlow.material.uniforms.uScale.value = fs;
  renderer.render(scene, camera);
}
Object.assign(state,{scene,camera,renderer,core,ptr,dent,dial,ripples,studState});
renderer.setAnimationLoop(frame);

document.querySelectorAll('.btn, .bar nav a').forEach((a) => a.addEventListener('click', () => audio.play('confirm')));
