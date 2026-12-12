import './style.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createAudio } from './audio.js';

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { paused: reduced, fps: 0, ready: false, interacted: false, beat: -1, press: 0 };
window.__thozha = state;

/* ---------- sound (opt-in; nothing plays before the user presses Sound) ---------- */
const audio = createAudio(); window.__thozha_audio = audio;
const soundBtn = document.getElementById('sound');
audio.onchange = (on) => { soundBtn.setAttribute('aria-pressed', on); soundBtn.querySelector('span').textContent = on ? 'Sound on' : 'Sound off'; };
soundBtn.addEventListener('click', () => audio.toggle());

/* ---------- renderer ---------- */
const canvas = document.getElementById('stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { document.getElementById('fallback').hidden = false; document.documentElement.dataset.ready = '1'; throw e; }
const mobile = matchMedia('(max-width: 48rem)').matches;
let dpr = Math.min(devicePixelRatio, mobile ? 1.5 : 1.75);
renderer.setPixelRatio(dpr);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const FOG = new THREE.Color('#07090D');
scene.background = FOG; scene.fog = new THREE.FogExp2(FOG, 0.055);
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.05, 120);

/* ---------- studio environment: cool strips + one soft key, baked to PMREM ---------- */
{
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: '#0a0d13', side: THREE.BackSide })));
  const panel = (w, h, col, k, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m); };
  panel(2.2, 16, '#bcd0ff', 7, [-13, 5, -4]);      // cool vertical rim strip, left
  panel(2.0, 16, '#f2f5fb', 6, [14, 4, -2]);       // neutral strip, right
  panel(14, 3, '#dfe8f7', 3.2, [0, 12, 4]);        // overhead softbox
  panel(26, 1.2, '#9fb4e6', 1.4, [0, 2, -18]);     // far horizon line: a long reflection on the floor
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.03).texture; scene.environmentIntensity = 0.85; pm.dispose();
}
const key = new THREE.DirectionalLight('#dfe8ff', 1.6); key.position.set(-5, 9, 6); scene.add(key);

/* ---------- uniforms shared by the field (and its mirror) ---------- */
const U = {
  uTime: { value: 0 }, uState: { value: 0 }, uAperture: { value: 0 }, uSpin: { value: 0 }, uLit: { value: 0 }, uPress: { value: 0 }, uListen: { value: 0 },
  uPtr: { value: new THREE.Vector3(0, 0, 0) }, uPtrVel: { value: new THREE.Vector2() },
  uTrail: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uRip: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uCenter: { value: new THREE.Vector3(0, 0, -2) },
};

