import * as THREE from 'three';
import { easeIO, seg, lerp, Spring, PAL, beam } from '../core/kit.js';
import { makeStage } from './stage.js';
import { makePresenter } from './presenter.js';
import { chips } from './ui.js';

/* 10 — Voice personalisation (grounded: Gemini Live prebuilt voices Charon (default), Puck, Kore, Fenrir,
   Aoede; offline Kokoro voices with language/gender prefixes and a speed setting; Piper, system voice,
   ElevenLabs providers). Two presenters stand under their own practical light pools on a dark stage.
   Each represents a sample voice personality, not a body for Thozha. The selected one speaks with
   bone-driven lip sync; the other listens (idle breathing, blinking, glances at the speaker). */
export function build(ctx) {
  const S = makeStage(ctx, { fog: 0.05, envI: 0.35 }); const { scene, camera } = S;
  S.key.intensity = 0; S.rim.intensity = 18;
  const people = {}; let sel = 'f', line = null, fast = false;
  const spots = {};
  [['f', -0.75], ['m', 0.75]].forEach(([w, x]) => {
    const sp = new THREE.SpotLight(w === 'f' ? '#ffe6d0' : '#e6ecff', 30, 8, 0.38, 0.7, 1.4); sp.position.set(x + 0.3, 4.2, 1.6); sp.target.position.set(x, 1.0, 0); sp.castShadow = ctx.quality() === 'high'; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0004; scene.add(sp, sp.target); spots[w] = sp;
    const b = beam(w === 'f' ? '#ffd9b8' : '#cdd8ff', 4.4, 0.05, 0.9, 0.05); b.position.set(x + 0.3, 4.2, 1.6); b.lookAt(x, 0, 0); b.rotateX(-Math.PI / 2); scene.add(b);
    makePresenter(w, { height: w === 'f' ? 1.68 : 1.8 }).then((p) => { people[w] = p; p.group.position.set(x, 0, 0); p.group.rotation.y = w === 'f' ? 0.18 : -0.18; scene.add(p.group); });
  });
  const face = new THREE.PointLight('#ffd8bf', 0.5, 2, 2); face.position.set(0, 1.6, 1.2); scene.add(face);
  const speak = (who, quick) => { sel = who; fast = quick; line = `${who}_${quick ? 'fast' : 'normal'}`; ctx.speech.play(line, who === 'f' ? 'Female sample voice' : 'Male sample voice'); };
  const sx = new Spring(20, 8);
  return {
    steps: 2, goals: [0.4, 1], scene, camera, assets: ['presenter_f', 'presenter_m'], kRate: 1.1,
    post: { bloom: 0.45, threshold: 0.85, radius: 0.5 },
    isReady: () => !!people.f && !!people.m,
    copy: [
      { title: 'Choose how Thozha sounds.', text: 'Gemini Live offers voices such as Charon, Puck, Kore, Fenrir and Aoede. Offline engines add more, in many languages.', pos: 'left', badge: 'Presenters illustrate voice personalities. Sample voices are synthetic stand-ins, not the Gemini voices.' },
      { title: 'Language and pace, too.', text: 'Kokoro voices carry language and gender, with an adjustable speed. Switching voice reconnects the live session.', pos: 'left' },
    ],
    enter() { chips(ctx, 'Hear a sample', ['Female · relaxed', 'Female · faster', 'Male · relaxed', 'Male · faster'], (i) => speak(i < 2 ? 'f' : 'm', i % 2 === 1), { selected: 0 }); setTimeout(() => speak('f', false), 1200); },
    exit() { ctx.speech.stop(); },
    demo() { speak('f', false); },
    update({ t, dt, k, pointer, exit, speech }) {
      S.tick(t);
      for (const w of ['f', 'm']) { const p = people[w]; if (!p) continue; const me = speech.id && speech.id.startsWith(w + '_');
        p.update(t + (w === 'm' ? 3.1 : 0), dt, { open: me ? speech.open : 0, spread: me ? speech.spread : 0, talk: me && speech.open > 0.04 ? 1 : 0, lookAt: { x: me ? 0 : (w === 'f' ? 0.35 : -0.35) * (speech.id ? 1 : 0.2), y: 0.05 } });
        spots[w].intensity = lerp(spots[w].intensity, sel === w ? 34 : 12, 0.06); }
      sx.t = pointer.x; const px = sx.step(dt);
      const narrow = camera.aspect < 1 ? 1.9 : 1; const target = sel === 'f' ? -0.75 : 0.75; const close = easeIO(seg(k, 0.4, 1));
      const fx = lerp(0, target, 0.35 + close * 0.4);
      camera.position.set(fx + px * 0.25, lerp(1.45, 1.6, close), lerp(4.2, 2.3, close) * narrow - Math.max(0, exit) * 1.5);
      camera.lookAt(fx * 1.1 + (camera.aspect > 1.2 ? -0.35 * (1 - close) : 0), lerp(1.15, 1.5, close), 0); camera.fov = lerp(32, 26, close) + Math.max(0, exit) * 18; camera.updateProjectionMatrix();
    },
  };
}
