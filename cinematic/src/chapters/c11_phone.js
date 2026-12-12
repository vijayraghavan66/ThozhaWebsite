import { dressSet, KITS } from './dressing.js';
import * as THREE from 'three';
import { easeIO, seg, lerp, Spring, PAL, UI, surface, haze, glowSprite } from '../core/kit.js';
import { chips } from './ui.js';
import { loadSet, bindScreen, fovFor, worldPos } from './bake89.js';

/* 11 - Android companion (grounded: core/companion/* - USB-loopback pairing, owner approval of a device,
   task status/cancel with durable progress. core/confirm.py - irreversible actions (shutdown, restart,
   wifi toggle, close-everything) wait for a human CONFIRM with a 90 s timeout. No Android UI source is
   in the repository and physical pairing is not accepted yet, so both screens here are illustrative.)
   Set: "the walnut credenza" (blender/c11_companion.py): warm slat wall, credenza, desktop panel on an arm, a
   Thozha hub on a USB lead, and the real Redmi 9 model (CC BY) leaning in a machined dock. Beat 1 pairs the
   phone (QR on the desktop panel); beat 2 is the phone close-up where an irreversible request waits for a human. */
const PW = 540, PH = 1170;
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#030306');
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.45;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 40);
  const st = { stage: 'pair', choice: null, qr: 0, tAsk: 0 };
  const now = () => performance.now() / 1000;

  /* ---- phone display (540x1170) ---- */
  const phoneSurf = surface(PW, PH, (g, W, H, t) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.save(); UI.rr(g, 10, 10, W - 20, H - 20, 56); g.clip(); g.fillStyle = '#080a12'; g.fillRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(99,102,241,.22)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    UI.font(g, 24, 500); g.fillStyle = PAL.text; g.fillText('12:04', 46, 70); g.textAlign = 'right'; g.fillText('5G  82%', W - 46, 70); g.textAlign = 'left';
    UI.font(g, 38, 700, true); g.fillStyle = '#7c83ff'; g.fillText('T', 46, 140); g.fillStyle = PAL.white; g.fillText('HOZHA', 76, 140);
    const paired = st.stage !== 'pair'; g.fillStyle = paired ? 'rgba(115,212,170,.2)' : 'rgba(232,189,131,.2)'; UI.rr(g, W - 214, 108, 168, 44, 22); g.fill(); UI.font(g, 20, 600, true); g.fillStyle = paired ? PAL.green : PAL.amber; g.fillText(paired ? '● PAIRED' : '● PAIRING', W - 196, 138);
    if (st.stage === 'pair') {
      UI.font(g, 38, 500); g.fillStyle = PAL.white; g.fillText('Scan the invitation', 46, 250); UI.font(g, 24, 400); g.fillStyle = PAL.dim; g.fillText('Thozha › Setup › Companion', 46, 292);
      const s = 380, x0 = (W - s) / 2, y0 = 350; g.fillStyle = '#fff'; UI.rr(g, x0 - 20, y0 - 20, s + 40, s + 40, 20); g.fill();
      const R = (i) => (Math.sin(i * 91.3) * 43758.5) % 1; for (let i = 0; i < 25; i++) for (let j = 0; j < 25; j++) { const f = (i < 7 && j < 7) || (i > 17 && j < 7) || (i < 7 && j > 17); const on = f ? (i % 6 === 0 || j % 6 === 0 || (i % 6 > 1 && i % 6 < 5 && j % 6 > 1 && j % 6 < 5)) : Math.abs(R(i * 25 + j)) > 0.5; if (on) { g.fillStyle = '#000'; g.fillRect(x0 + i * s / 25, y0 + j * s / 25, s / 25 + 0.6, s / 25 + 0.6); } }
      const sy = y0 + ((t * 0.6) % 1) * s; g.fillStyle = 'rgba(99,102,241,.75)'; g.fillRect(x0 - 24, sy, s + 48, 5);
      UI.bar(g, 46, 850, W - 92, 12, st.qr, '#6366f1'); UI.font(g, 24, 400); g.fillStyle = PAL.dim; UI.wrap(g, st.qr >= 1 ? 'Owner approved this device on the desktop.' : 'Waiting for owner approval on the desktop…', 46, 900, W - 92, 32, 2);
      g.restore(); return;
    }
    // task feed
    UI.font(g, 22, 600, true); g.fillStyle = PAL.dim; g.fillText('TASKS', 46, 214);
    [['Portfolio website', st.choice === 'cancel' ? 'cancelled from phone' : 'running · round 7', st.choice === 'cancel' ? 0 : 0.7], ['Bearing research', 'done · report ready', 1]].forEach(([a, b, p], i) => { const y = 236 + i * 118; g.fillStyle = 'rgba(255,255,255,.06)'; UI.rr(g, 30, y, W - 60, 102, 20); g.fill(); UI.font(g, 28, 500); g.fillStyle = PAL.white; g.fillText(a, 56, y + 40); UI.font(g, 21, 400); g.fillStyle = PAL.dim; g.fillText(b, 56, y + 70); UI.bar(g, 56, y + 82, W - 112, 8, p, p >= 1 ? '#22c55e' : '#6366f1'); });
    if (st.stage === 'ask' || st.stage === 'result') {
      const y = 500, a = Math.min(1, (t - st.tAsk) * 3), res = st.stage === 'result'; g.save(); g.globalAlpha = a; g.fillStyle = '#141826'; UI.rr(g, 22, y, W - 44, 628, 34); g.fill(); g.strokeStyle = 'rgba(232,189,131,.9)'; g.lineWidth = 4; g.stroke();
      UI.font(g, 24, 700, true); g.fillStyle = PAL.amber; g.fillText('⚠  CONFIRM ON THIS PHONE', 52, y + 56);
      UI.font(g, 36, 600); g.fillStyle = PAL.white; UI.wrap(g, 'Shut down the PC when the portfolio build finishes?', 52, y + 120, W - 104, 46, 3);
      UI.font(g, 22, 400); g.fillStyle = PAL.dim; g.fillText('Irreversible · expires in ' + Math.max(0, 90 - Math.floor(t - st.tAsk)) + ' s', 52, y + 280);
      const btn = (x, yy, w, h, label, col, on) => { g.fillStyle = on ? col : 'rgba(255,255,255,.07)'; UI.rr(g, x, yy, w, h, h / 2); g.fill(); g.strokeStyle = col; g.lineWidth = 3; UI.rr(g, x, yy, w, h, h / 2); g.stroke(); UI.font(g, 30, 700); g.fillStyle = on ? '#08090c' : col; g.textAlign = 'center'; g.fillText(label, x + w / 2, yy + h / 2 + 11); g.textAlign = 'left'; };
      btn(46, y + 320, 210, 84, 'Approve', '#22c55e', st.choice === 'approve'); btn(W - 256, y + 320, 210, 84, 'Reject', PAL.red, st.choice === 'reject'); btn(46, y + 424, W - 92, 76, 'Cancel task instead', PAL.amber, st.choice === 'cancel');
      if (res) { UI.font(g, 24, 500); g.fillStyle = st.choice === 'approve' ? '#22c55e' : st.choice === 'reject' ? PAL.red : PAL.amber; UI.wrap(g, { approve: 'Approved. The PC shuts down after the build.', reject: 'Rejected. Nothing will be shut down.', cancel: 'Task cancelled. No confirmation needed.' }[st.choice], 52, y + 548, W - 104, 32, 2); }
      else { UI.font(g, 22, 400); g.fillStyle = PAL.dim; g.fillText('The model cannot press these for you.', 52, y + 548); }
      g.restore();
    }
    g.fillStyle = 'rgba(255,255,255,.45)'; UI.font(g, 16, 500, true); g.textAlign = 'center'; g.fillText('ILLUSTRATIVE UI', W / 2, H - 34); g.textAlign = 'left'; g.restore();
  });

  /* ---- desktop pairing panel (1600x1000) ---- */
  const deskSurf = surface(ctx.quality() === 'high' ? 1600 : 1100, ctx.quality() === 'high' ? 1000 : 688, (g, rw, rh, t) => {
    const W = 1600, H = 1000; g.setTransform(rw / W, 0, 0, rh / H, 0, 0);
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#16203a'); gr.addColorStop(1, '#0a0e1a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(8,10,16,.85)'; g.fillRect(0, 0, W, 44); UI.font(g, 20, 600); g.fillStyle = PAL.white; g.fillText('THOZHA  ·  Setup  ›  Companion', 24, 30); g.textAlign = 'right'; UI.font(g, 20, 400); g.fillStyle = PAL.text; g.fillText('12:04', W - 24, 30); g.textAlign = 'left';
    g.fillStyle = '#10141c'; UI.rr(g, 70, 90, W - 140, H - 160, 24); g.fill(); g.strokeStyle = 'rgba(146,170,255,.35)'; g.lineWidth = 3; g.stroke();
    UI.font(g, 56, 600); g.fillStyle = PAL.white; g.fillText('Companion phone', 120, 190); UI.font(g, 28, 400); g.fillStyle = PAL.dim; g.fillText('Pair over a local USB loopback. You approve every device.', 120, 238);
    // QR invitation (left)
    const s = 360, x0 = 150, y0 = 330; g.fillStyle = '#fff'; UI.rr(g, x0 - 22, y0 - 22, s + 44, s + 44, 22); g.fill();
    const R = (i) => (Math.sin(i * 91.3) * 43758.5) % 1; for (let i = 0; i < 25; i++) for (let j = 0; j < 25; j++) { const f = (i < 7 && j < 7) || (i > 17 && j < 7) || (i < 7 && j > 17); const on = f ? (i % 6 === 0 || j % 6 === 0 || (i % 6 > 1 && i % 6 < 5 && j % 6 > 1 && j % 6 < 5)) : Math.abs(R(i * 25 + j)) > 0.5; if (on) { g.fillStyle = '#000'; g.fillRect(x0 + i * s / 25, y0 + j * s / 25, s / 25 + 0.6, s / 25 + 0.6); } }
    UI.font(g, 24, 500, true); g.fillStyle = PAL.pri; g.fillText('INVITATION  ·  expires in 04:52', x0 - 22, y0 + s + 76);
    // device + status (right)
    const rx = 700; UI.font(g, 26, 600, true); g.fillStyle = PAL.dim; g.fillText('DEVICE', rx, 350);
    g.fillStyle = 'rgba(255,255,255,.06)'; UI.rr(g, rx, 376, 760, 130, 20); g.fill(); UI.font(g, 40, 600); g.fillStyle = PAL.white; g.fillText('Redmi 9', rx + 30, 436); UI.font(g, 26, 400); g.fillStyle = st.stage === 'pair' ? PAL.amber : PAL.green; g.fillText(st.stage === 'pair' ? (st.qr >= 1 ? 'asking to pair' : 'waiting for scan…') : 'paired · USB loopback', rx + 30, 480);
    if (st.stage === 'pair') { g.fillStyle = st.qr >= 1 ? '#22c55e' : 'rgba(255,255,255,.1)'; UI.rr(g, rx + 540, 400, 190, 70, 35); g.fill(); UI.font(g, 28, 700); g.fillStyle = st.qr >= 1 ? '#08090c' : PAL.dim; g.textAlign = 'center'; g.fillText('Approve', rx + 635, 446); g.textAlign = 'left'; }
    UI.font(g, 26, 600, true); g.fillStyle = PAL.dim; g.fillText('STATUS', rx, 590); UI.font(g, 38, 500); g.fillStyle = st.stage === 'ask' ? PAL.amber : st.stage === 'result' ? (st.choice === 'approve' ? PAL.green : st.choice === 'reject' ? PAL.red : PAL.amber) : PAL.white;
    UI.wrap(g, st.stage === 'pair' ? 'New device wants to pair. Approve on this computer?' : st.stage === 'idle' ? 'Paired. Tasks and progress appear on the phone.' : st.stage === 'ask' ? 'Waiting for confirmation on the phone… 90 s' : { approve: 'Confirmed by owner. Shutdown scheduled after the build.', reject: 'Owner rejected. Shutdown not scheduled.', cancel: 'Task cancelled from the companion.' }[st.choice], rx, 646, 760, 52, 3);
    UI.font(g, 20, 500, true); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillText('ILLUSTRATIVE  ·  pairing is not yet accepted on a physical device', 120, H - 100);
    const sh = g.createLinearGradient(0, 0, W, H); sh.addColorStop(0, 'rgba(255,255,255,.05)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
  });

  /* ---- lights ---- */
  scene.add(new THREE.HemisphereLight('#2a3352', '#0a0806', 0.5));
  const key = new THREE.SpotLight('#ffe2c4', 5, 4, 0.5, 0.9, 1.6); key.position.set(0.9, 1.8, 0.9); key.target.position.set(0.3, 0.86, -0.12); scene.add(key, key.target);
  const rim = new THREE.SpotLight('#7f98ff', 10, 5, 0.6, 0.9, 1.4); rim.position.set(0.9, 1.5, -1.0); rim.target.position.set(0.3, 0.86, -0.12); scene.add(rim, rim.target);
  const lampL = new THREE.PointLight('#ffb36b', 1.2, 3.5, 2); lampL.position.set(1.05, 1.1, -0.8); scene.add(lampL);
  const spill = new THREE.PointLight('#8fa6ff', 0.9, 2.2, 2); spill.position.set(-0.4, 1.15, -0.55); scene.add(spill);
  const glowP = new THREE.PointLight('#8fa6ff', 0.0, 0.8, 2); scene.add(glowP);
  const dust = haze(ctx.quality() === 'high' ? 160 : 60, [2.4, 1.2, 1.6], '#ffd9a8', 0.012, 0.3, 11); dust.position.set(0.2, 1.1, -0.3); scene.add(dust);

  /* ---- link light: desktop -> phone ---- */
  const A = new THREE.Vector3(-0.2, 1.1, -0.74), B = new THREE.Vector3(0.3, 0.92, -0.14), curve = new THREE.CatmullRomCurve3([A, new THREE.Vector3(0.0, 1.22, -0.5), B]);
  const linkLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(60)), new THREE.LineBasicMaterial({ color: '#e8bd83', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); scene.add(linkLine);
  const pkt = glowSprite('#ffcf94', 0.07, 0); scene.add(pkt);

  const set = { ready: false, n: null, q: {}, phoneQ: null };
  loadSet('c11_companion', { lit: 0.55, propEnv: 0.8, bakedEnv: 0.4, emitCap: 2 }).then(({ root, nodes }) => {
    scene.add(root); set.n = nodes; dressSet(scene, ctx, root, KITS.companion); bindScreen(nodes.Screen_P, phoneSurf.tex, 1.0); bindScreen(nodes.Screen_D, deskSurf.tex, 1.0);
    ['phone', 'Screen_P'].forEach((k2) => (set.q[k2] = { q: nodes[k2].quaternion.clone(), p: nodes[k2].position.clone(), s: nodes[k2].scale.clone() }));
    if (nodes.paperLamp) { nodes.paperLamp.material.emissiveIntensity = 2; lampL.position.copy(worldPos(nodes.paperLamp)); }
    set.ready = true;
  });

  const sx = new Spring(25, 9), sy = new Spring(25, 9), tilt = new Spring(60, 8);
  const choose = (i) => { st.choice = ['approve', 'reject', 'cancel'][i]; st.stage = 'result'; ctx.audio.play(['approve', 'reject', 'reject'][i]); tilt.v += 5; ctx.live.textContent = { approve: 'Approved on the phone → desktop schedules the shutdown.', reject: 'Rejected on the phone → nothing happens.', cancel: 'Task cancelled from the phone → the build stops.' }[st.choice]; };
  const askNow = () => { if (st.stage === 'ask' || st.stage === 'result') return; st.stage = 'ask'; st.tAsk = now(); ctx.audio.play('notify'); chips(ctx, 'Your decision on the phone', ['Approve', 'Reject', 'Cancel task'], choose, { cls: ['ok', 'no', 'warn'] }); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), tmp = new THREE.Vector3(), tl = new THREE.Vector3(), qx = new THREE.Quaternion(), eu = new THREE.Euler();
  const HERO = 1.3; // the phone is scaled up 30% as the hero object
  return {
    steps: 3, goals: [0.25, 0.65, 1], scene, camera, assets: ['phone'], kRate: 1.2,
    isReady: () => set.ready,
    post: { grade: { sh: [0.95, 0.95, 1.05], hi: [1.08, 0.99, 0.88], sat: 0.95, haze: [0.4, 0.25, 0.25] }, bloom: 0.35, threshold: 0.9, radius: 0.5 },
    copy: [
      { title: 'Your phone becomes a companion.', text: 'Pair it once, then follow tasks and their progress from anywhere in the house.', pos: 'left', badge: 'Illustrative phone interface. Thozha’s companion transport exists; physical device pairing is not yet accepted.' },
      { title: 'Irreversible actions ask first.', text: 'Shutting down, restarting or closing everything waits for a human. The model cannot press Confirm for you.', pos: 'left' },
      { title: 'Your decision changes what happens.', text: 'Approve, reject, or cancel the task entirely.', pos: 'left' },
    ],
    enter() { st.stage = 'pair'; st.qr = 0; st.choice = null; ctx.ui.replaceChildren(); },
    onStep(s) { if (s >= 1) askNow(); },
    demo() { askNow(); if (st.stage === 'ask') choose(0); },
    update({ t, dt, k, step, pointer, exit }) {
      dust.userData.tick(t); const n = now();
      if (st.stage === 'pair') { st.qr = Math.min(1, st.qr + dt * 0.3); if (st.qr >= 1 && step === 0 && n - (st.tPaired ||= n) > 1.2) st.stage = 'idle'; }
      if (step >= 1 && st.stage !== 'ask' && st.stage !== 'result') askNow();
      if (set.ready) {
        phoneSurf.draw(n); deskSurf.draw(t);
        const tl_ = tilt.step(dt); tilt.t = 0; const bob = Math.sin(t * 0.9) * 0.0015;
        eu.set(pointer.y * -0.18 + tl_ * 0.05, pointer.x * 0.35 + (step >= 1 ? 0.0 : -0.25), 0); qx.setFromEuler(eu);
        ['phone', 'Screen_P'].forEach((k2) => { const o = set.n[k2], b = set.q[k2]; o.quaternion.copy(qx).multiply(b.q); o.scale.copy(b.s).multiplyScalar(HERO); o.position.copy(b.p); o.position.y += bob + 0.022; });
        // the dock sits under the phone; keep scaling about the phone centre (origin is the phone centre)
        const ask = st.stage === 'ask'; const f = ask ? seg(n - st.tAsk, 0, 1.1) : 0; linkLine.material.opacity = ask ? 0.6 : 0.08; pkt.material.opacity = ask && f < 1 ? 1 : 0; pkt.position.copy(curve.getPoint(Math.min(1, f)));
        glowP.position.copy(set.n.phone.position).add(V(0, 0.02, 0.18)); set.n.hubRing.material.emissiveIntensity = 1 + 0.6 * Math.sin(t * 3); set.n.dockRing.material.emissiveIntensity = st.stage === 'pair' ? 0.6 : 1.8;
      }
      // camera: beat 1 wide enough for the panel + phone together, beats 2-3 close on the phone, centre-right
      sx.t = pointer.x; sy.t = pointer.y; const mx = sx.step(dt), my = sy.step(dt); const close = easeIO(seg(k, 0.15, 0.5)); const portrait = camera.aspect < 1;
      if (!portrait) { tmp.set(lerp(0.1, 0.42, close), lerp(1.03, 0.95, close), lerp(0.8, 0.5, close)); tl.set(lerp(0.1, 0.2, close), lerp(0.99, 0.9, close), lerp(-0.42, -0.12, close)); }
      else { tmp.set(lerp(-0.05, 0.3, close), lerp(1.05, 0.94, close), lerp(0.95, 0.5, close)); tl.set(lerp(-0.12, 0.3, close), lerp(1.0, 0.9, close), lerp(-0.4, -0.12, close)); }
      camera.position.set(tmp.x + mx * 0.04, tmp.y + my * 0.02, tmp.z - Math.max(0, exit) * 0.6); camera.lookAt(tl.x + mx * 0.01, tl.y, tl.z);
      camera.fov = fovFor(camera.aspect, lerp(40, 32, close), lerp(88, 38, close)) + Math.max(0, exit) * 12; camera.updateProjectionMatrix();
    },
  };
}