const VERT_COMMON = /* glsl */`
attribute vec3 aP0; attribute vec3 aP1; attribute vec3 aP2; attribute vec3 aD1; attribute vec3 aD2; attribute vec4 aMeta; attribute vec4 aTint;
uniform float uTime, uState, uAperture, uSpin, uLit, uPress, uListen; uniform vec3 uPtr; uniform vec2 uPtrVel; uniform vec4 uTrail[10]; uniform vec4 uRip[4]; uniform vec3 uCenter;
varying float vH; varying vec3 vTint; varying float vAccent; varying float vLit;
vec3 gRoot, gR, gU, gS; vec2 gLean; float gL;
vec2 leanAt(vec2 xz, float seed){
  vec2 L = 0.05*vec2(sin(uTime*.5+xz.x*.45+seed*6.), cos(uTime*.4+xz.y*.4+seed*4.));
  vec2 d = xz - uPtr.xz; float r = length(d)+1e-4; vec2 n = d/r;
  L += -n*0.55*exp(-pow(r/2.6,2.))*(0.55+0.9*uPress);                 // blades incline toward the cursor
  L += n*0.95*(1.-smoothstep(0.,0.85+0.7*uPress,r));                   // ...and part around it
  L += uPtrVel*0.45*exp(-pow(r/1.9,2.));                               // velocity wake
  for(int i=0;i<10;i++){ vec4 tr=uTrail[i]; vec2 dd=xz-tr.xy; float rr=length(dd)+1e-4; L += (dd/rr)*tr.w*exp(-pow(rr/1.15,2.))*0.5; }
  for(int i=0;i<4;i++){ vec4 rp=uRip[i]; if(rp.w>0.){ vec2 dd=xz-rp.xy; float rr=length(dd); float w=exp(-pow((rr-rp.z*4.2)/0.6,2.)); L += (dd/(rr+1e-4))*w*rp.w*1.0*exp(-rp.z*0.9);} }
  vec2 ac = xz - uCenter.xz; L += (ac/(length(ac)+1e-3))*uAperture*(1.-smoothstep(0.,2.8,length(ac)))*1.1;
  return L;
}
mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
`;
const VERT_NORMAL = /* glsl */`
float del = aMeta.z;
float w1 = smoothstep(del*.45, del*.45+.55, clamp(uState,0.,1.));
float w2 = smoothstep(del*.45, del*.45+.55, clamp(uState-1.,0.,1.));
vec3 p2 = aP2; vec3 d2 = aD2;
vec2 q = p2.xz - uCenter.xz; q = rot2(uSpin)*q; p2.xz = q + uCenter.xz; d2.xz = rot2(uSpin)*d2.xz;
gRoot = mix(mix(aP0, aP1, w1), p2, w2);
vec3 Dm = normalize(mix(mix(vec3(0.,1.,0.), aD1, w1), d2, w2));
gL = mix(mix(aMeta.y, aMeta.y*0.62, w1), aMeta.y*(aTint.w>.5?4.2:1.9), w2);
float cd = length(aP0.xz-uCenter.xz); gL *= mix(1., 0.15+0.85*smoothstep(3.5,8.5,cd), (1.-aTint.w)*max(w1,w2));
float free = 1. - max(w1,w2)*aTint.w;           // members of the column/ring stop reacting to the cursor
gLean = leanAt(aP0.xz, aMeta.w) * (free*0.95 + 0.05);
vec3 ref = abs(Dm.y)<.99 ? vec3(0.,1.,0.) : vec3(1.,0.,0.);
vec3 Rr = normalize(cross(ref, Dm)); vec3 Ss = cross(Dm, Rr);
float yaw = aMeta.x; gR = Rr*cos(yaw) + Ss*sin(yaw); gS = cross(Dm, gR); gU = Dm;
vH = position.y;
vec3 objectNormal = normalize(gR*normal.x + gU*normal.y + gS*normal.z + vec3(-gLean.x,0.,-gLean.y)*position.y*0.7);
#ifdef USE_TANGENT
vec3 objectTangent = vec3( tangent.xyz );
#endif
`;
const VERT_BEGIN = /* glsl */`
float hh = position.y; float bend = hh*hh*gL*0.95;
vec3 transformed = gRoot + gR*position.x*1.0 + gS*position.z + gU*(position.y*gL) + vec3(gLean.x,0.,gLean.y)*bend - vec3(0.,1.,0.)*(dot(gLean,gLean)*bend*0.35);
vTint = aTint.rgb; vAccent = step(0.985, aMeta.w) * (1.-aTint.w*0.0);
float band = smoothstep(uLit - 0.12, uLit, 1.0 - clamp(gRoot.y/6.5, 0., 1.)) ;
float pulse = 0.0; for(int i=0;i<4;i++){ vec4 rp=uRip[i]; if(rp.w>0.){ float rr=length(gRoot.xz-rp.xy); pulse += exp(-pow((rr-rp.z*4.2)/0.6,2.))*rp.w*exp(-rp.z*0.9);} }
vLit = clamp(uLit>0.001 ? band*step(0.0, uLit-(1.0 - clamp(gRoot.y/6.5,0.,1.))) : 0., 0., 1.) + pulse*0.8;
`;
const FRAG_COMMON = `varying float vH; varying vec3 vTint; varying float vAccent; varying float vLit; uniform float uListen;`;

function makeMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#e6e9ef', roughness: 0.26, metalness: 0.0, clearcoat: 0.9, clearcoatRoughness: 0.09, sheen: 0.4, sheenColor: new THREE.Color('#aab8d8'), sheenRoughness: 0.5, envMapIntensity: 1.05 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_COMMON)
      .replace('#include <beginnormal_vertex>', VERT_NORMAL).replace('#include <begin_vertex>', VERT_BEGIN);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_COMMON)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb*vTint, vec3(0.9,0.2,0.3), vAccent*0.85);
        diffuseColor.rgb *= mix(0.08, 1.0, smoothstep(0.0, 0.5, vH));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.62,0.74,1.0)*vLit*(0.15+vH*1.2) + vec3(0.9,0.15,0.28)*vAccent*uListen*vH*1.4;`);
  };
  return m;
}

/* ---------- build the field from the Blender blade ---------- */
const COUNT = mobile ? 7000 : 15000;
const MEMBERS = Math.floor(COUNT * 0.62);
let field, mirror, glow;
const rnd = (() => { let s = 1337; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();

new GLTFLoader().load('/models/blade.glb', (gltf) => {
  let src; gltf.scene.traverse((o) => { if (o.isMesh && !src) src = o; });
  const g = new THREE.InstancedBufferGeometry(); g.index = src.geometry.index;
  ['position', 'normal', 'uv'].forEach((n) => g.setAttribute(n, src.geometry.attributes[n]));
  g.instanceCount = COUNT;
  const A = {}; const mk = (n, c) => { A[n] = new Float32Array(COUNT * c); g.setAttribute(n, new THREE.InstancedBufferAttribute(A[n], c)); };
  mk('aP0', 3); mk('aP1', 3); mk('aP2', 3); mk('aD1', 3); mk('aD2', 3); mk('aMeta', 4); mk('aTint', 4);
  const GOLD = 2.399963;
  const CX = U.uCenter.value.x, CZ = U.uCenter.value.z;
  for (let i = 0; i < COUNT; i++) {
    // field: dense near the cursor zone, thinning toward the fog
    const r = 0.7 + 38 * Math.pow(rnd(), 1.75), a = (rnd() - 0.5) * Math.PI * 2.0 + Math.PI * 0.5 * 0; // full disc
    const th = rnd() * Math.PI * 2; const x = Math.cos(th) * r * 0.85, z = Math.sin(th) * r - 2 + 2;
    const zz = Math.min(z, 3.2 - rnd()*0.8); A.aP0.set([x, 0, zz], i * 3);
    const hgt = 0.35 + rnd() * 0.45 + 0.25 * Math.exp(-r * 0.15); const tone = 0.9 + rnd() * 0.1;
    const member = i < MEMBERS ? 1 : 0;
    A.aMeta.set([rnd() * Math.PI * 2, hgt, rnd(), rnd()], i * 4);
    A.aTint.set([tone, tone, tone * (0.97 + 0.03 * rnd()), member], i * 4);
    // column (B): feathered, twisted, tapering tower of scales
    if (member) {
      const k = i / MEMBERS, y = Math.pow(k, 0.92) * 6.4, ang = i * GOLD + y * 0.55;
      const rad = 0.95 * (1 - 0.3 * (y / 6.4)) * (1 + 0.1 * Math.cos(3 * (ang - y * 0.35)));
      A.aP1.set([CX + Math.cos(ang) * rad, y, CZ + Math.sin(ang) * rad], i * 3);
      const el = 0.95; const dx = Math.cos(ang) * Math.cos(el) * 0.5, dz = Math.sin(ang) * Math.cos(el) * 0.5; const d = new THREE.Vector3(dx, Math.sin(el), dz).normalize();
      A.aD1.set([d.x, d.y, d.z], i * 3);
      // ring (C): tall wall around a clearing that opens toward the camera
      const t = (i / MEMBERS) * Math.PI * 2; const keep = Math.abs(Math.atan2(Math.sin(t - Math.PI * 0.5), Math.cos(t - Math.PI * 0.5)));
      const rr = 3.0 + 0.18 * Math.sin(i * 12.9898) ; const gap = keep < 0.5 ? 1 + (0.5 - keep) * 1.2 : 1;
      A.aP2.set([CX + Math.cos(t) * rr * gap, 0, CZ + Math.sin(t) * rr * gap], i * 3);
      const dd = new THREE.Vector3(-Math.cos(t) * 0.16, 1, -Math.sin(t) * 0.16).normalize(); A.aD2.set([dd.x, dd.y, dd.z], i * 3);
      A.aMeta[i * 4 + 2] = Math.min(1, Math.abs(k - 0.0) * 0.9 + rnd() * 0.25);  // morph delay: bottom-up wave
    } else { A.aP1.set([x, 0, z], i * 3); A.aP2.set([x, 0, z], i * 3); A.aD1.set([0, 1, 0], i * 3); A.aD2.set([0, 1, 0], i * 3); }
  }
  const mat = makeMaterial();
  field = new THREE.Mesh(g, mat); field.frustumCulled = false; scene.add(field);
  // reflection: mirrored copy beneath a dark glossy floor (cheap planar reflection, fully dynamic)
  const g2 = g.clone(); g2.instanceCount = Math.floor(COUNT * (mobile ? 0.4 : 0.5));
  mirror = new THREE.Mesh(g2, mat); mirror.scale.y = -1; mirror.frustumCulled = false; scene.add(mirror);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: '#06080c', roughness: 0.18, metalness: 0.0, transparent: true, opacity: 0.86, envMapIntensity: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.0005; scene.add(floor);
  // a lens of cold light on the floor, visible when the field parts ('sees')
  const lensTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(230,238,255,.9)'); gr.addColorStop(.35, 'rgba(160,185,240,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: lensTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(CX, 0.02, CZ); scene.add(glow);
  state.ready = true; document.documentElement.dataset.ready = '1';
});

/* ---------- pointer physics (JS side keeps smoothed cursor, wake trail, ripples) ---------- */
const ptr = { nx: 0, ny: 0, in: false, down: false, speed: 0 };
const ray = new THREE.Raycaster(); const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const hit = new THREE.Vector3(); const v2 = new THREE.Vector2();
const ptrS = new THREE.Vector3(0, 0, 0); const ptrVel = new THREE.Vector2(); let trailI = 0, trailT = 0;
const ripples = [];
function addRipple(x, z, amp) { ripples.push({ x, z, t: 0, amp }); if (ripples.length > 4) ripples.shift(); }
addEventListener('pointermove', (e) => { ptr.nx = (e.clientX / innerWidth) * 2 - 1; ptr.ny = -(e.clientY / innerHeight) * 2 + 1; ptr.in = true; });
addEventListener('pointerdown', (e) => {
  if (e.target.closest && e.target.closest('a,button,nav')) return;
  if (!state.interacted) audio.play('activate');
  state.interacted = true; document.getElementById('hint').style.opacity = 0;
  ptr.down = true; audio.play('press', ptr.nx, ptr.ny); addRipple(ptrS.x, ptrS.z, 1.0);
});
const up = () => { if (ptr.down) { ptr.down = false; addRipple(ptrS.x, ptrS.z, 0.7); audio.play('transform'); } };
addEventListener('pointerup', up); addEventListener('pointercancel', up);

/* ---------- scroll: one Lenis loop, camera poses with per-pose scene parameters ---------- */
const lenis = new Lenis({ lerp: 0.085, smoothWheel: !reduced, duration: 1.2 });
lenis.on('scroll', ScrollTrigger.update); gsap.ticker.lagSmoothing(0);
//        camera position           look-at            fov  state lit  aperture fog   spin
const poses = [
  { p: [0, 2.6, 9.5], t: [0, 0.5, -3], f: 38, s: 0, lit: 0, ap: 0, fog: 0.05, spin: 0 },      // hero
  { p: [0.4, 0.55, 5.4], t: [0, 0.7, -3], f: 38, s: 0, lit: 0, ap: 0, fog: 0.055, spin: 0 },   // listens
  { p: [0, 0.8, 3.6], t: [0, 0.4, -2], f: 34, s: 0, lit: 0, ap: 1, fog: 0.05, spin: 0 },       // sees
  { p: [4.2, 2.5, 4.0], t: [0, 2.6, -2], f: 34, s: 1, lit: 0, ap: 0, fog: 0.05, spin: 0 },     // does it for you: column forms
  { p: [-3.4, 3.4, 3.0], t: [0, 3.2, -2], f: 34, s: 1, lit: 1, ap: 0, fog: 0.05, spin: 0 },    // never forgets: light climbs the column
  { p: [0.4, 9.5, 3.2], t: [0, 0, -2], f: 40, s: 2, lit: 0, ap: 0, fog: 0.05, spin: 0.4 },     // knows which tool: ring
  { p: [5.0, 1.3, 6.5], t: [0, 1.2, -2], f: 36, s: 2, lit: 0, ap: 0, fog: 0.085, spin: 1.6 },  // works while you don't
  { p: [0, 15, -1.2], t: [0, 0, -2], f: 34, s: 2, lit: 0, ap: 0, fog: 0.06, spin: 2.0 },        // showcase
  { p: [0, 1.1, 7.5], t: [0, 1.0, -5], f: 36, s: 0, lit: 0, ap: 0, fog: 0.05, spin: 2.0 },      // how it works
  { p: [0, 1.7, 14.5], t: [0, 2.0, -2], f: 32, s: 1, lit: 0, ap: 0, fog: 0.045, spin: 2.0 },    // closing
];
let anchors = []; const sec = (id) => document.getElementById(id);
function measure() {
  const vh = innerHeight; const f = sec('features'), fy = f.offsetTop, fh = Math.max(1, f.offsetHeight - vh);
  anchors = [0]; for (let i = 0; i < 6; i++) anchors.push(fy + ((i + 0.5) / 6) * fh);
  const s = sec('arc-core'), h = sec('how'), c = sec('closing');
  anchors.push(s.offsetTop + s.offsetHeight * 0.3, h.offsetTop + h.offsetHeight * 0.4, c.offsetTop + c.offsetHeight * 0.5 - vh * 0.5);
  for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
  measure.fy = fy; measure.fh = fh;
}
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const cur = { p: new THREE.Vector3(...poses[0].p), t: new THREE.Vector3(...poses[0].t), f: 36, s: 0, lit: 0, ap: 0, fog: 0.05, spin: 0 };
const tg = { p: new THREE.Vector3(), t: new THREE.Vector3(), f: 36, s: 0, lit: 0, ap: 0, fog: 0.05, spin: 0 };
const tmpA = new THREE.Vector3();
function scrollPose(y) {
  let i = 0; while (i < anchors.length - 2 && y > anchors[i + 1]) i++;
  const a = anchors[i], b = anchors[i + 1], t = ease(THREE.MathUtils.clamp((y - a) / (b - a), 0, 1)); const A = poses[i], B = poses[i + 1];
  tg.p.set(...A.p).lerp(tmpA.set(...B.p), t); tg.t.set(...A.t).lerp(tmpA.set(...B.t), t);
  for (const k of ['f', 's', 'lit', 'ap', 'fog', 'spin']) tg[k] = A[k] + (B[k] - A[k]) * t;
  const fp = THREE.MathUtils.clamp((y - measure.fy) / measure.fh, 0, 0.9999);
  const inF = y >= measure.fy - 1 && y <= measure.fy + measure.fh + innerHeight * 0.5;
  state.beat = inF ? Math.floor(fp * 6) : -1;
}
const beatEls = [...document.querySelectorAll('.beat')]; let lastBeat = -2;
function updateBeats() {
  if (state.beat === lastBeat) return;
  if (lastBeat !== -2) { audio.play('beat', state.beat > lastBeat ? 1 : -1); if (state.beat === 2 || state.beat === 4) audio.play('transform'); }
  lastBeat = state.beat; beatEls.forEach((el, i) => el.classList.toggle('on', i === state.beat));
}

/* arc ticks + kolam line + pause */
{
  const g = document.getElementById('ticks'); let s = '';
  for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2, l = i % 10 === 0 ? 16 : 7; s += `<line x1="${Math.sin(a) * 270}" y1="${-Math.cos(a) * 270}" x2="${Math.sin(a) * (270 - l)}" y2="${-Math.cos(a) * (270 - l)}"/>`; }
  g.innerHTML = s;
  const kl = document.getElementById('kline'); const len = kl.getTotalLength(); kl.style.strokeDasharray = len; kl.style.strokeDashoffset = reduced ? 0 : len;
  if (!reduced) gsap.to(kl, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '.how', start: 'top 70%', end: 'bottom 70%', scrub: 0.6 } });
}
const pauseBtn = document.getElementById('pause');
const syncPause = () => { document.documentElement.classList.toggle('paused', state.paused); pauseBtn.textContent = state.paused ? 'Play motion' : 'Pause motion'; };
pauseBtn.addEventListener('click', () => { state.paused = !state.paused; syncPause(); setTimeout(() => { measure(); ScrollTrigger.refresh(); }, 50); }); syncPause();

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; measure(); ScrollTrigger.refresh();
}
addEventListener('resize', resize); resize();
document.querySelectorAll('.btn, .bar nav a').forEach((a) => a.addEventListener('click', () => audio.play('confirm')));

/* ---------- main loop ---------- */
const timer = new THREE.Timer(); let fpsT = 0, fpsN = 0, slow = 0; let lastScroll = 0, scrollVel = 0;
function frame(time) {
  lenis.raf(time); timer.update(time); const dt = Math.min(timer.getDelta(), 1 / 30); const t = timer.getElapsed();
  fpsT += dt; fpsN++; if (fpsT > 1) { state.fps = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; }
  scrollPose(lenis.scroll); updateBeats();
  const k = reduced ? 1 : 1 - Math.exp(-dt * 4.2);
  cur.p.lerp(tg.p, k); cur.t.lerp(tg.t, k); for (const q of ['f', 's', 'lit', 'ap', 'fog', 'spin']) cur[q] += (tg[q] - cur[q]) * k;
  // cursor parallax: the camera drifts a hand's width toward the pointer
  const px = ptr.in ? ptr.nx : 0, py = ptr.in ? ptr.ny : 0;
  camera.position.set(cur.p.x + px * 0.45, cur.p.y + py * 0.18, cur.p.z); camera.lookAt(cur.t); camera.fov = cur.f; camera.updateProjectionMatrix();
  scene.fog.density = cur.fog;
  if (state.ready) {
    // pointer -> ground
    v2.set(ptr.nx, ptr.ny); ray.setFromCamera(v2, camera);
    if (ptr.in && ray.ray.intersectPlane(plane, hit)) { hit.x = THREE.MathUtils.clamp(hit.x, -22, 22); hit.z = THREE.MathUtils.clamp(hit.z, -30, 14); }
    else hit.copy(ptrS);
    const kk = 1 - Math.exp(-dt * 9); const ox = ptrS.x, oz = ptrS.z;
    ptrS.x += (hit.x - ptrS.x) * kk; ptrS.z += (hit.z - ptrS.z) * kk;
    const vx = (ptrS.x - ox) / Math.max(dt, 1e-3), vz = (ptrS.z - oz) / Math.max(dt, 1e-3);
    ptrVel.x += (THREE.MathUtils.clamp(vx * 0.05, -1.2, 1.2) - ptrVel.x) * 0.2; ptrVel.y += (THREE.MathUtils.clamp(vz * 0.05, -1.2, 1.2) - ptrVel.y) * 0.2;
    ptr.speed = Math.hypot(vx, vz);
    audio.friction(Math.min(6, ptr.speed * 0.35) * (state.interacted ? 1 : 0)); // soft sweeping air under fast gestures (silent until Sound is on)
    // wake trail
    trailT += dt; if (trailT > 0.045) { trailT = 0; U.uTrail.value[trailI % 10].set(ptrS.x, ptrS.z, 0, Math.min(1.1, ptr.speed * 0.09)); trailI++; }
    for (const tr of U.uTrail.value) tr.w *= Math.pow(0.12, dt);
    // press spring
    state.press += ((ptr.down ? 1 : 0) - state.press) * (1 - Math.exp(-dt * (ptr.down ? 5 : 3)));
    // ripples (clicks + a periodic 'listening' pulse on the first beat)
    if (state.beat === 0 && !state.paused && Math.floor(t * 0.5) !== state._pulse) { state._pulse = Math.floor(t * 0.5); addRipple(U.uCenter.value.x, U.uCenter.value.z + 2, 0.8); }
    for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].t += dt; if (ripples[i].t > 3.2) ripples.splice(i, 1); }
    for (let i = 0; i < 4; i++) { const r = ripples[i]; U.uRip.value[i].set(r ? r.x : 0, r ? r.z : 0, r ? r.t : 0, r ? r.amp : 0); }
    U.uTime.value = state.paused ? U.uTime.value : t; U.uState.value = cur.s; U.uAperture.value = cur.ap; U.uLit.value = cur.lit * 1.0; U.uSpin.value = state.paused ? U.uSpin.value : t * 0.06 + cur.spin * 0; U.uPress.value = state.press;
    U.uListen.value = state.paused ? 0.6 : 0.5 + 0.5 * Math.sin(t * 1.4);
    U.uPtr.value.copy(ptrS); U.uPtrVel.value.copy(ptrVel);
    U.uSpin.value = (cur.s > 1.2 ? t * 0.05 * Math.max(0, cur.spin) : 0) + U.uSpin.value * 0;
    if (glow) { glow.material.opacity = cur.ap * 0.9; }
    // the closing resolution plays once when the page reaches the final section
    const near = lenis.scroll > anchors[anchors.length - 1] - innerHeight * 0.6;
    if (near && !state._closed) { state._closed = true; audio.play('close'); } if (lenis.scroll < anchors[anchors.length - 1] - innerHeight * 1.5) state._closed = false;
    // adaptive quality: step the pixel ratio down on sustained slow frames (never mid-interaction jumps)
    if (dt > 1 / 28) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 90 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); slow = 0; }
  }
  renderer.render(scene, camera);
}
Object.assign(state, { scene, camera, renderer, U, ptr, ripples });
renderer.setAnimationLoop(frame);
