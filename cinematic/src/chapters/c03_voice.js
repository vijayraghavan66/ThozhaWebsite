import * as THREE from 'three';
import { ease, easeIO, seg, lerp, Spring, glowSprite } from '../core/kit.js';
import { makeLab, makeLaptopModel } from './lab.js';
import { LAP_ROT } from './c02_laptop.js';
import { FLOOR_Y } from './env_hall.js';
import { makeHud } from './hud.js';
import { makePresenter } from './presenter.js';

/* 03 — Speak naturally
   A person stands at the desk and speaks. Their real recorded line (sample voice) drives three things
   at once: the face (morph targets / jaw bone), real expanding pressure wavefronts (spherical caps
   emitted from the mouth at the speech amplitude, travelling at a visual speed of sound, thinning with
   distance) that arrive at the laptop's microphone and ripple on the deck, and the HUD transcript, word
   by word, when the wavefront arrives. Same hall, desk and laptop pose as chapter 2.
   The visitor chooses which request is spoken. Then the camera pushes into the microphone grille. */
const SAMPLES = [
  { id: 'req_build', label: 'Build me a portfolio website', kind: 'task' },
  { id: 'req_research', label: 'Research bearings for my hexapod', kind: 'task' },
  { id: 'req_talk', label: 'How are you today?', kind: 'talk' },
];
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020305'); scene.fog = new THREE.FogExp2('#03050a', 0.1);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.25;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 60);
  const lab = makeLab(scene, ctx); const D = lab.deskTop; lab.kit.origin.copy(D); lab.setLit(1);
  const hud = makeHud(); let lap = null, person = null;
  makeLaptopModel(hud).then((l) => { lap = l; l.group.position.copy(D); l.group.rotation.y = LAP_ROT; l.setOpen(1); l.setMark(0.5); scene.add(l.group); });
  const PX = D.x - 0.58, PZ = D.z + 0.66;
  makePresenter('m', { height: 1.78 }).then((p) => { person = p; p.group.position.set(PX, FLOOR_Y, PZ); p.group.rotation.y = 2.25; scene.add(p.group); });
  // grounding: soft contact shadow under the feet (the floor is a reflector, so the real shadow map alone is too faint)
  const cs = document.createElement('canvas'); cs.width = cs.height = 128; { const g = cs.getContext('2d'); const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.55, 'rgba(0,0,0,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cs), transparent: true, depthWrite: false, toneMapped: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.set(PX + 0.02, FLOOR_Y + 0.003, PZ); contact.renderOrder = 3; scene.add(contact);
  const key = new THREE.SpotLight('#ffe2c4', 5, 7, 0.5, 0.9, 1.5); key.position.set(D.x + 1.1, D.y + 2.1, D.z + 2.1); key.target.position.set(PX, FLOOR_Y + 1.0, PZ); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.radius = 3; scene.add(key, key.target);
  const rim = new THREE.SpotLight('#86a0ff', 14, 7, 0.5, 0.7, 1.4); rim.position.set(PX - 1.2, 1.9, PZ - 1.5); rim.target.position.set(PX, FLOOR_Y + 1.1, PZ); scene.add(rim, rim.target);
  const kick = new THREE.SpotLight('#ffcf9e', 3, 4, 0.5, 0.8, 1.6); kick.position.set(PX + 0.1, 0.6, PZ + 1.6); kick.target.position.set(PX, FLOOR_Y + 0.5, PZ); scene.add(kick, kick.target);
  const face = new THREE.PointLight('#92aaff', 0.5, 1.4, 2); scene.add(face); // screen light on the face
  const fill = new THREE.HemisphereLight('#334066', '#0a0806', 0.3); scene.add(fill);

  /* Pressure wavefronts: N spherical caps (cone half-angle ~38 deg around the mouth->mic axis) emitted from the
     mouth. Cap i was emitted i*DT seconds ago with the speech amplitude of that moment, and has grown to
     radius C*i*DT. Amplitude also falls off as 1/r (energy spreading), so the field reads as sound, not a ribbon. */
  const N = 14, DT = 0.075, C = 1.35, THETA = 0.66;
  const capG = new THREE.SphereGeometry(1, 40, 10, 0, Math.PI * 2, 0, THETA);
  const amp = new Float32Array(N), age = new Float32Array(N);
  capG.setAttribute('aAmp', new THREE.InstancedBufferAttribute(amp, 1)); capG.setAttribute('aAge', new THREE.InstancedBufferAttribute(age, 1));
  const capM = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uTh: { value: THETA } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute float aAmp; attribute float aAge; uniform float uT, uTh; varying float vA; varying float vAge; varying float vTh; varying float vF; varying float vPh;
      void main(){ vec3 p = position; float th = acos(clamp(p.y, -1., 1.)); vTh = th / uTh; vPh = atan(p.z, p.x);
        vec4 w = instanceMatrix * vec4(p, 1.); vec4 mv = modelViewMatrix * w; vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal); vec3 v = normalize(-mv.xyz);
        vF = pow(1. - abs(dot(n, v)), 1.2); vA = aAmp; vAge = aAge; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; varying float vAge; varying float vTh; varying float vF; varying float vPh; uniform float uT;
      void main(){ float edge = 1. - smoothstep(0.35, 1.0, vTh); float sp = 0.82 + 0.18 * sin(vPh * 14. + uT * 2.); float spokes = 0.92 + 0.08 * sin(vPh * 40. - vAge * 9.);
        float a = vA * edge * (0.18 + 0.82 * vF) * sp * spokes / (1. + vAge * 1.1);
        vec3 col = mix(vec3(1., .78, .52), vec3(.57, .67, 1.), smoothstep(0., 1.4, vAge)); gl_FragColor = vec4(col * a, a); }`,
  });
  const caps = new THREE.InstancedMesh(capG, capM, N); caps.frustumCulled = false; scene.add(caps);
  // arrival ripples on the deck around the microphone (rings expand when a wavefront reaches it)
  const RR = 4, ringG = new THREE.RingGeometry(0.985, 1, 64); const ramp = new Float32Array(RR), rph = new Float32Array(RR);
  ringG.setAttribute('aA', new THREE.InstancedBufferAttribute(ramp, 1)); ringG.setAttribute('aP', new THREE.InstancedBufferAttribute(rph, 1));
  const ringM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute float aA; attribute float aP; varying float vA; void main(){ vA = aA * (1. - aP); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(vec3(.57,.67,1.) * vA * 1.4, vA); }' });
  const ripples = new THREE.InstancedMesh(ringG, ringM, RR); ripples.frustumCulled = false; scene.add(ripples);
  const micGlow = glowSprite('#92aaff', 0.05, 0); scene.add(micGlow);
  const mouthGlow = glowSprite('#ffd2a0', 0.05, 0); scene.add(mouthGlow);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), qd = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const mouth = new THREE.Vector3(), mic = new THREE.Vector3(), tmp = new THREE.Vector3();
  const hist = []; // [time, open]
  const sx = new Spring(30, 9), sy = new Spring(30, 9);
  let chosen = 0, said = false, wordsShown = 0, lastRip = -9, ripI = 0; const ripT = new Array(RR).fill(-9);
  const speak = (i) => { chosen = i; said = true; hist.length = 0; ctx.speech.play(SAMPLES[i].id, 'Sample visitor voice'); ctx.audio.play('press'); ctx.live.textContent = ''; };
  const ui = () => {
    const box = ctx.ui; box.replaceChildren(); const lab0 = document.createElement('span'); lab0.className = 'lab'; lab0.textContent = 'Choose what the person says'; box.append(lab0);
    SAMPLES.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = '“' + s.label + '”'; b.setAttribute('aria-pressed', i === chosen && said ? 'true' : 'false'); b.onclick = () => { speak(i); box.querySelectorAll('.chip').forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); }; box.append(b); });
  };
  return {
    steps: 2, goals: [0.45, 1], scene, camera, assets: ['laptop', 'hall', 'presenter_m'], kRate: 1.2,
    post: { grade: { sh: [0.93, 0.98, 1.08], hi: [1.05, 1.0, 0.94], sat: 0.95, haze: [0.2, 0.3, 0.6] }, bloom: 0.75, threshold: 0.7, radius: 0.6 },
    isReady: () => !!lap && !!person && lab.ready, SAMPLES,
    dispose: () => lab.floor?.dispose(),
    get chosen() { return SAMPLES[chosen]; },
    copy: [
      { title: 'Speak naturally.', text: 'No commands to memorise. You talk to it the way you would talk to a friend sitting next to you.', pos: 'topright', badge: 'Sample recorded with a synthetic voice. Your microphone is never used.' },
      { title: 'Sound becomes words.', text: 'The voice reaches the microphone and becomes a live transcript. Gemini Live hears it in real time.', pos: 'topright' },
    ],
    enter() { said = false; wordsShown = 0; ui(); setTimeout(() => { if (!said) speak(0); }, ctx.reduced ? 200 : 1600); },
    exit() { ctx.speech.stop(); },
    demo() { if (!said) speak(0); },
    update({ t, dt, k, pointer, speech, exit }) {
      capM.uniforms.uT.value = t; lab.haze.userData.tick(t);
      const talking = speech.id === SAMPLES[chosen].id ? speech : { open: 0, spread: 0, words: 0 };
      if (person) {
        person.update(t, dt, { open: talking.open, spread: talking.spread, talk: talking.open > 0.05 ? 1 : 0, lookAt: { x: 0.1, y: 0.15 } });
        person.mouthWorld(mouth);
        face.position.copy(mouth).lerp(D, 0.4); face.position.y = mouth.y;
      }
      if (lap) { lap.screen.getWorldPosition(mic); mic.y = D.y + 0.012; const fwd = tmp.set(0, 0, 1).applyAxisAngle(up, LAP_ROT); mic.addScaledVector(fwd, 0.035); }
      hist.push([t, talking.open]); while (hist.length && hist[0][0] < t - 2.5) hist.shift();
      const len = mouth.distanceTo(mic) || 1;
      const dir = tmp.copy(mic).sub(mouth).normalize(); q.setFromUnitVectors(up, dir);
      const sampleAt = (te) => { for (let j = hist.length - 1; j >= 0; j--) if (hist[j][0] <= te) return hist[j][1]; return 0; };
      for (let i = 0; i < N; i++) {
        const ag = i * DT, r = Math.max(0.02, C * ag + (t % DT) * C), te = t - ag - (t % DT); const a = sampleAt(te);
        sc.set(r, r, r); m4.compose(mouth, q, sc); caps.setMatrixAt(i, m4); amp[i] = a * (1 - Math.max(0, exit)) * (r > len * 1.15 ? Math.max(0, 1 - (r - len * 1.15) * 4) : 1); age[i] = r;
      }
      caps.instanceMatrix.needsUpdate = true; capG.attributes.aAmp.needsUpdate = true; capG.attributes.aAge.needsUpdate = true;
      // a wavefront crosses the mic when its radius == len: that moment emitted at t - len/C
      const arrived = sampleAt(t - len / C);
      if (arrived > 0.18 && t - lastRip > 0.16) { lastRip = t; ripT[ripI] = t; ripI = (ripI + 1) % RR; }
      for (let i = 0; i < RR; i++) { const ph = Math.min(1, (t - ripT[i]) / 0.9), rr = 0.012 + 0.11 * ph; q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2); m4.compose(tmp.copy(mic).setY(D.y + 0.003), q, sc.set(rr, rr, rr)); ripples.setMatrixAt(i, m4); ramp[i] = ph < 1 ? 0.9 : 0; rph[i] = ph; }
      ripples.instanceMatrix.needsUpdate = true; ringG.attributes.aA.needsUpdate = true; ringG.attributes.aP.needsUpdate = true;
      micGlow.position.copy(mic); micGlow.scale.setScalar(0.02 + arrived * 0.06); micGlow.material.opacity = 0.08 + arrived * 0.5;
      mouthGlow.position.copy(mouth); mouthGlow.scale.setScalar(0.03 + talking.open * 0.08); mouthGlow.material.opacity = talking.open * 0.5;
      // HUD: transcript lags the voice by the travel time
      const delayWords = ctx.speech.line(SAMPLES[chosen].id)?.words.filter((w) => w.t <= ctx.speech.time() - len / C + 0.05).length || 0;
      if (talking.words || speech.id === null) wordsShown = Math.max(wordsShown, delayWords);
      const L = ctx.speech.line(SAMPLES[chosen].id); const full = L ? L.text.split(' ') : [];
      hud.st.power = 1; hud.st.boot = 1; hud.st.level = arrived; hud.st.state = arrived > 0.05 ? 'LISTENING' : wordsShown >= full.length && said ? 'THINKING' : 'LISTENING';
      hud.st.transcript = said ? full.slice(0, wordsShown).join(' ') : ''; hud.st.reply = ''; hud.st.tasks = []; hud.draw(t);
      if (lap) lap.setMark(0.4 + arrived * 1.4);
      if (said && wordsShown >= full.length && full.length && !ctx.live.textContent) ctx.live.textContent = SAMPLES[chosen].kind === 'task' ? 'Heard: a task to carry out' : 'Heard: a conversation';
      // camera: two-shot (presenter's head and the laptop in frame) -> push into the microphone area
      sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt);
      const push = easeIO(seg(k, 0.45, 1)) * 0.5 + Math.max(0, exit) * 0.5;
      const narrow = camera.aspect < 1 ? 1.8 : 1;
      const base = new THREE.Vector3(D.x + 1.0 * narrow, D.y + 0.72, D.z + 3.25 * narrow);
      const pos = base.clone().lerp(mic.clone().add(new THREE.Vector3(0.05, 0.04, 0.12)), push);
      pos.x += px * 0.08 * (1 - push); pos.y += py * 0.04 * (1 - push);
      camera.position.copy(pos);
      const look = new THREE.Vector3(D.x - 0.28, D.y + 0.1, D.z + 0.3).lerp(mic, ease(push));
      camera.lookAt(look); camera.fov = 40 + push * 2; camera.updateProjectionMatrix();
      if (window.__cam) { camera.position.fromArray(window.__cam); camera.lookAt(...window.__cam.slice(3, 6)); camera.fov = window.__cam[6] || 40; camera.updateProjectionMatrix(); } // DBG
    },
  };
}
