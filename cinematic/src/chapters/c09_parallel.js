import * as THREE from 'three';
import { easeIO, seg, lerp, Spring, PAL, UI, surface, haze, glowSprite } from '../core/kit.js';
import { chips } from './ui.js';
import { dressSet, KITS } from './dressing.js';
import { loadSet, bindScreen, fovFor, worldPos } from './bake89.js';

/* 09 - Non-blocking (grounded: actions/background_tasks.py returns a task id immediately; TaskEngine runs
   up to 2 tasks on worker threads; the app announces completion with request_say; cancel / steer exist).
   Set: "the dispatch bench" (blender/c09_bench.py). The conversation lane is the amber console in front - it stays
   open. Behind it two task lanes work in parallel: a gantry that builds a layered deliverable (task 1) and a
   scanning conveyor that inspects bearings (task 2). Both read their progress from the same simulated task state
   that drives their screens, LEDs, and the wall board. The voice ribbon is a braid of fine amber strands from the
   microphone. Progress here is simulated; the behaviour it illustrates (non-blocking tasks) is real. */
const COLS = { amber: '#e8bd83', blue: '#92aaff', green: '#73d4aa', red: '#e47e8c', dim: '#7c8492' };
const STEPS = [['reading sources', 'drafting pages', 'writing files', 'running checks'], ['collecting parts', 'scanning bearings', 'comparing specs', 'writing the report']];
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020307'); 
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.3;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 80);
  const tasks = [{ label: 'Portfolio website', p: 0, sp: 0.05, cancel: false, color: COLS.blue }, { label: 'Hexapod bearing research', p: 0, sp: 0.036, cancel: false, color: COLS.blue }];
  const conv = { chatting: false, lines: [], lastAsk: -99 };
  const px = ctx.quality() === 'high' ? 1 : 0.7;

  /* ---------------- screens (canvas) ---------------- */
  const lanePct = (tk) => Math.round(tk.p * 100);
  const laneDraw = (i) => (g, W, H, t) => {
    const tk = tasks[i], done = tk.p >= 1, st = tk.cancel ? 'CANCELLED' : done ? 'DONE' : 'RUNNING', col = tk.cancel ? COLS.red : done ? COLS.green : COLS.blue;
    g.fillStyle = '#080b12'; g.fillRect(0, 0, W, H); const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(146,170,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
    UI.font(g, H * 0.075, 700, true); g.fillStyle = col; g.fillText(`TASK ${i + 1}  ·  LANE ${i + 1}`, 34, H * 0.15);
    g.textAlign = 'right'; g.fillText(st, W - 34, H * 0.15); g.textAlign = 'left';
    UI.font(g, H * 0.115, 500); g.fillStyle = PAL.white; g.fillText(tk.label, 34, H * 0.3);
    UI.font(g, H * 0.3, 300, true); g.fillStyle = tk.cancel ? COLS.red : PAL.white; g.fillText(`${lanePct(tk)}`, 34, H * 0.66); const nw = g.measureText(`${lanePct(tk)}`).width; UI.font(g, H * 0.12, 400, true); g.fillStyle = COLS.dim; g.fillText('%', 44 + nw, H * 0.66);
    UI.font(g, H * 0.07, 500); g.fillStyle = tk.cancel ? COLS.red : done ? COLS.green : PAL.text; g.textAlign = 'right';
    g.fillText(tk.cancel ? 'stopped by owner' : done ? 'report ready · told by voice' : STEPS[i][Math.min(3, Math.floor(tk.p * 4))], W - 34, H * 0.5); g.textAlign = 'left';
    UI.font(g, H * 0.052, 400, true); g.fillStyle = COLS.dim; g.textAlign = 'right'; g.fillText(`worker thread ${i + 1} of 2  ·  runs while you talk`, W - 34, H * 0.6); g.textAlign = 'left';
    UI.bar(g, 34, H * 0.78, W - 68, H * 0.06, tk.p, col);
    for (let s = 0; s < 10; s++) { g.fillStyle = tk.p * 10 > s ? col : 'rgba(255,255,255,.12)'; UI.rr(g, 34 + s * ((W - 68) / 10), H * 0.89, (W - 68) / 10 - 8, H * 0.045, 4); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.04)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  };
  const consoleDraw = (g, W, H, t) => {
    g.fillStyle = '#0b0906'; g.fillRect(0, 0, W, H); const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(232,189,131,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = COLS.amber; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
    UI.font(g, H * 0.085, 700, true); g.fillStyle = COLS.amber; g.fillText('CONVERSATION  ·  OPEN', 30, H * 0.15); g.textAlign = 'right'; g.fillStyle = COLS.green; g.fillText('● live', W - 30, H * 0.15); g.textAlign = 'left';
    const L = conv.chatting ? conv.lines : [['Owner', 'Start the portfolio and the bearing research.'], ['Thozha', 'Both started. Two lanes are working. I am still here.']];
    let y = H * 0.3; L.forEach(([who, tx], i) => { const me = who === 'Owner'; g.fillStyle = me ? 'rgba(255,255,255,.08)' : 'rgba(232,189,131,.16)'; UI.rr(g, me ? 30 : 90, y - H * 0.075, W - 120, H * 0.17, 16); g.fill(); UI.font(g, H * 0.05, 700, true); g.fillStyle = me ? COLS.dim : COLS.amber; g.fillText(who.toUpperCase(), me ? 48 : 108, y - H * 0.02); UI.font(g, H * 0.075, 400); g.fillStyle = PAL.white; UI.wrap(g, tx, me ? 48 : 108, y + H * 0.065, W - 160, H * 0.08, 1); y += H * 0.24; });
    const lv = conv.chatting ? 0.5 + 0.5 * Math.sin(t * 9) : 0.1 + 0.05 * Math.sin(t * 2); g.strokeStyle = COLS.amber; g.lineWidth = 3; g.beginPath();
    for (let i = 0; i <= 80; i++) { const x = 30 + (W - 60) * i / 80, e = Math.sin(i / 80 * Math.PI); const yy = H * 0.9 + Math.sin(i * 0.6 + t * 7) * e * H * 0.06 * lv * 2; i ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke();
  };
  const wallDraw = (g, W, H, t) => {
    g.fillStyle = '#070a11'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(146,170,255,.5)'; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
    UI.font(g, H * 0.1, 700, true); g.fillStyle = PAL.white; g.fillText('THREE LANES · ONE VOICE', 40, H * 0.17); UI.font(g, H * 0.05, 400, true); g.fillStyle = COLS.dim; g.textAlign = 'right'; g.fillText('simulated progress', W - 40, H * 0.15); g.textAlign = 'left';
    const rows = [['CONVERSATION', COLS.amber, null], ['TASK 1', COLS.blue, tasks[0]], ['TASK 2', COLS.blue, tasks[1]]];
    rows.forEach(([name, col, tk], r) => { const y = H * (0.32 + r * 0.22), x0 = W * 0.26, bw = W * 0.7; UI.font(g, H * 0.07, 600, true); g.fillStyle = tk && tk.cancel ? COLS.red : col; g.fillText(name, 40, y + H * 0.055);
      g.fillStyle = 'rgba(255,255,255,.07)'; UI.rr(g, x0, y, bw, H * 0.09, 10); g.fill();
      if (!tk) { g.fillStyle = 'rgba(232,189,131,.55)'; for (let i = 0; i < 70; i++) { const h2 = (conv.chatting ? 0.25 + 0.7 * Math.abs(Math.sin(i * 0.9 + t * 8)) : 0.15 + 0.1 * Math.abs(Math.sin(i * 0.5 + t * 2))) * H * 0.075; g.fillRect(x0 + 10 + i * (bw - 20) / 70, y + H * 0.045 - h2 / 2, 5, h2); } UI.font(g, H * 0.045, 500, true); g.fillStyle = COLS.amber; g.fillText(conv.chatting ? 'answering a question' : 'open — ask anything', x0 + 14, y + H * 0.158); }
      else { const c2 = tk.cancel ? COLS.red : tk.p >= 1 ? COLS.green : col; g.fillStyle = c2; UI.rr(g, x0, y, Math.max(18, bw * tk.p), H * 0.09, 10); g.fill(); UI.font(g, H * 0.045, 500, true); g.fillStyle = COLS.dim; g.fillText(`${tk.label}  ·  ${tk.cancel ? 'cancelled' : tk.p >= 1 ? 'done' : lanePct(tk) + '%'}`, x0 + 14, y + H * 0.158); } });
  };
  const mk = (w, h, fn) => surface(Math.round(w * px), Math.round(h * px), (g, rw, rh, t) => { g.save(); g.scale(rw / w, rh / h); fn(g, w, h, t); g.restore(); });
  window.__sA = null; const sA = mk(1024, 576, laneDraw(0)), sB = mk(1024, 576, laneDraw(1)), sC = mk(1024, 512, consoleDraw), sW = mk(1536, 570, wallDraw); window.__sA = sA; window.__nodesRef = () => set.n;

  /* ---------------- lights ---------------- */
  scene.add(new THREE.HemisphereLight('#1b2540', '#06070a', 0.15));
  const lA = new THREE.PointLight('#9db4ff', 2.5, 7, 2); lA.position.set(-2.375, 3.0, -1.0); const lB = lA.clone(); lB.position.x = 2.375; const lC = new THREE.PointLight('#ffb36b', 2, 6, 2); lC.position.set(0, 2.6, 1.9);
  const noz = new THREE.PointLight('#ffe6c4', 0.8, 1.6, 2), scn = new THREE.PointLight('#bcd0ff', 0.8, 1.4, 2); scene.add(lA, lB, lC, noz, scn);
  const dust = haze(ctx.quality() === 'high' ? 420 : 150, [11, 3.4, 9], '#a9b8ff', 0.02, 0.3, 11); dust.position.set(0, 1.7, -0.6); scene.add(dust);

  /* ---------------- voice ribbon: braided strands from the microphone ---------------- */
  const NS = 9, NP = 180, strands = [];
  const ribMat = new THREE.LineBasicMaterial({ color: new THREE.Color('#ffc98a'), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (let s = 0; s < NS; s++) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3)); const ln = new THREE.Line(geo, s % 3 === 0 ? ribMat.clone() : ribMat); ln.frustumCulled = false; if (s % 3 === 0) ln.material.opacity = 0.9; scene.add(ln); strands.push(ln); }
  const ribbonAmp = { v: 0 };
  const micAt = new THREE.Vector3(-0.72, 1.14, 1.96), endAt = new THREE.Vector3(1.6, 2.15, 1.6);
  const bell = glowSprite('#73d4aa', 0.9, 0); scene.add(bell);

  /* ---------------- the Blender set ---------------- */
  const set = { ready: false, n: null, base: {}, leds: { A: [], B: [] } };
  loadSet('c09_bench', { lit: 0.9, propEnv: 0.6, bakedEnv: 0.2, emitCap: 1.5 }).then(({ root, nodes }) => {
    scene.add(root); dressSet(scene, ctx, root, KITS.bench); set.n = nodes; ['Screen_A', 'Screen_B', 'Screen_C', 'Screen_W'].forEach((n, i) => bindScreen(nodes[n], [sA, sB, sC, sW][i].tex, 1.0));
    ['gantryA', 'carriageA', 'scanLine', 'scanHead'].forEach((n) => (set.base[n] = nodes[n].position.clone())); for (let i = 0; i < 6; i++) set.base['bearing_' + i] = nodes['bearing_' + i].position.clone();
    for (let i = 0; i < 10; i++) for (const L of ['A', 'B']) { const m = nodes[`led${L}_${i}`].material = nodes[`led${L}_${i}`].material.clone(); m.emissive = new THREE.Color('#0f2230'); m.emissiveIntensity = 0.6; set.leds[L].push(m); }
    for (let i = 0; i < 8; i++) { const m = nodes['layerA_' + i]; m.material = m.material.clone(); }
    if (nodes.lamp_bulb) nodes.lamp_bulb.material.emissiveIntensity = 3;
    set.ready = true;
  });

  /* ---------------- interaction ---------------- */
  let announced = [false, false], askTimer, lastDraw = -1;
  const ask = () => { clearTimeout(askTimer); conv.chatting = true; conv.lines = [['Owner', 'What is the weather tomorrow?']]; ctx.speech.play('mid_talk', 'Owner · sample voice', () => { conv.lines = [['Owner', 'What is the weather tomorrow?'], ['Thozha', 'Rain after four. Your tasks are still running.']]; ctx.speech.play('mid_answer', 'Thozha · sample voice', () => (conv.chatting = false)); }); };
  const sx = new Spring(25, 9), sy = new Spring(25, 9);
  const tmp = new THREE.Vector3(), tl = new THREE.Vector3(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const wrap = (x, a, b) => a + ((((x - a) % (b - a)) + (b - a)) % (b - a));
  return {
    steps: 2, goals: [0.5, 1], scene, camera, assets: [], kRate: 1.0,
    isReady: () => set.ready,
    post: { grade: { sh: [0.9, 0.99, 1.08], hi: [1.0, 1.01, 1.02], sat: 0.92, haze: [0.15, 0.3, 0.55] }, bloom: 0.35, threshold: 0.9, radius: 0.5 },
    copy: [
      { title: 'Keep talking while it works.', text: 'Starting a task returns at once. The work continues on its own threads, two tasks at a time.', pos: 'topright', badge: 'Grounded in the background-task engine. Progress here is simulated.' },
      { title: 'Interrupt, steer or cancel.', text: 'Ask something else mid-task. When work finishes, Thozha tells you — without stopping the conversation.', pos: 'topright' },
    ],
    enter() { tasks.forEach((t) => { t.p = 0; t.cancel = false; }); lastDraw = -1; announced = [false, false]; conv.chatting = false; chips(ctx, 'While the tasks run', ['Ask about the weather', 'Cancel task 2'], (i) => { if (i === 0) ask(); else { tasks[1].cancel = true; ctx.audio.play('reject'); ctx.live.textContent = 'Task 2 cancelled. Task 1 keeps running.'; } }); askTimer = setTimeout(ask, 1800); },
    exit() { clearTimeout(askTimer); conv.chatting = false; ctx.speech.stop(); },
    demo() { ask(); },
    update({ t, dt, k, pointer, exit, speech }) {
      dust.userData.tick(t);
      tasks.forEach((tk, i) => { if (!tk.cancel) tk.p = Math.min(1, tk.p + dt * tk.sp * (0.6 + k * 0.6)); if (tk.p >= 1 && !announced[i]) { announced[i] = true; ctx.audio.play('notify'); ctx.live.textContent = i === 0 ? 'Thozha: “Your portfolio is ready.”' : 'Thozha: “The bearing report is ready.”'; bell.userData.t = t; bell.userData.i = i; } });
      if (set.ready) {
        const n = set.n, b = set.base, A = tasks[0], B = tasks[1];
        // lane A: gantry sweeps while building; carriage traverses; layers appear with progress; nozzle glows while working
        const wa = A.p < 1 && !A.cancel ? 1 : 0;
        n.gantryA.position.x = b.gantryA.x + Math.sin(t * 0.8) * 1.15 * (wa ? 1 : 0.0) + (wa ? 0 : 1.6);
        n.carriageA.position.z = b.carriageA.z + Math.sin(t * 2.6) * 0.38 * wa; n.carriageA.position.y = b.carriageA.y;
        for (let i = 0; i < 8; i++) { const L = n['layerA_' + i], s = THREE.MathUtils.clamp(A.p * 8.4 - i, 0, 1); L.visible = s > 0.001; L.scale.set(1, s, 1); L.position.y = (b['layerA_' + i]?.y ?? L.position.y); if (!b['layerA_' + i]) b['layerA_' + i] = L.position.clone(); L.position.y = b['layerA_' + i].y - (1 - s) * 0.014; }
        // lane B: belt rollers spin, bearings advance to the scanner, scan line sweeps, head tracks
        const wb = B.p < 1 && !B.cancel ? 1 : 0; ctxBelt.v += dt * 0.55 * wb;
        n.rollerB_0.rotation.z = -ctxBelt.v * 6; n.rollerB_1.rotation.z = -ctxBelt.v * 6;
        for (let i = 0; i < 6; i++) { const bp = b['bearing_' + i], o = n['bearing_' + i]; const x = wrap(bp.x - 2.375 + ctxBelt.v, -1.95, 1.95) + 2.375; o.position.x = x; const near = Math.abs(x - 2.375); o.rotation.y = near < 0.5 ? (0.5 - near) * 10 : 0; const sc = THREE.MathUtils.clamp((1.95 - Math.abs(x - 2.375)) * 6, 0, 1); o.scale.setScalar(sc * 0.5); }
        n.scanLine.position.x = b.scanLine.x + Math.sin(t * 2.1) * 0.3 * wb; n.scanLine.visible = !!wb; n.scanHead.position.z = b.scanHead.z + Math.sin(t * 1.3) * 0.3 * wb;
        // lights on the moving parts
        noz.position.copy(worldPos(n.nozzleTipA)).add(V(0, -0.05, 0.05)); noz.intensity = wa ? 0.9 + 0.3 * Math.sin(t * 20) : 0.05; scn.position.copy(worldPos(n.scanLine)).add(V(0, 0.25, 0.0)); scn.intensity = wb ? 1.1 : 0.05;
        // progress LEDs: filled = lane colour, current one pulses
        [['A', A], ['B', B]].forEach(([L, tk]) => set.leds[L].forEach((m, i) => { const on = tk.p * 10 > i, cur = Math.floor(tk.p * 10) === i && !tk.cancel && tk.p < 1; const c = tk.cancel ? '#e47e8c' : tk.p >= 1 ? '#73d4aa' : '#92aaff'; m.emissive.set(on || cur ? c : '#0f2230'); m.emissiveIntensity = tk.cancel ? (on ? 2.2 : 0.4) : on ? 4 : cur ? 2 + 2 * Math.sin(t * 10) : 0.6; }));
        // screens
        const redraw = lastDraw < 0 || t - lastDraw >= 1 / 14; if (redraw) { lastDraw = t; sA.draw(t); sB.draw(t); sC.draw(t); sW.draw(t); }
      }
      // ribbon: braid of amber strands from the mic; amplitude follows the real speech envelope (or a quiet idle breath)
      ribbonAmp.v = lerp(ribbonAmp.v, Math.min(1, speech.open * 1.2 + (conv.chatting ? 0.25 : 0.04)), 0.2);
      for (let s = 0; s < NS; s++) { const a = strands[s].geometry.attributes.position; const ph = s * 0.7, off = (s - (NS - 1) / 2) * 0.012;
        for (let i = 0; i < NP; i++) { const u = i / (NP - 1), e = Math.sin(u * Math.PI); const x = lerp(micAt.x, endAt.x, u), y0 = lerp(micAt.y, endAt.y, easeIO(u)) + 0.06 * Math.sin(u * 3.2 + t * 0.6);
          const amp = (0.008 + ribbonAmp.v * 0.05) * e; a.setXYZ(i, x, y0 + Math.sin(u * 38 - t * 9 + ph) * amp + off * e, micAt.z + Math.cos(u * 26 - t * 6 + ph * 1.3) * amp * 0.9); } a.needsUpdate = true; }
      ribMat.opacity = 0.35 + ribbonAmp.v * 0.5;
      if (bell.userData.t !== undefined) { const el = t - bell.userData.t; bell.material.opacity = Math.max(0, 1 - el / 2.2); const sc = set.n && set.n[bell.userData.i ? 'Screen_B' : 'Screen_A']; if (sc) bell.position.copy(worldPos(sc)).add(V(0, 0.5, 0.2)); }
      // camera: wide establishing shot of the whole bench, then a lower, closer view; portrait pans lane A -> lane B
      sx.t = pointer.x; sy.t = pointer.y; const mx = sx.step(dt), my = sy.step(dt); const e = easeIO(seg(k, 0.1, 1)); const portrait = camera.aspect < 1;
      if (!portrait) { tmp.set(lerp(0, 0.35, e), lerp(2.55, 1.85, e), lerp(6.4, 4.7, e)); tl.set(lerp(0, 0.0, e), lerp(1.15, 1.2, e), lerp(-1.2, -1.4, e)); }
      else { const fx = lerp(-1.4, 1.4, e); tmp.set(fx, 2.1, 3.7); tl.set(fx, 1.05, -1.4); }
      camera.position.set(tmp.x + mx * 0.2, tmp.y + my * 0.08, tmp.z - Math.max(0, exit) * 1.2); camera.lookAt(tl.x + mx * 0.05, tl.y, tl.z);
      camera.fov = fovFor(camera.aspect, lerp(42, 38, e), 62) + Math.max(0, exit) * 12; camera.updateProjectionMatrix();
    },
  };
}
const ctxBelt = { v: 0 };
