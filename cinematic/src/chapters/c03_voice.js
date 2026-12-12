import * as THREE from 'three';
import { ease, easeIO, seg, lerp, Spring, glowSprite } from '../core/kit.js';
import { makeLab, makeLaptopModel } from './lab.js';
import { makeHud } from './hud.js';
import { makePresenter } from './presenter.js';

/* 03 — Speak naturally
   A person stands at the desk and speaks. Their real recorded line (sample voice) drives three things
   at once: the jaw/mouth bones, a volumetric pressure-wave tunnel travelling from the mouth to the
   laptop's microphone array, and the HUD transcript, word by word, when the wavefront arrives.
   The visitor chooses which request is spoken. Then the camera pushes into the microphone grille. */
const SAMPLES = [
  { id: 'req_build', label: 'Build me a portfolio website', kind: 'task' },
  { id: 'req_research', label: 'Research bearings for my hexapod', kind: 'task' },
  { id: 'req_talk', label: 'How are you today?', kind: 'talk' },
];
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020305'); scene.fog = new THREE.FogExp2('#03050a', 0.13);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.25;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 60);
  const lab = makeLab(scene, ctx); const D = lab.deskTop; const lit = () => lab.strips.forEach((m) => (m.emissiveIntensity = 1.1));
  const hud = makeHud(); let lap = null, person = null;
  makeLaptopModel(hud).then((l) => { lap = l; l.group.position.copy(D); l.group.rotation.y = 0.5; l.setOpen(1); scene.add(l.group); });
  makePresenter('m', { height: 1.78 }).then((p) => { person = p; p.group.position.set(D.x - 0.62, -0.262, D.z + 0.62); p.group.rotation.y = 2.3; scene.add(p.group); });
  const key = new THREE.SpotLight('#ffe2c4', 3.2, 6, 0.5, 0.95, 1.6); key.position.set(D.x + 0.4, D.y + 2, D.z + 1.2); key.target.position.set(D.x - 0.3, D.y + 0.5, D.z + 0.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const rim = new THREE.SpotLight('#7f98ff', 7, 8, 0.6, 0.8, 1.4); rim.position.set(D.x - 1.6, D.y + 1.4, D.z - 0.4); rim.target.position.set(D.x - 0.6, D.y + 0.6, D.z + 0.6); scene.add(rim, rim.target);
  const face = new THREE.PointLight('#92aaff', 0.6, 1.6, 2); scene.add(face); // screen light on the face
  const fill = new THREE.HemisphereLight('#334066', '#0a0806', 0.35); scene.add(fill);

  /* pressure-wave tunnel: instanced thin rings along a curve mouth -> mic; each ring carries the speech
     amplitude emitted at (now - distance / c) so the waveform is spatially readable in flight */
  const RINGS = 46, rg = new THREE.TorusGeometry(1, 0.012, 6, 96);
  const rm = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aAmp; attribute float aF; varying float vA; varying float vF; uniform float uT; void main(){ vec3 p=position; float a=atan(p.y,p.x); p.xy*=1.+aAmp*.45*sin(a*6.+uT*9.+aF*20.)*sin(a*3.-uT*4.); vA=aAmp; vF=aF; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.); }',
    fragmentShader: 'varying float vA; varying float vF; void main(){ vec3 warm=vec3(1.,.78,.52), cool=vec3(.57,.67,1.); vec3 c=mix(warm,cool,vF); float a=(.05+vA*1.4)*smoothstep(0.,.08,vF)*smoothstep(1.,.85,vF); gl_FragColor=vec4(c*a,a); }',
  });
  const rings = new THREE.InstancedMesh(rg, rm, RINGS); rings.frustumCulled = false; const amp = new Float32Array(RINGS), fr = new Float32Array(RINGS);
  rg.setAttribute('aAmp', new THREE.InstancedBufferAttribute(amp, 1)); rg.setAttribute('aF', new THREE.InstancedBufferAttribute(fr, 1)); scene.add(rings);
  const micGlow = glowSprite('#92aaff', 0.05, 0); scene.add(micGlow);
  const mouthGlow = glowSprite('#ffd2a0', 0.05, 0); scene.add(mouthGlow);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  const mouth = new THREE.Vector3(), mic = new THREE.Vector3(), tmp = new THREE.Vector3();
  const hist = []; // [time, open]
  const sx = new Spring(30, 9), sy = new Spring(30, 9);
  let chosen = 0, said = false, wordsShown = 0;
  const speak = (i) => { chosen = i; said = true; hist.length = 0; ctx.speech.play(SAMPLES[i].id, 'Sample visitor voice'); ctx.audio.play('press'); ctx.live.textContent = ''; };
  const ui = () => {
    const box = ctx.ui; box.replaceChildren(); const lab0 = document.createElement('span'); lab0.className = 'lab'; lab0.textContent = 'Choose what the person says'; box.append(lab0);
    SAMPLES.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = '“' + s.label + '”'; b.setAttribute('aria-pressed', i === chosen && said ? 'true' : 'false'); b.onclick = () => { speak(i); box.querySelectorAll('.chip').forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); }; box.append(b); });
  };
  return {
    steps: 2, goals: [0.45, 1], scene, camera, assets: ['laptop', 'hall', 'presenter_m'], kRate: 1.2,
    post: { bloom: 0.75, threshold: 0.7, radius: 0.6 },
    isReady: () => !!lap && !!person && lab.ready, SAMPLES,
    get chosen() { return SAMPLES[chosen]; },
    copy: [
      { title: 'Speak naturally.', text: 'No commands to memorise. You talk to it the way you would talk to a friend sitting next to you.', pos: 'topright', badge: 'Sample recorded with a synthetic voice. Your microphone is never used.' },
      { title: 'Sound becomes words.', text: 'The voice reaches the microphone and becomes a live transcript. Gemini Live hears it in real time.', pos: 'topright' },
    ],
    enter() { said = false; wordsShown = 0; ui(); setTimeout(() => { if (!said) speak(0); }, ctx.reduced ? 200 : 1600); },
    exit() { ctx.speech.stop(); },
    demo() { if (!said) speak(0); },
    update({ t, dt, k, pointer, speech, exit }) {
      rm.uniforms.uT.value = t; lab.haze.userData.tick(t); lit();
      const talking = speech.id === SAMPLES[chosen].id ? speech : { open: 0, spread: 0, words: 0 };
      if (person) {
        person.update(t, dt, { open: talking.open, spread: talking.spread, talk: talking.open > 0.05 ? 1 : 0, lookAt: { x: 0.1, y: 0.15 } });
        person.bones.head?.getWorldPosition(mouth); const hq = person.bones.head.getWorldQuaternion(q); tmp.set(0, -0.045, 0.1).applyQuaternion(hq); mouth.add(tmp);
        face.position.copy(mouth).lerp(D, 0.4); face.position.y = mouth.y;
      }
      if (lap) { lap.screen.getWorldPosition(mic); mic.y = D.y + 0.012; mic.lerp(D, 0.0); mic.y = D.y + 0.02; }
      // ring history: sample current speech amplitude
      hist.push([t, talking.open]); while (hist.length && hist[0][0] < t - 2) hist.shift();
      const len = mouth.distanceTo(mic) || 1, C = 0.9; // visual "speed of sound" m/s (slowed for readability)
      const dir = mic.clone().sub(mouth).normalize(); q.setFromUnitVectors(up, dir);
      for (let i = 0; i < RINGS; i++) {
        const f = i / (RINGS - 1), d = f * len, te = t - d / C; let a = 0;
        for (let j = hist.length - 1; j >= 0; j--) if (hist[j][0] <= te) { a = hist[j][1]; break; }
        const pos = mouth.clone().lerp(mic, f); pos.y += Math.sin(f * Math.PI) * 0.05;
        const r = lerp(0.02, 0.09, Math.sin(f * Math.PI) ** 0.7) * (1 + a * 0.6); sc.set(r, r, r);
        m4.compose(pos, q, sc); rings.setMatrixAt(i, m4); amp[i] = a * (1 - Math.max(0, exit)); fr[i] = f;
      }
      rings.instanceMatrix.needsUpdate = true; rg.attributes.aAmp.needsUpdate = true; rg.attributes.aF.needsUpdate = true;
      const arrivedOpen = (() => { const te = t - len / C; for (let j = hist.length - 1; j >= 0; j--) if (hist[j][0] <= te) return hist[j][1]; return 0; })();
      micGlow.position.copy(mic); micGlow.scale.setScalar(0.02 + arrivedOpen * 0.05); micGlow.material.opacity = 0.08 + arrivedOpen * 0.4;
      mouthGlow.position.copy(mouth); mouthGlow.scale.setScalar(0.03 + talking.open * 0.08); mouthGlow.material.opacity = talking.open * 0.7;
      // HUD: transcript lags the voice by the travel time
      const delayWords = ctx.speech.line(SAMPLES[chosen].id)?.words.filter((w) => w.t <= ctx.speech.time() - len / C + 0.05).length || 0;
      if (talking.words || speech.id === null) wordsShown = Math.max(wordsShown, delayWords);
      const L = ctx.speech.line(SAMPLES[chosen].id); const full = L ? L.text.split(' ') : [];
      hud.st.power = 1; hud.st.boot = 1; hud.st.level = arrivedOpen; hud.st.state = arrivedOpen > 0.05 ? 'LISTENING' : wordsShown >= full.length && said ? 'THINKING' : 'LISTENING';
      hud.st.transcript = said ? full.slice(0, wordsShown).join(' ') : ''; hud.st.reply = ''; hud.st.tasks = []; hud.draw(t);
      if (said && wordsShown >= full.length && full.length && !ctx.live.textContent) ctx.live.textContent = SAMPLES[chosen].kind === 'task' ? 'Heard: a task to carry out' : 'Heard: a conversation';
      // camera: two-shot over the laptop's shoulder -> push into the microphone grille
      sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt);
      const push = easeIO(seg(k, 0.45, 1)) * 0.5 + Math.max(0, exit) * 0.5;
      const narrow = camera.aspect < 1 ? 1.8 : 1;
      // wider two-shot: presenter's head and the laptop both in frame (was cropped at the shoulder)
      const base = new THREE.Vector3(D.x + 1.4 * narrow, D.y + 1.0, D.z + 4.4 * narrow);
      const pos = base.clone().lerp(mic.clone().add(new THREE.Vector3(0.05, 0.03, 0.08)), push);
      pos.x += px * 0.08 * (1 - push); pos.y += py * 0.04 * (1 - push);
      camera.position.copy(pos);
      const look = new THREE.Vector3(D.x - 0.3, D.y + 0.85, D.z + 0.45).lerp(mic, ease(push));
      camera.lookAt(look); camera.fov = 32 + push * 6; camera.updateProjectionMatrix();
    },
  };
}
