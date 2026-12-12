import * as THREE from 'three';
import { easeIO, easeOut, ease, seg, lerp, damp, Spring, PAL, UI, beam, haze } from '../core/kit.js';
import { loadSet, glbScreen, screenBasic, col } from './env_common.js';
import { dressSet, KITS } from './dressing.js';

/* 13 - Teach Mode (grounded: core/teach_mode.py + gui/workflow_panel.py, status "first source increment implemented; physical
   acceptance pending"). The owner opts in per session, selects apps, 30-600 s window. Only app activations become open_app proposal
   steps; other events are review evidence; the result is saved as a DISABLED draft that must be reviewed before it can run.
   Set: the Teach Workshop (blender/c13_workshop.py -> public/models/c13_workshop.glb). A ghost hand demonstrates on three app tiles; the
   reel-to-reel deck records the steps onto tape; evidence-only events drop into a tray; the result ejects as a cartridge into a dock
   (the reusable workflow) and the ghost replays from it in amber. Illustrative / planned: no real recording happens in the browser. */
const EVENTS = [['open Calculator', 0], ['focus window', -1], ['open Notes', 1], ['menu: File', -1], ['open Safari', 2], ['window moved', -1]];
const APPS = ['Calculator', 'Notes', 'Safari'];
const BZ = 0.9, TX0 = -1.12; // bench height and tray centre in Blender metres (glTF: x, z, -y)
export function build(ctx) {
  const scene = new THREE.Scene(); const bg = '#05060a'; scene.background = new THREE.Color(bg); scene.fog = new THREE.FogExp2(bg, 0.05);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.3;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.03, 80);
  const high = ctx.quality() === 'high';
  const st = { ready: false, failed: false, n: 0, replay: 0, cart: 0, shown: -1 };
  let set = null; const N = {}; const dm = (n) => set.mats[n + '_dyn'] || set.mats[n];
  // practical lights: three warm pendants over the bench (human), a cool rim from the machine side
  [[-0.9, 3], [0.5, 4], [1.4, 3]].forEach(([x, i]) => { const l = new THREE.SpotLight('#ffc98c', i * 3.2, 7, 0.9, 0.9, 1.4); l.position.set(x, 2.65, 0.1); l.target.position.set(x, 0.9, 0); scene.add(l, l.target); if (x === 0.5) { l.castShadow = high; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; } });
  const rim = new THREE.SpotLight('#8aa4ff', 18, 12, 0.7, 0.8, 1.3); rim.position.set(-3.4, 2.8, -2.4); rim.target.position.set(0, 1, 0); scene.add(rim, rim.target);
  scene.add(new THREE.HemisphereLight('#2a3350', '#0a0806', 0.5));
  const handL = new THREE.PointLight('#6f8dff', 0.8, 1.2, 2); scene.add(handL);
  const hz = haze(high ? 320 : 100, [8, 3.5, 6], '#ffd9ae', 0.014, 0.22, 33); scene.add(hz);
  if (high) [[-0.9, '#ffc98c'], [0.5, '#ffd6a0'], [1.4, '#ffc98c']].forEach(([x, c]) => { const b = beam(c, 1.8, 0.2, 0.9, 0.06); b.position.set(x, 2.63, 0.1); scene.add(b); });

  // canvases: app tile labels, step windows, tape strip, cartridge label
  const tileTex = APPS.map((a, i) => glbScreen(256, 256, (g, W, H, t, mode) => {
    const c = mode === 'rec' ? '#6f8dff' : mode === 'play' ? '#ffa94a' : '#56607a';
    g.fillStyle = '#0d1017'; g.fillRect(0, 0, W, H); g.fillStyle = c; g.globalAlpha = mode ? 0.35 : 0.08; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = mode ? 14 : 5; g.strokeRect(9, 9, W - 18, H - 18);
    g.fillStyle = '#e6ebff'; g.lineWidth = 9; g.strokeStyle = '#e6ebff';
    if (i === 0) { UI.rr(g, 66, 34, 124, 124, 14); g.stroke(); g.fillRect(80, 48, 96, 30); for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) g.fillRect(82 + q * 34, 92 + r * 22, 26, 14); }
    else if (i === 1) { UI.rr(g, 66, 34, 124, 124, 14); g.stroke(); for (let r = 0; r < 4; r++) g.fillRect(84, 56 + r * 24, 88 - (r === 3 ? 40 : 0), 8); }
    else { g.beginPath(); g.arc(128, 96, 62, 0, 7); g.stroke(); g.beginPath(); g.moveTo(128, 96); g.lineTo(152, 56); g.lineTo(138, 108); g.closePath(); g.fillStyle = '#ff6b80'; g.fill(); }
    UI.font(g, 36, 700); g.fillStyle = '#e6ebff'; g.textAlign = 'center'; g.fillText(a, 128, 226); g.textAlign = 'left'; }));
  const stepTex = EVENTS.filter((e) => e[1] >= 0).map(([e], i) => glbScreen(512, 156, (g, W, H, t) => {
    const on = st.n >= EVENTS.findIndex((x) => x[1] === i) + 0.7; g.fillStyle = '#0b0d12'; g.fillRect(0, 0, W, H);
    g.fillStyle = on ? 'rgba(111,141,255,.18)' : 'rgba(255,255,255,.03)'; g.fillRect(0, 0, W, H); g.fillStyle = on ? '#6f8dff' : '#3a404c'; g.fillRect(0, 0, 10, H);
    UI.font(g, 56, 700, true); g.fillStyle = on ? '#92aaff' : '#4a505c'; g.fillText(String(i + 1), 34, 100); UI.font(g, 46, 500); g.fillStyle = on ? '#f2f3f6' : '#586070'; g.fillText(on ? 'open_app ' + APPS[i] : 'waiting...', 110, 98); }));
  const tape = glbScreen(1800, 180, (g, W, H) => {
    g.fillStyle = '#2b1f19'; g.fillRect(0, 0, W, H); g.fillStyle = '#0a0705'; for (let i = 0; i < 90; i++) { g.fillRect(i * 20 + 5, 6, 8, 12); g.fillRect(i * 20 + 5, H - 18, 8, 12); }
    const rec = Math.min(3, Math.floor(st.n >= 0 ? EVENTS.slice(0, Math.floor(st.n + 0.7)).filter((e) => e[1] >= 0).length : 0)); const sh = easeIO(((st.n * 0.37) % 1)) * 0;
    for (let s = 0; s < 8; s++) { const x = 40 + s * 220 - st.scroll; const idx = s; if (x < -200 || x > W) continue; g.fillStyle = idx < rec ? '#e8a24a' : '#3a2c24'; UI.rr(g, x, 30, 190, 120, 10); g.fill();
      if (idx < rec) { UI.font(g, 30, 700, true); g.fillStyle = '#2b1f19'; g.fillText(String(idx + 1) + ' ' + APPS[idx].slice(0, 4), x + 20, 100); } }
  });
  st.scroll = 0;
  const cart = glbScreen(600, 100, (g, W, H, t) => { g.fillStyle = '#efe9d8'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a1e28'; UI.font(g, 38, 700, true); g.fillText('WORKFLOW', 16, 44); UI.font(g, 24, 600, true); g.fillStyle = '#c7701c'; g.fillText('DRAFT · DISABLED · review first', 16, 82);
    g.fillStyle = '#1a1e28'; g.fillRect(470, 16, 110, 68); g.fillStyle = '#e8a24a'; for (let i = 0; i < 3; i++) g.fillRect(480 + i * 34, 28, 24, 44); });

  loadSet('c13_workshop', { gain: 2.4, env: 0.6 }).then((s) => {
    set = s; Object.assign(N, s.nodes); scene.add(s.root); dressSet(scene, ctx, s.root, KITS.workshop);
    tileTex.forEach((tx, i) => { tx.force(0, null); N['tile_label_' + i].material = screenBasic(tx.tex, 0.9); });
    stepTex.forEach((tx, i) => { N['step_' + i].material = screenBasic(tx.tex, 0.95); });
    N.tape.material = screenBasic(tape.tex, 0.85); N.label_cart.material = screenBasic(cart.tex, 0.9); cart.force(0);
    const hm = dm('ghost_glass'); if (hm) { hm.transparent = true; hm.opacity = 0.62; hm.depthWrite = false; }
    ['hand', 'tile_0', 'tile_1', 'tile_2', 'cartridge', 'reel_l', 'reel_r'].forEach((n) => N[n]?.traverse((o) => { if (o.isMesh) o.castShadow = high; }));
    s.root.traverse((o) => { if (o.isMesh && o.userData.static) o.receiveShadow = high; });
    st.base = {}; ['hand', 'ripple', 'cartridge', 'ev_0', 'ev_1', 'ev_2', 'tile_0', 'tile_1', 'tile_2'].forEach((n) => (st.base[n] = N[n].position.clone()));
    N.ev_0.parent.updateMatrixWorld(true); st.ready = true;
  }).catch((e) => { console.warn('c13 set failed', e); st.failed = true; });

  const sx = new Spring(22, 9), sy = new Spring(22, 9); const press = [0, 0, 0]; let lastEv = -1; const hpos = new THREE.Vector3(); const blue = col('#6f8dff'), amber = col('#ffa94a');
  // Blender (x, y, z) -> three (x, z, -y)
  const tilePos = (i) => new THREE.Vector3(i * 0.34, 0, 0);
  return {
    steps: 2, goals: [0.6, 1], scene, camera, assets: ['c13_workshop'], kRate: 0.45,
    post: { grade: { sh: [0.95, 0.97, 1.02], hi: [1.08, 1.0, 0.88], sat: 0.92, haze: [0.4, 0.3, 0.2] }, bloom: 0.25, threshold: 0.94, radius: 0.35 },
    isReady: () => st.ready || st.failed,
    copy: [
      { title: 'Teach Mode: show it once.', text: 'With your explicit permission, Thozha observes which apps you use during a short, time-limited session.', pos: 'left', badge: 'Experimental: implemented in source, physical acceptance pending. This scene is illustrative.' },
      { title: 'It becomes a reviewable workflow.', text: 'Only safe, typed steps are proposed. The draft stays disabled until you review and enable it.', pos: 'left', badge: 'Illustrative: nothing is recorded in your browser.' },
    ],
    enter() { ctx.ui.replaceChildren(); ctx.speech.play('teach', 'Owner · sample voice'); st.n = 0; lastEv = -1; },
    exit() { ctx.speech.stop(); },
    update({ t: tAbs, dt, step, pointer, exit }) {
      hz.userData.tick(tAbs);
      if (!st.ready) { camera.position.set(0.15, 1.45, 3.4); camera.lookAt(0.1, 1.1, 0); return; }
      const GOALS = [0.6, 1]; if (st.t0 == null) { st.t0 = tAbs; st.kq = st.fromEnd ? 1 : 0; }
      const t = tAbs - st.t0, goal = GOALS[Math.min(step ?? 0, 1)]; st.kq = ctx.reduced ? goal : damp(st.kq, goal, 0.45, dt); const k = st.kq;
      const rec = seg(k, 0, 0.6); st.n = Math.min(EVENTS.length, rec * EVENTS.length * 1.02); const ev = Math.min(EVENTS.length - 1, Math.floor(st.n));
      if (ev !== lastEv && st.n > 0.05) { lastEv = ev; ctx.audio.play('tick'); }
      const cartP = ease(seg(k, 0.6, 0.78)), rep = seg(k, 0.8, 1); st.cart = cartP; st.replay = rep;
      // ghost hand: during recording it visits the tile of each app event; during replay it visits all three in amber
      let target = null, phaseMode = 'rec', pressAmt = 0, tileIdx = -1;
      if (rep > 0) { phaseMode = 'play'; const q = rep * 3.0; tileIdx = Math.min(2, Math.floor(q)); const f = q - tileIdx; target = tilePos(tileIdx); pressAmt = Math.sin(Math.min(1, f * 1.6) * Math.PI); }
      else if (st.n > 0 && cartP < 0.05) { const e = EVENTS[ev], f = st.n - ev; if (e[1] >= 0) { tileIdx = e[1]; target = tilePos(tileIdx); pressAmt = Math.sin(Math.min(1, f * 1.4) * Math.PI) * 1.0; } else { target = null; } }
      const hb = st.base.hand; const wantX = target ? target.x : (st.hx ?? 0.34);
      st.hx = damp(st.hx ?? 0, wantX, 7, dt); const wantY = target ? lerp(-0.2, -0.365, pressAmt) : -0.08 + Math.sin(t * 1.6) * 0.02 + (cartP > 0.05 && rep <= 0 ? 0.12 : 0); st.hy = damp(st.hy ?? -0.08, wantY, 12, dt);
      N.hand.position.set(hb.x + st.hx, hb.y + st.hy, hb.z);
      const hmat = dm('ghost_glass'); if (hmat) { const c = phaseMode === 'play' ? amber : blue; hmat.emissive.lerp(c, 0.2); hmat.emissiveIntensity = 0.8 + pressAmt * 1.4; hmat.opacity = (st.n > 0 || rep > 0) ? 0.62 : 0.3; }
      handL.position.copy(N.hand.position).add(new THREE.Vector3(0, -0.2, 0.15)); handL.color.copy(phaseMode === 'play' ? amber : blue); handL.intensity = 0.5 + pressAmt * 1.2;
      // ripple ring marks each press on the tile
      { const rp = N.ripple, rb = st.base.ripple, rm = dm('ripple_m'); const f = pressAmt > 0.55 ? 1 : 0; st.rf = f ? Math.min(1, (st.rf ?? 0) + dt * 2.2) : 0; rp.visible = f > 0 || (st.rf ?? 0) > 0;
        rp.position.set(rb.x + (target ? target.x : 0), rb.y, rb.z); rp.scale.setScalar(0.6 + (st.rf ?? 0) * 1.4); if (rm) { rm.transparent = true; rm.opacity = 1 - (st.rf ?? 0); rm.emissive.copy(phaseMode === 'play' ? amber : blue); } }
      // tiles press + label state
      for (let i = 0; i < 3; i++) { const want = i === tileIdx ? pressAmt : 0; press[i] = damp(press[i], want, 25, dt); N['tile_' + i].position.y = st.base['tile_' + i].y - press[i] * 0.02;
        const mode = i === tileIdx && pressAmt > 0.15 ? phaseMode : (rep > 0 || st.n > 0) && !(i === tileIdx) && st.n >= EVENTS.findIndex((e) => e[1] === i) + 1 ? 'done' : ''; if (tileTex[i].mode !== mode) { tileTex[i].mode = mode; tileTex[i].force(t, mode === 'done' ? '' : mode); } }
      // evidence tokens drop into the tray
      EVENTS.filter((e) => e[1] < 0).forEach((e, j) => { const idx = EVENTS.indexOf(e); const f = ease(seg(st.n, idx + 0.15, idx + 0.9)); const b = st.base['ev_' + j]; const o = N['ev_' + j]; o.visible = st.n > idx; o.position.set(b.x, b.y + (1 - f) * 0.5 + 0.0, b.z + (1 - f) * 0.1); o.rotation.set((1 - f) * 2.2, (1 - f) * 1.2 + j, 0); });
      // reels, tape and the red record lamp
      const recording = st.n > 0.05 && st.n < EVENTS.length - 0.05 && cartP < 0.05; const spin = recording ? 3.2 : cartP > 0.05 && cartP < 1 ? 1.2 : 0.15;
      N.reel_l.rotation.z += dt * spin; N.reel_r.rotation.z -= dt * spin * 0.85; st.scroll += dt * (recording ? 60 : 0); if (st.scroll > 220) st.scroll -= 220;
      const rl = dm('rec_lamp_m'); if (rl) rl.emissiveIntensity = recording ? 2.5 + Math.sin(t * 8) : cartP > 0.9 ? 0.0 : 0.4;
      // cartridge: ejected from the deck, arcs to the dock, then glows amber
      const cb = st.base.cartridge; const dockDx = 0, deckX = -(1.28 - 0.3); // deck is 0.98 m left of dock in x
      const cp = cartP; const from = new THREE.Vector3(-0.92, 0.52, 0.0), to = new THREE.Vector3(0, 0, 0); const pos = from.clone().lerp(to, cp); pos.y += Math.sin(cp * Math.PI) * 0.25;
      N.cartridge.position.set(cb.x + pos.x, cb.y + pos.y, cb.z + pos.z + 0); N.cartridge.visible = cp > 0.02; N.cartridge.rotation.set(0, (1 - cp) * 0.6, 0);
      const dl = dm('dock_lamp_m'); if (dl) dl.emissiveIntensity = cp > 0.95 ? 1.6 + 0.8 * Math.sin(t * 3) : 0.2;
      tape.draw(t); stepTex.forEach((x) => x.draw(t));
      // camera: centred on the deck, slow push toward the dock when the workflow is saved
      const narrow = camera.aspect < 1; sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt); const intro = 1 - easeIO(seg(t, 0, 2.4)); const push = cartP;
      const dist = narrow ? 7.6 : 3.7;
      camera.position.set(0.1 + px * 0.3 + intro * 0.8 + push * 0.3, 1.8 + py * 0.08 + intro * 0.3, dist - push * 0.15 + intro * 1.0 + Math.max(0, exit) * 1.6);
      camera.lookAt(0.08 + push * 0.25, 1.1, 0); camera.fov = (narrow ? 40 : 36) + Math.max(0, exit) * 14; camera.updateProjectionMatrix();
    },
  };
}
