import * as THREE from 'three';
import { easeIO, ease, seg, lerp, Spring, PAL, UI } from '../core/kit.js';
import { makeStage, slab, conduit } from './stage.js';

/* 13 — Teach Mode (grounded: core/teach_mode.py + gui/workflow_panel.py, status "first source increment
   implemented; physical acceptance pending"). Owner opts in per session, selects apps, 30-600 s window.
   Only app activations become open_app proposal steps; other events are review evidence; the result is
   saved as a DISABLED draft that must be reviewed before it can run.
   Scene: a demonstration screen on the left; observed events fall from it as physical tiles onto a
   conveyor; tiles that become steps are stamped into a workflow card on the right, others drop into an
   "evidence only" tray. */
const EVENTS = [['open Calculator', true], ['focus window', false], ['open Notes', true], ['menu: File', false], ['open Safari', true], ['window moved', false]];
export function build(ctx) {
  const S = makeStage(ctx, { fog: 0.05 }); const { scene, camera } = S;
  const st = { n: 0 };
  const demo = slab(1.3, 0.8, 900, (g, W, H, t) => { g.fillStyle = PAL.bg; g.fillRect(0, 0, W, H); UI.font(g, 24, 600, true); g.fillStyle = PAL.red; g.fillText('● OBSERVING  ·  apps: Calculator, Notes, Safari  ·  ' + Math.max(0, 120 - Math.floor(t)) + ' s', 26, 46);
    UI.font(g, 22, 400); g.fillStyle = PAL.dim; g.fillText('No keystrokes, window titles, values or screenshots are recorded.', 26, 84);
    EVENTS.slice(0, Math.ceil(st.n)).forEach(([e, s], i) => { UI.font(g, 28, 400, true); g.fillStyle = s ? PAL.text : PAL.dim; g.fillText('› ' + e, 26, 150 + i * 52); }); });
  demo.group.position.set(-1.9, 1.6, 0); demo.group.rotation.y = 0.3; scene.add(demo.group);
  const card = slab(1.2, 1.0, 800, (g, W, H, t) => { g.fillStyle = '#0e1117'; g.fillRect(0, 0, W, H); UI.font(g, 26, 600, true); g.fillStyle = PAL.pri; g.fillText('WORKFLOW DRAFT', 28, 50); g.fillStyle = PAL.amber; UI.font(g, 20, 500, true); g.fillText('DISABLED · needs your review', W - 380, 50);
    const steps = EVENTS.filter((e, i) => e[1] && i < st.n - 0.6); steps.forEach(([e], i) => { g.fillStyle = 'rgba(146,170,255,.1)'; UI.rr(g, 28, 90 + i * 90, W - 56, 72, 12); g.fill(); UI.font(g, 28, 400, true); g.fillStyle = PAL.white; g.fillText(`${i + 1}  open_app("${e.split(' ')[1]}")`, 50, 136 + i * 90); });
    if (st.n >= EVENTS.length) { UI.font(g, 22, 400); g.fillStyle = PAL.dim; g.fillText('Edit steps · Save draft · Enable after review', 28, H - 30); } });
  card.group.position.set(1.9, 1.6, 0); card.group.rotation.y = -0.3; scene.add(card.group);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 0.4), new THREE.MeshStandardMaterial({ color: '#16191f', metalness: 0.8, roughness: 0.4 })); belt.position.set(0, 0.95, 0.3); scene.add(belt);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.5), new THREE.MeshStandardMaterial({ color: '#0f1115', metalness: 0.6, roughness: 0.5 })); tray.position.set(0.2, 0.55, 0.9); scene.add(tray);
  const tiles = EVENTS.map(([e, s]) => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = s ? '#1d2440' : '#1a1c22'; g.fillRect(0, 0, 256, 96); UI.font(g, 24, 500, true); g.fillStyle = s ? '#c8d4ff' : '#7c8492'; g.fillText(e, 14, 58); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.16), [0, 0, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.5 }), 0, 0, 0].map((x) => x || new THREE.MeshStandardMaterial({ color: s ? '#2a3355' : '#202228', roughness: 0.5 }))); m.castShadow = true; scene.add(m); return { m, s }; });
  const sx = new Spring(25, 9); let lastN = 0;
  return {
    steps: 2, goals: [0.6, 1], scene, camera, assets: [], kRate: 0.8,
    post: { bloom: 0.55, threshold: 0.8, radius: 0.5 },
    copy: [
      { title: 'Teach Mode: show it once.', text: 'With your explicit permission, Thozha observes which apps you use during a short, time-limited session.', pos: 'center', badge: 'Experimental: implemented in source, physical acceptance pending.' },
      { title: 'It becomes a reviewable workflow.', text: 'Only safe, typed steps are proposed. The draft stays disabled until you review and enable it.', pos: 'center' },
    ],
    enter() { ctx.ui.replaceChildren(); ctx.speech.play('teach', 'Owner · sample voice'); },
    exit() { ctx.speech.stop(); },
    update({ t, dt, k, pointer, exit }) {
      S.tick(t); st.n = Math.min(EVENTS.length, k * EVENTS.length * 1.05 + 0.2); if (Math.floor(st.n) !== lastN) { lastN = Math.floor(st.n); ctx.audio.play('tick'); }
      demo.draw(t); card.draw(t);
      tiles.forEach(({ m, s }, i) => { const p = seg(st.n, i, i + 1.6); const fall = ease(seg(p, 0, 0.3)), ride = easeIO(seg(p, 0.3, 0.8)), land = ease(seg(p, 0.8, 1));
        const start = new THREE.Vector3(-1.6, 1.25, 0.25), beltA = new THREE.Vector3(-1.4, 0.99, 0.3), beltB = new THREE.Vector3(1.2, 0.99, 0.3);
        const end = s ? new THREE.Vector3(1.6, 1.15 + 0.05 * i, 0.2) : new THREE.Vector3(0.2 + (i % 3) * 0.05, 0.63 + i * 0.012, 0.9);
        const pos = p <= 0 ? start : fall < 1 ? start.clone().lerp(beltA, fall) : ride < 1 ? beltA.clone().lerp(beltB, ride) : beltB.clone().lerp(end, land);
        if (!s && ride >= 0.5 && ride < 1) { pos.copy(beltA.clone().lerp(new THREE.Vector3(0.2, 0.99, 0.3), Math.min(1, ride * 2))); if (ride > 0.5) pos.lerp(end, ease((ride - 0.5) * 2)); }
        m.position.copy(pos); m.visible = p > 0 && !(s && land >= 1); m.rotation.y = (1 - fall) * 0.5; });
      sx.t = pointer.x; const px = sx.step(dt); const narrow = camera.aspect < 1 ? 2.3 : 1;
      camera.position.set(px * 0.4, 2.3 + pointer.y * 0.15, 4.2 * narrow - Math.max(0, exit) * 2); camera.lookAt(0, 1.2, 0); camera.fov = 38 + Math.max(0, exit) * 18; camera.updateProjectionMatrix();
    },
  };
}
