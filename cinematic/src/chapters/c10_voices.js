import * as THREE from 'three';
import { easeIO, seg, lerp, Spring, PAL } from '../core/kit.js';
import { makePresenter } from './presenter.js';
import { makeStageSet } from './env_sets.js';
import { mirrorFloor, lightShaft } from './env_hall.js';
import { chips } from './ui.js';

/* 10 — Voice personalisation (grounded: Gemini Live prebuilt voices Charon (default), Puck, Kore, Fenrir,
   Aoede; offline Kokoro voices with language/gender prefixes and a speed setting; Piper, system voice,
   ElevenLabs providers). Two presenters stand on a round dais in an authored voice stage (blender/
   build_sets.py: curved plaster wall, backlit oculus halo, two warm arched alcoves, dado line, ceiling
   ring; no fins) with real key lights, cool rim lights from behind, contact shadows and a floor reflection.
   Each represents a sample voice personality, not a body for Thozha. The selected one speaks (authored
   viseme morph targets when the GLB carries them, jaw bone otherwise); the other listens: breathing, blinking,
   glances at the speaker, weight shift. */
const blob = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 3, 64, 64, 62); r.addColorStop(0, 'rgba(0,0,0,.9)'); r.addColorStop(.5, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#040304'); scene.fog = new THREE.FogExp2('#06050a', 0.035);
  scene.environment = ctx.env.loft || ctx.env.studio; scene.environmentIntensity = 0.3;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.03, 120);
  const set = makeStageSet(scene, { y: 0, z: -0.2 });
  const mirror = mirrorFloor(scene, ctx, { y: 0.004, size: 14, tint: '#ffd9b8', gain: 0.28, blur: 0.004, base: '#050406', fade: 0.06 });
  const hemi = new THREE.HemisphereLight('#3a3550', '#0a0806', 0.5); scene.add(hemi);
  const halo = new THREE.SpotLight('#ffe2c4', 5, 18, 0.5, 0.9, 1.4); halo.position.set(0, 2.7, -6.2); halo.target.position.set(0, 1.2, 0); scene.add(halo, halo.target);   // the oculus lights the presenters from behind
  const alcL = new THREE.PointLight('#ffb36b', 3.5, 8, 1.8); alcL.position.set(-3.1, 1.6, -5.2); const alcR = alcL.clone(); alcR.position.x = 3.1; scene.add(alcL, alcR);
  const ringL = new THREE.PointLight('#8fa6ff', 2, 6, 1.8); ringL.position.set(0, 4.6, 0); scene.add(ringL);
  const shaft = lightShaft({ color: '#ffe2c4', len: 5.4, r0: 0.2, r1: 1.7, opacity: 0.16 }); shaft.position.set(0, 5.4, 0.1); scene.add(shaft);
  const people = {}; let sel = 'f', line = null, fast = false;
  const spots = {}, contact = {};
  const blobTex = blob();
  [['f', -0.75], ['m', 0.75]].forEach(([w, x]) => {
    const key = new THREE.SpotLight(w === 'f' ? '#ffe6d0' : '#e6ecff', 30, 9, 0.36, 0.7, 1.4); key.position.set(x + 0.9, 3.6, 3.2); key.target.position.set(x, 1.0, 0); key.castShadow = ctx.quality() === 'high'; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.radius = 3; scene.add(key, key.target); spots[w] = key;
    const rim = new THREE.SpotLight(w === 'f' ? '#ffd0a0' : '#9db4ff', 26, 9, 0.4, 0.6, 1.4); rim.position.set(x - 0.9 * Math.sign(x), 3.4, -2.6); rim.target.position.set(x, 1.3, 0); scene.add(rim, rim.target);
    const cs = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.75), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false })); cs.rotation.x = -Math.PI / 2; cs.position.set(x, 0.108, 0.02); cs.renderOrder = 3; scene.add(cs); contact[w] = cs;
    makePresenter(w, { height: w === 'f' ? 1.68 : 1.8 }).then((p) => { people[w] = p; p.group.position.set(x, 0.1, 0); p.group.rotation.y = w === 'f' ? 0.2 : -0.2; scene.add(p.group); });
  });
  const face = new THREE.PointLight('#ffd8bf', 0.5, 2, 2); face.position.set(0, 1.6, 1.2); scene.add(face);
  const speak = (who, quick) => { sel = who; fast = quick; line = `${who}_${quick ? 'fast' : 'normal'}`; ctx.speech.play(line, who === 'f' ? 'Female sample voice' : 'Male sample voice'); };
  const sx = new Spring(20, 8);
  return {
    steps: 2, goals: [0.4, 1], scene, camera, assets: ['presenter_f', 'presenter_m', 'env_stage'], kRate: 1.1,
    post: { grade: { sh: [0.92, 0.97, 1.1], hi: [1.04, 1.0, 0.95], sat: 0.95, haze: [0.2, 0.3, 0.6] }, bloom: 0.45, threshold: 0.85, radius: 0.5 },
    isReady: () => !!people.f && !!people.m && set.ready,
    dispose: () => mirror.dispose?.(),
    copy: [
      { title: 'Choose how Thozha sounds.', text: 'Gemini Live offers voices such as Charon, Puck, Kore, Fenrir and Aoede. Offline engines add more, in many languages.', pos: 'left', badge: 'Presenters illustrate voice personalities. Sample voices are synthetic stand-ins, not the Gemini voices.' },
      { title: 'Language and pace, too.', text: 'Kokoro voices carry language and gender, with an adjustable speed. Switching voice reconnects the live session.', pos: 'left' },
    ],
    enter() { chips(ctx, 'Hear a sample', ['Female · relaxed', 'Female · faster', 'Male · relaxed', 'Male · faster'], (i) => speak(i < 2 ? 'f' : 'm', i % 2 === 1), { selected: 0 }); setTimeout(() => speak('f', false), 1200); },
    exit() { ctx.speech.stop(); },
    demo() { speak('f', false); },
    update({ t, dt, k, pointer, exit, speech }) {
      set.glows?.forEach((m) => { if (m.userData.b0 === undefined) m.userData.b0 = m.emissiveIntensity; m.emissiveIntensity = m.userData.b0 * (0.9 + 0.1 * Math.sin(t * 0.7)); });
      for (const w of ['f', 'm']) { const p = people[w]; if (!p) continue; const me = speech.id && speech.id.startsWith(w + '_');
        p.update(t + (w === 'm' ? 3.1 : 0), dt, { open: me ? speech.open : 0, spread: me ? speech.spread : 0, talk: me && speech.open > 0.04 ? 1 : 0, lookAt: { x: me ? 0 : (w === 'f' ? 0.35 : -0.35) * (speech.id ? 1 : 0.2), y: 0.05 } });
        spots[w].intensity = lerp(spots[w].intensity, sel === w ? 36 : 14, 0.06); contact[w].material.opacity = 0.9; }
      sx.t = pointer.x; const px = sx.step(dt);
      const narrow = camera.aspect < 1 ? 1.9 : 1; const target = sel === 'f' ? -0.75 : 0.75; const close = easeIO(seg(k, 0.4, 1));
      const fx = lerp(0, target, 0.35 + close * 0.4);
      camera.position.set(fx + px * 0.25, lerp(1.32, 1.55, close), lerp(4.7, 2.5, close) * narrow - Math.max(0, exit) * 1.5);
      camera.lookAt(fx * 1.1 + (camera.aspect > 1.2 ? -0.35 * (1 - close) : 0), lerp(0.98, 1.45, close), 0); camera.fov = lerp(34, 26, close) + Math.max(0, exit) * 18; camera.updateProjectionMatrix();
      if (window.__cam) { camera.position.fromArray(window.__cam); camera.lookAt(...window.__cam.slice(3, 6)); camera.fov = window.__cam[6] || 40; camera.updateProjectionMatrix(); } // DBG
    },
  };
}
