import * as THREE from 'three';
import { ease, seg, wetFloor, makeLaptop, glowTex, lerp, rng } from '../common.js';

const SAMPLES = [
  { label: 'Open the CAD file from yesterday', text: 'Open the CAD file from yesterday.', kind: 'task' },
  { label: 'Research bearings for my hexapod', text: 'Research bearings for my hexapod and draft a summary.', kind: 'task' },
  { label: 'How was my day looking?', text: 'How was my day looking?', kind: 'talk' },
];
export { SAMPLES };
const SPEED = 3.2, ORIGIN = -5.6, TARGET = 0.2, RINGS = 34, PTS = 120;

export function build({ env, shared }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#080709'); scene.fog = new THREE.FogExp2('#080709', 0.05); scene.environment = env; scene.environmentIntensity = 0.3;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  const lap = makeLaptop(shared.screen); lap.setOpen(1); lap.group.position.set(0.6, 0, 0); lap.group.rotation.y = -1.25; scene.add(lap.group); // faces the voice
  scene.add(wetFloor(0, 80, 0.2));
  // floor rings centred on the speaker, as if sound marks the room
  const fc = document.createElement('canvas'); fc.width = fc.height = 512; const g = fc.getContext('2d'); g.strokeStyle = 'rgba(232,189,131,.5)'; for (let i = 1; i < 9; i++) { g.lineWidth = i % 3 ? 1 : 2.5; g.beginPath(); g.arc(256, 256, i * 28, 0, 7); g.stroke(); }
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fc), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); decal.rotation.x = -Math.PI / 2; decal.position.set(ORIGIN, 0.01, 0); scene.add(decal);
  const origin = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ffcf94', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); origin.position.set(ORIGIN, 1.5, 0); origin.scale.set(1.6, 1.6, 1); scene.add(origin);
  const oLight = new THREE.PointLight('#ffb36b', 20, 12, 1.6); oLight.position.copy(origin.position); scene.add(oLight);
  const key = new THREE.SpotLight('#cfd9ff', 80, 24, 0.5, 0.8, 1.5); key.position.set(4, 6, 6); key.target.position.set(2, 1, 0); scene.add(key, key.target);
  // wavefronts
  const rings = [], mat = (i) => new THREE.LineBasicMaterial({ color: new THREE.Color().setHSL(0.1 + (i / RINGS) * 0.45, 0.8, 0.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < RINGS; i++) { const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(PTS * 3), 3)); const l = new THREE.LineLoop(geo, mat(i)); l.frustumCulled = false; scene.add(l); rings.push(l); }
  const S = { sample: -1, t0: 0, words: [], arrived: 0 };
  const envAt = (tt) => { // speech amplitude at emission time tt
    if (S.sample < 0 || tt < 0) return 0; const w = S.words; const i = Math.floor(tt / 0.36); if (i >= w.length) return 0; const f = (tt - i * 0.36) / 0.36; if (f > 0.82) return 0;
    return (0.35 + 0.65 * Math.abs(Math.sin(f * 3.14159 * (1 + (w[i].length > 4)) * 1.5))) * Math.min(1, (i + 1) / 2 + 0.3);
  };
  const R = rng(3);
  return {
    steps: 1, scene, camera, lap, samples: SAMPLES, S,
    speak(i, now) { S.sample = i; S.t0 = now; S.words = SAMPLES[i].text.split(' '); S.kind = SAMPLES[i].kind; },
    update(t, dt, P, k, pointer) {
      const el = t - S.t0, len = SPEED > 0 ? (TARGET - ORIGIN) : 1;
      const scr = shared.screen.st; scr.power = 1; scr.listen = Math.max(0, Math.min(1, envAt(el - len / SPEED)));
      // idle breathing glow even before speaking
      const amp0 = S.sample < 0 ? 0.1 + 0.05 * Math.sin(t * 2) : envAt(el);
      origin.scale.setScalar(1.3 + amp0 * 1.8); oLight.intensity = 14 + amp0 * 90;
      // transcript appears as the wave reaches the screen
      const arrive = el - len / SPEED; const wc = S.sample < 0 ? 0 : Math.max(0, Math.min(S.words.length, Math.floor(arrive / 0.36) + 1));
      if (S.sample >= 0) { scr.transcript = S.words.slice(0, wc).join(' '); scr.status = wc >= S.words.length ? 'UNDERSTOOD' : wc > 0 ? 'HEARING' : 'LISTENING'; } else { scr.transcript = 'Pick something to say, or just listen.'; scr.status = 'LISTENING'; }
      shared.screen.draw(t); lap.glow.intensity = 5;
      rings.forEach((l, i) => {
        const age = ((t * SPEED * 0.9 + i * (len / RINGS)) % len), d = age, emit = el - d / SPEED, a = S.sample < 0 ? 0.04 : envAt(emit);
        const x = ORIGIN + d, rad = 0.3 + d * 0.16 + a * 0.5, p = l.geometry.attributes.position.array;
        for (let j = 0; j < PTS; j++) {
          const th = (j / PTS) * 6.2832, wob = 1 + a * 0.55 * Math.sin(th * 7 + emit * 9) * Math.sin(th * 3 - t) + 0.03 * Math.sin(th * 5 + i);
          p[j * 3] = x; p[j * 3 + 1] = 1.5 + Math.cos(th) * rad * wob; p[j * 3 + 2] = Math.sin(th) * rad * wob;
        }
        l.geometry.attributes.position.needsUpdate = true;
        const fade = Math.min(1, d / 0.8) * Math.min(1, (len - d) / 1.5); l.material.opacity = Math.min(1, (0.04 + a * 1.1) * fade);
      });
      camera.position.set(lerp(-1.2, 0.2, 0.5) + pointer.x * 1.2, 2.6 + pointer.y * 0.5, 8.6); camera.lookAt(-2.0, 1.2, 0);
    },
  };
}
