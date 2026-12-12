import { dressSet, KITS } from './dressing.js';
import * as THREE from 'three';
import { ease, easeIO, seg, lerp, glowSprite, Spring, PAL, UI, haze } from '../core/kit.js';
import { chips } from './ui.js';
import { loadSet, bindScreen, lightPipe, veil, pathCurve, preload } from './env_c567.js';
import PATHS from './data/c05_paths.json';

/* 05 — Routing (grounded in MarkThozha core/gemini.py, core/tasks/brain.py, actions/background_tasks.py)
   Reality: every voice turn is handled by Gemini Live. Live answers conversation directly; for work it
   calls the background_tasks tool, which runs on the task engine's model ladder (Gemini tiers
   FAST/SMART/SEARCH, with an optional provider rung such as Codex CLI appended, or first if the owner
   prefers it). There is no difficulty classifier.
   The set (modelled in Blender: blender/c567/c05_set.py): a gantry ring where the signal arrives; left,
   the Live voice hall - an iris aperture ringed by suspended oak/felt acoustic baffles under tungsten
   pendants; right, the task engine - a machined server spine whose four rungs light in order, with a
   display on a swing arm. Light-pipes run on physical stanchions. */
const RUNGS = [['FAST', 'Gemini (fast tier)'], ['SMART', 'Gemini (smart tier)'], ['SEARCH', 'Gemini + web search'], ['PROVIDER', 'Codex CLI · experimental']];
export function build(ctx) {
  preload(['c05_set']);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070b'); scene.fog = new THREE.FogExp2('#05070b', 0.028);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.42;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 80);
  const hq = ctx.quality() === 'high'; window.__c05 = scene;
  // --- lights: tungsten over the voice hall, cool signal light at the junction and tower
  const pend = [[-4.6, 3.35, 1.4], [-6.2, 3.55, 0.2], [-7.8, 3.3, -1.4], [-5.4, 3.6, -2.6], [-8.0, 3.5, -3.6], [-6.4, 3.4, -4.6]];
  const warm = [pend[0], pend[1], pend[3]].map(([x, y, z]) => { const l = new THREE.SpotLight('#ffb36b', 16, 9, 0.9, 0.9, 1.6); l.position.set(x, y - 0.2, z); l.target.position.set(x, 0, z - 0.4); scene.add(l, l.target); return l; });
  const irisL = new THREE.PointLight('#ffb36b', 3.0, 5, 1.8); irisL.position.set(...PATHS.iris.map((v, i) => v + (i === 2 ? 0.7 : 0))); scene.add(irisL);
  const jL = new THREE.PointLight('#7f98ff', 3.2, 6, 1.7); jL.position.set(0, 1.25, 0.6); scene.add(jL);
  const key = new THREE.SpotLight('#cfd8ff', 60, 14, 0.5, 0.9, 1.5); key.position.set(5.5, 5.2, 4.2); key.target.position.set(3.7, 1.7, -1.3); scene.add(key, key.target);
  const eL = new THREE.PointLight('#7f98ff', 2.2, 5, 1.8); eL.position.set(3.5, 1.9, 0.5); scene.add(eL);
  const wash = new THREE.SpotLight('#9fb4ff', 70, 18, 0.7, 0.95, 1.4); wash.position.set(-1, 6.6, -4); wash.target.position.set(-1, 2.6, -9); scene.add(wash, wash.target);
  const fillL = new THREE.HemisphereLight('#26304a', '#0a0806', 0.55); scene.add(fillL);
  const hz = haze(hq ? 260 : 100, [22, 5, 14], '#b4c0ff', 0.026, 0.16, 11); hz.position.set(-1, 0, -2); scene.add(hz);
  // --- physical light pipes (they pass through the modelled stanchions)
  const cIn = pathCurve(PATHS.inbound), cLive = pathCurve(PATHS.toLive), cEng = pathCurve(PATHS.toEng);
  const pIn = lightPipe(cIn, '#dfe6ff', { core: 0.014 }), pLive = lightPipe(cLive, PAL.amber, { core: 0.014 }), pEng = lightPipe(cEng, PAL.pri, { core: 0.014 });
  scene.add(pIn, pLive, pEng);
  // --- membranes: the signal splitter and the voice iris
  const jV = veil(0.6, '#9fb4ff'); jV.position.set(0, PATHS.y, 0); scene.add(jV);
  const iV = veil(0.64, '#ffb36b'); iV.position.set(PATHS.iris[0], PATHS.iris[1], PATHS.iris[2] + 0.03); scene.add(iV);
  // --- packet: small hot core with a faint halo and a light that travels the pipes
  const packet = new THREE.Group(); const core = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.4), toneMapped: false })); packet.add(core);
  const halo = glowSprite('#ffffff', 0.32, 0.38); packet.add(halo); const pl = new THREE.PointLight('#ffffff', 1.6, 3.2, 2); packet.add(pl); scene.add(packet);
  // --- Blender set
  const S = { nodes: null, baf: [], layout: null, rung: [], bulbs: [], ready: false, ladder: null };
  const st = { rung: -1 };
  const ladder = (g, W, H) => {
    g.fillStyle = '#0c0f14'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(146,170,255,.12)'; g.fillRect(0, 0, W, 78);
    UI.font(g, 34, 600, true); g.fillStyle = PAL.pri; g.fillText('TASK ENGINE  ·  MODEL LADDER', 36, 52);
    RUNGS.forEach((r, i) => { const y = 100 + i * 106, on = st.rung === i, done = st.rung > i;
      g.fillStyle = on ? 'rgba(115,212,170,.16)' : 'rgba(255,255,255,.045)'; UI.rr(g, 26, y, W - 52, 92, 12); g.fill();
      if (on) { g.strokeStyle = PAL.green; g.lineWidth = 3; UI.rr(g, 26, y, W - 52, 92, 12); g.stroke(); }
      UI.font(g, 42, 700, true); g.fillStyle = i === 3 ? PAL.amber : on ? PAL.white : '#aab3c4'; g.fillText(r[0], 52, y + 58);
      UI.font(g, 34, 500); g.fillStyle = on ? PAL.white : '#8d97a8'; g.fillText(r[1], 300, y + 57);
      UI.font(g, 32, 600, true); g.fillStyle = done ? PAL.amber : PAL.green; const tag = done ? 'busy · next' : on ? 'running ✓' : ''; g.fillText(tag, W - 52 - g.measureText(tag).width - 6, y + 57); });
    UI.font(g, 28, 400); g.fillStyle = '#9aa3b5'; g.fillText('On quota or outage a rung rests and the next is tried.', 36, H - 22); };
  const setPromise = loadSet('c05_set', { clone: ['rung_', 'junc_ring', 'iris_ring', 'bulb_', 'beacon'] }).then(async (set) => {
    scene.add(set.root); set.root.updateMatrixWorld(true); dressSet(scene, ctx, set.root, KITS.routing); S.nodes = set.nodes;
    const lay = await fetch('/models/c05_layout.json').then((r) => r.json()); S.layout = lay.layout;
    const tmpl = Object.values(set.nodes).filter((n) => n.isMesh && n.name.startsWith('baffle_'));
    const N = lay.layout.length;
    tmpl.forEach((t) => { const off = t.matrixWorld.clone(); t.visible = false; const im = new THREE.InstancedMesh(t.geometry, t.material, N); im.userData.off = off; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); S.baf.push(im); });
    S.rung = [0, 1, 2, 3].map((i) => set.get('rung_' + i)); S.bulbs = [0, 1, 2, 3, 4, 5].map((i) => set.get('bulb_' + i)); S.junc = set.get('junc_ring'); S.iris = set.get('iris_ring'); S.beacon = set.get('beacon');
    S.ladder = bindScreen(set.get('screen_ladder'), 1024, 2.12 / 1.28, ladder, 1.0);
    S.ready = true;
  });
  const sx = new Spring(25, 9), sw = new Spring(40, 6);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), ps = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1.2), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  const vel = [];
  let mode = 0, t0 = 0, lastRung = -2;
  const send = (m) => { mode = m; t0 = performance.now() / 1000; st.rung = -1; if (m === 0) ctx.speech.play('resp_talk', 'Thozha · sample voice'); else ctx.speech.play('resp_build', 'Thozha · sample voice'); ctx.audio.play('route', m ? 1 : -1); };
  const colA = new THREE.Color(PAL.amber), colG = new THREE.Color(PAL.green), colB = new THREE.Color('#7f98ff');
  return {
    steps: 2, goals: [0.4, 1], scene, camera, assets: [], kRate: 1.3,
    post: { grade: { sh: [0.9, 1.0, 1.04], hi: [1.06, 1.0, 0.9], sat: 0.9, haze: [0.2, 0.35, 0.4] }, bloom: 0.3, threshold: 0.92, radius: 0.35 },
    isReady: () => S.ready,
    copy: [
      { title: 'Every word reaches Gemini Live first.', text: 'Conversation is answered right there, in real time, in a natural voice.', pos: 'left', badge: 'Grounded in the Thozha source: voice turns always run on Gemini Live.' },
      { title: 'Work is handed to the task engine.', text: 'Live calls a background-task tool. The engine tries a ladder of models; an optional Codex CLI rung can be added or preferred.', pos: 'left', badge: 'There is no difficulty classifier. Codex CLI is an experimental, opt-in provider.' },
    ],
    enter() { chips(ctx, 'Send a request', ['“How are you today?”  → conversation', '“Build me a portfolio website”  → task'], send, { selected: 0 }); send(0); },
    exit() { ctx.speech.stop(); },
    onStep(s) { if (s === 1 && mode === 0) { send(1); ctx.ui.querySelectorAll('.chip').forEach((b, i) => b.setAttribute('aria-pressed', String(i === 1))); } },
    demo() { send(1); },
    update({ t, dt, k, pointer, exit, speech }) {
      hz.userData.tick(t);
      const el = performance.now() / 1000 - t0;
      // timeline: inbound -> junction membrane -> Live; work: Live -> junction -> engine ladder
      const aIn = ease(seg(el, 0, 1.0)), aDrop = ease(seg(el, 1.0, 1.35)), aL = ease(seg(el, 1.4, 2.4)), aBack = mode ? ease(seg(el, 2.7, 3.5)) : 0, aE = mode ? ease(seg(el, 3.5, 4.8)) : 0;
      let pos, col = '#ffffff';
      if (aIn < 1) pos = cIn.getPointAt(aIn); else if (aDrop < 1) pos = cIn.getPointAt(1).lerp(new THREE.Vector3(0, PATHS.y, 0), aDrop); else if (aL < 1 || !mode) { pos = cLive.getPointAt(Math.min(1, aL)); col = PAL.amber; } else if (aBack < 1 && el < 3.5) { pos = cLive.getPointAt(1 - aBack); col = PAL.amber; } else { pos = cEng.getPointAt(Math.min(1, aE)); col = PAL.pri; }
      packet.position.copy(pos); core.material.color.set(col).multiplyScalar(1.4); halo.material.color.set(col); pl.color.set(col);
      packet.visible = !(mode === 0 && aL >= 1 && el > 2.6) && !(mode && aE >= 1);
      [pIn, pLive, pEng].forEach((p) => (p.userData.U.uT.value = t));
      pIn.userData.U.uOn.value = 0.5 + (1 - aIn) * 1.2; pLive.userData.U.uOn.value = 0.45 + Math.max(aL * (1 - aBack), 0) * 1.1 + speech.open * 1.2; pEng.userData.U.uOn.value = mode ? 0.2 + aE * 1.4 : 0.12;
      const passT = Math.max(0, el - 1.2); jV.userData.setU('uT', t); jV.userData.setU('uPass', passT > 0 && passT < 2.2 ? passT : 0); jV.userData.setU('uAmp', passT > 0 && passT < 2 ? 1 : 0.1);
      if (mode && el > 3.0 && el < 5) jV.userData.setU('uPass', el - 3.0 + 0.0001);
      iV.userData.setU('uT', t); iV.userData.setU('uAmp', lerp(iV.children[0].material.uniforms.uAmp.value, (aL > 0.9 ? 0.35 : 0) + speech.open * 1.6, 0.2));
      jL.intensity = 2.6 + (el > 1.1 && el < 1.9 ? 6 : 0); irisL.intensity = 2.4 + iV.children[0].material.uniforms.uAmp.value * 5;
      pl.intensity = 1.3;
      const rung = mode && aE >= 1 ? Math.min(1, Math.floor((el - 4.8) / 0.7)) : -1; st.rung = rung;
      if (S.ready) {
        S.rung.forEach((r, i) => { const on = i === rung, done = i < rung; r.material.emissive.copy(i === 3 ? colA : on ? colG : done ? colA : colB); r.material.emissiveIntensity = on ? 3.2 : done ? 1.3 : mode ? 0.55 : 0.3; r.material.color.set('#05070a'); });
        S.junc.material.emissiveIntensity = 1.2 + (el > 1.1 && el < 2.0 ? 3 : 0); S.iris.material.emissiveIntensity = 1.2 + iV.children[0].material.uniforms.uAmp.value * 3;
        S.beacon.material.emissiveIntensity = 1.5 + Math.sin(t * 2) * 0.6 + (rung >= 0 ? 1.5 : 0);
        S.bulbs.forEach((b, i) => (b.material.emissiveIntensity = 3.5 + Math.sin(t * 1.3 + i) * 0.2 + speech.open * 1.5));
        S.ladder.draw(t);
        // baffles: spring-loaded pendulums, pushed by the pointer and by speech energy
        ndc.set(pointer.x, pointer.y); ray.setFromCamera(ndc, camera); const h = ray.ray.intersectPlane(plane, hit);
        S.layout.forEach((b, i) => {
          const d = h ? Math.hypot(h.x - b.p[0], (h.y - 2.4) * 0.5) : 9, push = Math.max(0, 1 - d / 2.4);
          vel[i] = vel[i] || { a: 0, v: 0 }; const v = vel[i]; const target = push * 0.5 * Math.sign(b.p[0] - (h ? h.x : 0) || 1) + Math.sin(t * 0.9 + i * 0.7) * 0.012 + speech.open * 0.03 * Math.sin(t * 9 + i);
          v.v += (-60 * (v.a - target) - 5 * v.v) * dt; v.a += v.v * dt;
          ps.set(b.p[0], b.p[1], b.p[2]); q.setFromEuler(e.set(v.a, b.yaw, v.a * 0.4, 'YXZ'));
          m4.compose(ps, q, one);
          S.baf.forEach((im) => { const mm = m4.clone().multiply(im.userData.off); im.setMatrixAt(i, mm); });
        });
        S.baf.forEach((im) => (im.instanceMatrix.needsUpdate = true));
      }
      sx.t = pointer.x; const px = sx.step(dt);
      const portrait = camera.aspect < 1, narrow = portrait ? 1.0 : 1;
      const side = mode && el > 2.9 ? easeIO(seg(el, 2.9, 5.0)) : 0;
      const fly = 1 - easeIO(seg(t, 0, 2.2));
      const off = portrait ? 0 : -0.8;
      const sd = easeIO(side);
      camera.position.set(lerp(-2.4, 3.0, sd) + px * 0.35 + off * 0.5 + (portrait ? 0.6 : 0), lerp(2.7, 2.5, sd) + pointer.y * 0.15 + fly * 0.4, lerp(11.2, 9.6, sd) + fly * 3 - Math.max(0, exit) * 3);
      camera.lookAt(lerp(-1.7, 3.7, sd) + off * 0.5, lerp(1.75, 1.95, sd), -1.2);
      camera.fov = (portrait ? 62 : 36) + Math.max(0, exit) * 20; camera.updateProjectionMatrix();
    },
  };
}
