import * as THREE from 'three';
import { easeIO, seg, lerp, Spring, PAL, UI, glowSprite } from '../core/kit.js';
import { makeStage, slab, conduit } from './stage.js';
import { chips } from './ui.js';

/* 09 — Non-blocking (grounded: actions/background_tasks.py returns a task id immediately; TaskEngine runs
   up to 2 tasks on worker threads; the app announces completion with request_say; cancel / steer exist).
   Two physical lanes share one room: the conversation lane (a warm vertical ribbon of speech) in front,
   and the work lane (two machined carriages travelling along rails, one per running task) behind it.
   The visitor can interrupt with a question; the work lane keeps moving while the conversation answers. */
export function build(ctx) {
  const S = makeStage(ctx, { fog: 0.055 }); const { scene, camera } = S;
  const tasks = [{ label: 'Portfolio website', p: 0, sp: 0.06 }, { label: 'Hexapod bearing research', p: 0, sp: 0.045 }];
  const railMat = new THREE.MeshStandardMaterial({ color: '#2b2f36', metalness: 1, roughness: 0.25 });
  const carts = tasks.map((tk, i) => {
    const z = -1.4 - i * 1.1; const rail = new THREE.Mesh(new THREE.BoxGeometry(8, 0.03, 0.06), railMat); rail.position.set(0, 0.5, z); scene.add(rail);
    const s = slab(1.0, 0.56, 640, (g, W, H, t) => { g.fillStyle = PAL.bg; g.fillRect(0, 0, W, H); UI.font(g, 24, 600, true); g.fillStyle = PAL.pri; g.fillText('TASK ' + (i + 1) + (tk.p >= 1 ? '  ·  DONE' : '  ·  RUNNING'), 26, 46); UI.font(g, 30, 400); g.fillStyle = PAL.white; g.fillText(tk.label, 26, 104);
      UI.font(g, 22, 400); g.fillStyle = PAL.dim; g.fillText(tk.p >= 1 ? 'Report ready — Thozha will tell you.' : ['round 3 · reading sources', 'round 7 · writing files', 'round 9 · running checks'][Math.min(2, Math.floor(tk.p * 3))], 26, 160); UI.bar(g, 26, H - 52, W - 52, 12, tk.p, tk.p >= 1 ? PAL.green : PAL.pri); }, { depth: 0.08 });
    s.group.position.set(-3, 0.85, z); scene.add(s.group); return { s, z };
  });
  const ribbonU = { uT: { value: 0 }, uAmp: { value: 0 } };
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.9, 300, 1), new THREE.ShaderMaterial({ uniforms: ribbonU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'uniform float uT,uAmp; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; float e=sin(uv.x*3.14159); p.y*= .05+uAmp*e*(.6+.4*sin(uv.x*60.-uT*8.)); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: 'varying vec2 vUv; uniform float uAmp; void main(){ float a=(1.-abs(vUv.y-.5)*2.)*(.1+uAmp*.5)*sin(vUv.x*3.14159); gl_FragColor=vec4(vec3(1.,.8,.55)*a,a); }' }));
  ribbon.position.set(0, 1.55, 0.6); scene.add(ribbon);
  const bell = glowSprite('#73d4aa', 0.6, 0); scene.add(bell);
  const sx = new Spring(25, 9); let chatting = false, announced = [false, false];
  let askTimer, lastDraw = -1;
  const ask = () => { clearTimeout(askTimer); chatting = true; ctx.speech.play('mid_talk', 'Owner · sample voice', () => ctx.speech.play('mid_answer', 'Thozha · sample voice', () => (chatting = false))); };
  return {
    steps: 2, goals: [0.5, 1], scene, camera, assets: [], kRate: 1.0,
    post: { bloom: 0.45, threshold: 0.8, radius: 0.5 },
    copy: [
      { title: 'Keep talking while it works.', text: 'Starting a task returns at once. The work continues on its own threads, two tasks at a time.', pos: 'topright', badge: 'Grounded in the background-task engine. Progress here is simulated.' },
      { title: 'Interrupt, steer or cancel.', text: 'Ask something else mid-task. When work finishes, Thozha tells you — without stopping the conversation.', pos: 'topright' },
    ],
    enter() { tasks.forEach((t) => { t.p = 0; t.cancel = false; }); lastDraw = -1; announced = [false, false]; chips(ctx, 'While the tasks run', ['Ask about the weather', 'Cancel task 2'], (i) => { if (i === 0) ask(); else { tasks[1].cancel = true; ctx.audio.play('reject'); ctx.live.textContent = 'Task 2 cancelled. Task 1 keeps running.'; } }); askTimer = setTimeout(ask, 1500); },
    exit() { clearTimeout(askTimer); chatting = false; ctx.speech.stop(); },
    demo() { ask(); },
    update({ t, dt, k, pointer, exit, speech }) {
      S.tick(t); ribbonU.uT.value = t; ribbonU.uAmp.value = lerp(ribbonU.uAmp.value, speech.open * 0.9 + (chatting ? 0.05 : 0), 0.25);
      const redraw = lastDraw < 0 || t - lastDraw >= 1 / 16;
      if (redraw) lastDraw = t;
      tasks.forEach((tk, i) => { if (!tk.cancel) tk.p = Math.min(1, tk.p + dt * tk.sp * (0.5 + k)); const c = carts[i]; c.s.group.position.x = lerp(-3, 3, tk.p); c.s.group.position.y = 0.85 + (tk.cancel ? -0.3 : 0); if (redraw) c.s.draw(t); c.s.glow.intensity = tk.cancel ? 0 : 0.6;
        if (tk.p >= 1 && !announced[i]) { announced[i] = true; ctx.audio.play('notify'); bell.position.set(3, 1.4, c.z); bell.material.opacity = 1; if (i === 0) ctx.live.textContent = 'Thozha: “Your portfolio is ready.”'; } });
      bell.material.opacity *= 0.97;
      sx.t = pointer.x; const px = sx.step(dt); const narrow = camera.aspect < 1 ? 2.2 : 1;
      camera.position.set(px * 0.6 + lerp(-1.5, 1.2, easeIO(k)), 2.2 + pointer.y * 0.2, 5.6 * narrow - Math.max(0, exit) * 2.4);
      camera.lookAt(lerp(-0.6, 0.8, easeIO(k)), 1.0, -1); camera.fov = 36 + Math.max(0, exit) * 18; camera.updateProjectionMatrix();
    },
  };
}
