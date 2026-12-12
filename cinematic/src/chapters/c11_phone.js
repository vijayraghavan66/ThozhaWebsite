import * as THREE from 'three';
import { instanceGLB } from '../core/assets.js';
import { easeIO, ease, seg, lerp, Spring, PAL, UI, surface, screenMat, glowSprite } from '../core/kit.js';
import { makeStage, conduit, slab } from './stage.js';
import { chips } from './ui.js';

/* 11 — Android companion (grounded: core/companion/* — USB-loopback pairing, owner approval of a device,
   task status/cancel with durable progress. core/confirm.py — irreversible actions (shutdown, restart,
   wifi toggle, close-everything) wait for a human CONFIRM with a 90 s timeout. No Android UI source is
   in the repository and physical pairing is not accepted yet, so the phone UI here is illustrative.)
   The Redmi 9 model (CC BY) is extracted from its retail-box scene, given a live screen, and floats in
   front of the laptop. A request (“shut down the PC when the build finishes”) travels as light from the
   desktop to the phone. The visitor chooses Approve / Reject / Cancel task and each changes the flow. */
export function build(ctx) {
  const S = makeStage(ctx, { fog: 0.05 }); const { scene, camera } = S;
  const st = { stage: 'pair', choice: null, tChoice: 0, qr: 0 };
  const phoneSurf = surface(540, 1170, (g, W, H, t) => {
    g.fillStyle = '#07090f'; g.fillRect(0, 0, W, H);
    UI.font(g, 22, 500); g.fillStyle = PAL.text; g.fillText('12:04', 40, 56); g.fillText('5G ▮▮▮ 82%', W - 170, 56);
    UI.font(g, 34, 600, true); g.fillStyle = '#6366f1'; g.fillText('T', 40, 130); g.fillStyle = PAL.text; g.fillText('HOZHA', 64, 130);
    g.fillStyle = 'rgba(34,197,94,.18)'; UI.rr(g, W - 190, 100, 150, 40, 20); g.fill(); UI.font(g, 18, 500); g.fillStyle = '#22c55e'; g.fillText(st.stage === 'pair' ? '● PAIRING' : '● PAIRED', W - 172, 127);
    if (st.stage === 'pair') { // QR invitation scan
      UI.font(g, 30, 400); g.fillStyle = PAL.white; g.fillText('Scan the invitation', 40, 230); UI.font(g, 22, 400); g.fillStyle = PAL.dim; g.fillText('shown in Thozha › Setup › Companion', 40, 270);
      const s = 380, x0 = (W - s) / 2, y0 = 340; g.fillStyle = '#fff'; g.fillRect(x0 - 16, y0 - 16, s + 32, s + 32); const R = (i) => (Math.sin(i * 91.3) * 43758.5) % 1; for (let i = 0; i < 29; i++) for (let j = 0; j < 29; j++) { const f = (i < 7 && j < 7) || (i > 21 && j < 7) || (i < 7 && j > 21); const on = f ? (i % 6 === 0 || j % 6 === 0 || (i % 6 > 1 && i % 6 < 5 && j % 6 > 1 && j % 6 < 5)) : Math.abs(R(i * 29 + j)) > 0.5; if (on) { g.fillStyle = '#000'; g.fillRect(x0 + i * s / 29, y0 + j * s / 29, s / 29 + 0.5, s / 29 + 0.5); } }
      const sy = y0 + ((t * 0.6) % 1) * s; g.fillStyle = 'rgba(99,102,241,.6)'; g.fillRect(x0 - 20, sy, s + 40, 4);
      UI.bar(g, 40, 820, W - 80, 10, st.qr, '#6366f1'); UI.font(g, 20, 400); g.fillStyle = PAL.dim; g.fillText(st.qr >= 1 ? 'Owner approved this device on the desktop ✓' : 'Waiting for owner approval on the desktop…', 40, 870); return; }
    // task feed
    UI.font(g, 22, 500, true); g.fillStyle = PAL.dim; g.fillText('TASKS', 40, 210);
    [['Portfolio website', 'running · round 7', 0.7], ['Bearing research', 'done · report ready', 1]].forEach(([a, b, p], i) => { const y = 240 + i * 130; g.fillStyle = 'rgba(255,255,255,.04)'; UI.rr(g, 30, y, W - 60, 110, 18); g.fill(); UI.font(g, 26, 500); g.fillStyle = PAL.white; g.fillText(a, 56, y + 44); UI.font(g, 20, 400); g.fillStyle = PAL.dim; g.fillText(st.choice === 'cancel' && i === 0 ? 'cancelled from phone' : b, 56, y + 78); UI.bar(g, 56, y + 92, W - 120, 6, st.choice === 'cancel' && i === 0 ? 0 : p, p >= 1 ? '#22c55e' : '#6366f1'); });
    if (st.stage === 'ask' || st.stage === 'result') {
      const y = 540, a = Math.min(1, (t - st.tAsk) * 3);
      g.save(); g.globalAlpha = a; g.fillStyle = '#141826'; UI.rr(g, 24, y, W - 48, 470, 26); g.fill(); g.strokeStyle = 'rgba(232,189,131,.7)'; g.lineWidth = 3; g.stroke();
      UI.font(g, 22, 600, true); g.fillStyle = PAL.amber; g.fillText('⚠ CONFIRM', 54, y + 56);
      UI.font(g, 32, 500); g.fillStyle = PAL.white; UI.wrap(g, 'Shut down the PC when the portfolio build finishes?', 54, y + 112, W - 108, 42, 3);
      UI.font(g, 20, 400); g.fillStyle = PAL.dim; g.fillText('Irreversible action · expires in ' + Math.max(0, 90 - Math.floor(t - st.tAsk)) + ' s', 54, y + 250);
      const btn = (x, w, label, col, on) => { g.fillStyle = on ? col : 'rgba(255,255,255,.06)'; UI.rr(g, x, y + 290, w, 70, 35); g.fill(); UI.font(g, 24, 600); g.fillStyle = on ? '#08090c' : col; g.textAlign = 'center'; g.fillText(label, x + w / 2, y + 334); g.textAlign = 'left'; };
      btn(54, 200, 'Approve', '#22c55e', st.choice === 'approve'); btn(W - 254, 200, 'Reject', PAL.red, st.choice === 'reject');
      UI.font(g, 22, 500); g.fillStyle = st.choice === 'cancel' ? PAL.amber : PAL.dim; g.textAlign = 'center'; g.fillText('Cancel the task instead', W / 2, y + 420); g.textAlign = 'left';
      g.restore();
    }
    if (st.stage === 'result') { UI.font(g, 22, 400); g.fillStyle = st.choice === 'approve' ? '#22c55e' : st.choice === 'reject' ? PAL.red : PAL.amber; UI.wrap(g, { approve: 'Approved. The PC will shut down after the build.', reject: 'Rejected. Nothing will be shut down.', cancel: 'Task cancelled. No confirmation needed.' }[st.choice], 40, 1060, W - 80, 30, 2); }
  });
  let phone = null; const phoneG = new THREE.Group(); scene.add(phoneG);
  instanceGLB('phone').then(({ scene: root }) => {
    let ph = null; root.traverse((o) => { if (o.name === 'Phone') ph = o; });
    root.updateMatrixWorld(true); const keep = ph; root.traverse((o) => { if (o.isMesh) { let p = o, inside = false; while (p) { if (p === keep) inside = true; p = p.parent; } o.visible = inside; o.castShadow = true; if (inside) { o.material = o.material.clone(); o.material.envMapIntensity = 1.2; } } });
    const box = new THREE.Box3(); keep.traverse((o) => { if (o.isMesh) box.expandByObject(o); });
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()); const s = 0.165 / Math.max(size.x, size.y, size.z);
    const holder = new THREE.Group(); holder.add(root); root.position.sub(c); holder.scale.setScalar(s);
    // orient: thinnest axis -> z
    const dims = [size.x, size.y, size.z]; const thin = dims.indexOf(Math.min(...dims)); const tall = dims.indexOf(Math.max(...dims));
    if (thin === 1) holder.rotation.x = -Math.PI / 2; if (thin === 0) holder.rotation.y = Math.PI / 2;
    const wrapper = new THREE.Group(); wrapper.add(holder); wrapper.updateMatrixWorld(true);
    const wb = new THREE.Box3(); keep.traverse((o) => { if (o.isMesh) wb.expandByObject(o); }); const ws = wb.getSize(new THREE.Vector3());
    if (ws.x > ws.y) wrapper.rotation.z = Math.PI / 2;
    wrapper.updateMatrixWorld(true); const fb = new THREE.Box3(); keep.traverse((o) => { if (o.isMesh) fb.expandByObject(o); }); const fs = fb.getSize(new THREE.Vector3()), fc = fb.getCenter(new THREE.Vector3());
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(fs.x * 0.9, fs.y * 0.93), screenMat(phoneSurf.tex)); scr.position.set(fc.x, fc.y, fb.max.z + 0.0006); wrapper.add(scr);
    const scr2 = scr.clone(); scr2.position.z = fb.min.z - 0.0006; scr2.rotation.y = Math.PI; wrapper.add(scr2); // whichever face is front; reviewed visually
    phone = { wrapper, scr, scr2 }; phoneG.add(wrapper);
  });
  const lapPanel = slab(1.1, 0.68, 800, (g, W, H, t) => { g.fillStyle = PAL.bg; g.fillRect(0, 0, W, H); UI.font(g, 26, 600, true); g.fillStyle = PAL.pri; g.fillText('THOZHA · DESKTOP', 28, 50); UI.font(g, 28, 400); g.fillStyle = PAL.white; UI.wrap(g, st.stage === 'pair' ? 'New device wants to pair. Approve on this computer?' : st.stage === 'idle' ? 'Paired: Redmi 9. Tasks will appear on the phone.' : st.stage === 'ask' ? 'Waiting for confirmation on the phone… (90 s)' : { approve: 'Confirmed by owner. Shutdown scheduled after build.', reject: 'Owner rejected. Shutdown not scheduled.', cancel: 'Task cancelled from the companion.' }[st.choice], 28, 120, W - 56, 38, 4); });
  lapPanel.group.position.set(-1.1, 1.35, -0.6); lapPanel.group.rotation.y = 0.35; scene.add(lapPanel.group);
  const link = conduit(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.6, 1.3, -0.4), new THREE.Vector3(0, 1.7, 0.1), new THREE.Vector3(0.55, 1.4, 0.4)]), PAL.amber, 0.006, 80); scene.add(link);
  const pkt = glowSprite('#ffcf94', 0.15, 0); scene.add(pkt);
  const sx = new Spring(25, 9), tilt = new Spring(60, 8);
  const choose = (i) => { st.choice = ['approve', 'reject', 'cancel'][i]; st.stage = 'result'; st.tChoice = performance.now() / 1000; ctx.audio.play(['approve', 'reject', 'reject'][i]); tilt.v += 4; ctx.live.textContent = { approve: 'Approved on the phone → desktop schedules the shutdown.', reject: 'Rejected on the phone → nothing happens.', cancel: 'Task cancelled from the phone → the build stops.' }[st.choice]; };
  return {
    steps: 3, goals: [0.25, 0.65, 1], scene, camera, assets: ['phone'], kRate: 1.2,
    post: { bloom: 0.6, threshold: 0.75, radius: 0.55 },
    isReady: () => !!phone,
    copy: [
      { title: 'Your phone becomes a companion.', text: 'Pair it once, then follow tasks and their progress from anywhere in the house.', pos: 'left', badge: 'Illustrative phone interface. Thozha’s companion transport exists; physical device pairing is not yet accepted.' },
      { title: 'Irreversible actions ask first.', text: 'Shutting down, restarting or closing everything waits for a human. The model cannot press Confirm for you.', pos: 'left' },
      { title: 'Your decision changes what happens.', text: 'Approve, reject, or cancel the task entirely.', pos: 'left' },
    ],
    enter() { st.stage = 'pair'; st.qr = 0; st.choice = null; ctx.ui.replaceChildren(); },
    onStep(s) { if (s >= 1 && st.stage === 'pair') st.stage = 'idle'; if (s === 2 && (st.stage === 'idle' || st.stage === 'pair')) { st.stage = 'ask'; st.tAsk = performance.now() / 1000; st.askFlight = 0; ctx.audio.play('notify'); chips(ctx, 'Your decision on the phone', ['Approve', 'Reject', 'Cancel task'], choose, { cls: ['ok', 'no', 'warn'] }); } },
    demo() { if (st.stage === 'ask') choose(0); },
    update({ t, dt, k, step, pointer, exit }) {
      S.tick(t); link.userData.U.uT.value = t; const now = performance.now() / 1000;
      if (st.stage === 'pair') st.qr = Math.min(1, st.qr + dt * 0.35);
      if (k > 0.3 && st.stage === 'pair') st.stage = 'idle';
      if (k > 0.85 && st.stage === 'idle') this.onStep(2);
      st.tAsk = st.tAsk || now; const tAskRel = now - (st.tAsk || now);
      phoneSurf.draw(now); lapPanel.draw(t);
      link.userData.U.uOn.value = st.stage === 'ask' ? 1.4 : 0.15;
      const f = st.stage === 'ask' ? seg(tAskRel, 0, 0.9) : 0; pkt.material.opacity = f > 0 && f < 1 ? 1 : 0; pkt.position.copy(link.geometry.parameters.path.getPointAt(Math.min(1, f)));
      if (phone) { tilt.t = 0; const tl = tilt.step(dt); const intro = easeIO(seg(t, 0, 1.8));
        phoneG.position.set(0.6, lerp(0.6, 1.35, intro) + Math.sin(t * 0.9) * 0.01, 0.45); phoneG.rotation.set(-0.1 + pointer.y * 0.25 + tl * 0.03, -0.35 + pointer.x * 0.5 + (1 - intro) * 2.5, 0.02 * Math.sin(t * 0.6)); }
      sx.t = pointer.x; const px = sx.step(dt); const narrow = camera.aspect < 1 ? 1.9 : 1; const close = easeIO(seg(k, 0.3, 1));
      camera.position.set(lerp(0.0, 0.45, close) + px * 0.2, 1.45 + pointer.y * 0.06, lerp(2.4, 1.05, close) * narrow - Math.max(0, exit) * 1);
      camera.lookAt(lerp(-0.1, 0.42, close), 1.35, 0); camera.fov = 36 + Math.max(0, exit) * 18; camera.updateProjectionMatrix();
    },
  };
}
