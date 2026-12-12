import * as THREE from 'three';
import { ease, easeIO, seg, lerp, glowSprite, Spring, PAL, UI } from '../core/kit.js';
import { makeStage, conduit, slab } from './stage.js';
import { chips } from './ui.js';

/* 05 — Routing (grounded in MarkThozha core/gemini.py, core/tasks/brain.py, actions/background_tasks.py)
   Reality: every voice turn is handled by Gemini Live. Live answers conversation directly; for work it
   calls the background_tasks tool, which runs on the task engine's model ladder (Gemini tiers
   FAST/SMART/SEARCH, with an optional provider rung such as Codex CLI appended, or first if the owner
   prefers it). The scene: the signal arrives as a packet of light at a junction. Left, the Live voice
   chamber: a hall of suspended resonant membranes that ripple with speech. Right, the task engine: a
   machined tower of rungs that light in order as the ladder is tried. The visitor sends either kind. */
export function build(ctx) {
  const S = makeStage(ctx, { fog: 0.06 }); const { scene, camera } = S;
  const J = new THREE.Vector3(0, 1.2, 0);
  // Live chamber (left): 9 membranes, each a disc whose surface carries a standing wave
  const live = new THREE.Group(); live.position.set(-3.2, 0, -1.2); scene.add(live);
  const memU = { uT: { value: 0 }, uAmp: { value: 0 } };
  const memMat = new THREE.ShaderMaterial({
    uniforms: memU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uT,uAmp; attribute float aI; varying float vR; varying float vH; void main(){ vec3 p=position; float r=length(p.xy); vR=r; float h=sin(r*18.-uT*6.-aI)*uAmp*.06*(1.-r); p.z+=h; vH=h; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: 'varying float vR; varying float vH; uniform float uAmp; void main(){ float ring=smoothstep(.02,0.,abs(fract(vR*9.)-.5)-.45); float a=(ring*.35+.06+abs(vH)*8.)*(1.-smoothstep(.85,1.,vR)); vec3 c=mix(vec3(1.,.78,.52),vec3(1.,.9,.75),abs(vH)*10.); gl_FragColor=vec4(c*a*(.5+uAmp),a); }',
  });
  for (let i = 0; i < 7; i++) { const g = new THREE.CircleGeometry(1, 96, 0, Math.PI * 2); g.setAttribute('aI', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(i * 0.8), 1)); const m = new THREE.Mesh(g, memMat); m.position.set(0, 1.4, -i * 0.5); m.scale.setScalar(0.6 + i * 0.12); m.rotation.y = 0.5; live.add(m); }
  const liveCore = glowSprite('#ffcf94', 0.45, 0.5); liveCore.position.set(0, 1.4, 0); live.add(liveCore);
  // Task engine (right): tower of rungs (machined blocks with an emissive groove)
  const eng = new THREE.Group(); eng.position.set(3.2, 0, -1.2); scene.add(eng);
  const RUNGS = [['FAST', 'Gemini (fast tier)'], ['SMART', 'Gemini (smart tier)'], ['SEARCH', 'Gemini + web search'], ['PROVIDER', 'Codex CLI · experimental']];
  const rungMats = []; const metal = new THREE.MeshPhysicalMaterial({ color: '#16191f', metalness: 0.85, roughness: 0.45, clearcoat: 0.1, envMapIntensity: 0.35 });
  RUNGS.forEach((r, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 0.9), metal); b.position.set(0, 0.35 + i * 0.5, 0); b.castShadow = true; eng.add(b);
    const gm = new THREE.MeshBasicMaterial({ color: i === 3 ? PAL.amber : PAL.pri, toneMapped: false, transparent: true, opacity: 0.2 }); rungMats.push(gm);
    const groove = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.02, 0.92), gm); groove.position.copy(b.position); eng.add(groove); });
  const panel = slab(1.3, 0.8, 900, (g, W, H, t) => { g.fillStyle = PAL.bg; g.fillRect(0, 0, W, H); UI.font(g, 30, 500, true); g.fillStyle = PAL.pri; g.fillText('TASK ENGINE · MODEL LADDER', 30, 50);
    RUNGS.forEach((r, i) => { const y = 110 + i * 100, on = st.rung === i, done = st.rung > i; g.fillStyle = on ? 'rgba(146,170,255,.18)' : 'rgba(255,255,255,.03)'; UI.rr(g, 24, y - 40, W - 48, 80, 10); g.fill(); UI.font(g, 26, 500, true); g.fillStyle = i === 3 ? PAL.amber : on ? PAL.white : PAL.dim; g.fillText(r[0], 50, y + 10); UI.font(g, 24, 400); g.fillText(r[1], 260, y + 10); g.fillStyle = done ? PAL.dim : on ? PAL.green : PAL.dim; g.fillText(done ? 'busy · next' : on ? 'running ✓' : '', W - 210, y + 10); });
    UI.font(g, 20, 400); g.fillStyle = PAL.dim; g.fillText('On quota or outage a rung rests and the next is tried.', 30, H - 26); });
  panel.group.position.set(3.2, 2.7, -0.7); panel.group.rotation.y = -0.35; scene.add(panel.group);
  const st = { rung: -1 };
  // conduits from the junction
  const toLive = new THREE.CatmullRomCurve3([J.clone(), new THREE.Vector3(-1.2, 1.5, -0.3), new THREE.Vector3(-2.6, 1.4, -1.0), new THREE.Vector3(-3.2, 1.4, -1.2)]);
  const toEng = new THREE.CatmullRomCurve3([new THREE.Vector3(-3.0, 1.6, -1.0), new THREE.Vector3(-1, 2.2, -0.2), new THREE.Vector3(1.6, 1.6, -0.4), new THREE.Vector3(3.2, 1.0, -1.2)]);
  const inbound = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.0, 6), new THREE.Vector3(0, 1.1, 3), J.clone()]);
  const cL = conduit(toLive, PAL.amber, 0.01), cE = conduit(toEng, PAL.pri, 0.01), cI = conduit(inbound, '#ffffff', 0.006); scene.add(cL, cE, cI);
  const packet = glowSprite('#ffffff', 0.35, 1); scene.add(packet);
  const sx = new Spring(25, 9);
  let mode = 0, t0 = 0;
  const send = (m) => { mode = m; t0 = performance.now() / 1000; st.rung = -1; if (m === 0) ctx.speech.play('resp_talk', 'Thozha · sample voice'); else ctx.speech.play('resp_build', 'Thozha · sample voice'); ctx.audio.play('route', m ? 1 : -1); };
  return {
    steps: 2, goals: [0.4, 1], scene, camera, assets: [], kRate: 1.3,
    post: { bloom: 0.4, threshold: 0.85, radius: 0.4 },
    copy: [
      { title: 'Every word reaches Gemini Live first.', text: 'Conversation is answered right there, in real time, in a natural voice.', pos: 'left', badge: 'Grounded in the Thozha source: voice turns always run on Gemini Live.' },
      { title: 'Work is handed to the task engine.', text: 'Live calls a background-task tool. The engine tries a ladder of models; an optional Codex CLI rung can be added or preferred.', pos: 'left', badge: 'There is no difficulty classifier. Codex CLI is an experimental, opt-in provider.' },
    ],
    enter() { chips(ctx, 'Send a request', ['“How are you today?”  → conversation', '“Build me a portfolio website”  → task'], send, { selected: 0 }); send(0); },
    exit() { ctx.speech.stop(); },
    onStep(s) { if (s === 1 && mode === 0) { send(1); ctx.ui.querySelectorAll('.chip').forEach((b, i) => b.setAttribute('aria-pressed', String(i === 1))); } },
    demo() { send(1); },
    update({ t, dt, k, pointer, exit, speech }) {
      S.tick(t); [cL, cE, cI].forEach((c) => (c.userData.U.uT.value = t));
      const el = performance.now() / 1000 - t0;
      const pIn = ease(seg(el, 0, 1.1)), pL = ease(seg(el, 1.1, 2.3)), pE = mode ? ease(seg(el, 2.6, 4.2)) : 0;
      let pos = pIn < 1 ? inbound.getPointAt(pIn) : pL < 1 || !mode ? toLive.getPointAt(Math.min(1, pL)) : toEng.getPointAt(Math.min(1, pE));
      packet.position.copy(pos); packet.material.color.set(mode && pL >= 1 && el > 2.6 ? PAL.pri : pL > 0.3 ? PAL.amber : '#ffffff');
      cL.userData.U.uOn.value = 0.4 + pL * 1.2; cE.userData.U.uOn.value = mode ? 0.25 + pE * 1.4 : 0.15;
      memU.uT.value = t; memU.uAmp.value = lerp(memU.uAmp.value, (pL > 0.9 ? 0.4 : 0) + speech.open * 1.6, 0.2);
      liveCore.material.opacity = 0.18 + memU.uAmp.value * 0.3;
      const rung = mode && pE >= 1 ? Math.min(1, Math.floor((el - 4.2) / 0.6)) : -1; st.rung = rung; // FAST busy -> SMART runs
      rungMats.forEach((m, i) => (m.opacity = i === rung ? 1 : i < rung ? 0.35 : 0.12));
      panel.draw(t); panel.glow.intensity = 0.8;
      sx.t = pointer.x; const px = sx.step(dt);
      const narrow = camera.aspect < 1 ? 1.9 : 1;
      const side = mode && el > 2.4 ? easeIO(seg(el, 2.4, 4.6)) : 0;
      const fly = 1 - easeIO(seg(t, 0, 2.2));
      const off = camera.aspect < 1 ? 0 : -0.9; // keep both destinations right of the copy column
      camera.position.set(lerp(-0.4, 0.8, side) + px * 0.35 + off, 2.2 + pointer.y * 0.15 + fly * 0.4, (8.2 + fly * 3) * narrow - Math.max(0, exit) * 3);
      camera.lookAt(lerp(-0.4, 1.0, side) + off, 1.5, -1); camera.fov = 34 + Math.max(0, exit) * 20; camera.updateProjectionMatrix();
    },
  };
}
