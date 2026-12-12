import * as THREE from 'three';
import { easeIO, seg, lerp, Spring, PAL, UI } from '../core/kit.js';
import { makeStage, slab } from './stage.js';
import { chips } from './ui.js';

/* 08 — HeyClicky-style ghost cursor (grounded: gui/ghost_cursor.py is a passive, click-through overlay
   painted only after core/screenact really dispatched input; Calculator and TextEdit accessibility
   routes exist; physical acceptance is pending). A simulated desktop on a curved studio monitor. The
   visitor's own pointer is the owner's cursor; Thozha's ghost cursor (periwinkle halo + label pill) runs
   a safe task: open Calculator, compute 12 × 7, then READ BACK the display to verify "84". Everything is
   drawn in a canvas; nothing touches the visitor's operating system. */
import { createCalculator } from './calculator.js';

const W = 1600, H = 900;
const SCRIPT = [ // [time, action]
  [0.0, 'say', 'Open Calculator and work out 12 times 7'], [0.6, 'move', 70, 860], [1.3, 'click', 'dock-calc'], [1.6, 'open', 'calc'],
  [2.2, 'move', 0, 0, '7'], [2.6, 'move', 0, 0, '1'], [2.8, 'click', '1'], [3.1, 'move', 0, 0, '2'], [3.3, 'click', '2'], [3.7, 'move', 0, 0, '×'], [3.9, 'click', '×'],
  [4.3, 'move', 0, 0, '7'], [4.5, 'click', '7'], [4.9, 'move', 0, 0, '='], [5.1, 'click', '='], [5.7, 'verify'], [6.6, 'done'],
];
export function build(ctx) {
  const S = makeStage(ctx, { fog: 0.05 }); const { scene, camera } = S;
  const sim = { t0: -1, ghost: { x: 800, y: 450 }, gTarget: { x: 800, y: 450 }, ripple: [], calc: 0, display: '0', verify: 0, done: false, label: 'idle', owner: { x: 400, y: 600 }, i: 0 };
  const keys = {}; const kx = 980, ky = 300; ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+'].forEach((k, i) => (keys[k] = { x: kx + (i % 4) * 92 + 40, y: ky + Math.floor(i / 4) * 76 + 34 }));
  const rasterWidth = ctx.quality() === 'high' ? 1280 : 960;
  const mon = slab(3.2, 1.8, rasterWidth, (g, rasterW, rasterH, t) => {
    // Keep hit testing in the same logical desktop space at both quality levels.
    const w = W, h = H;
    g.setTransform(rasterW / w, 0, 0, rasterH / h, 0, 0);
    // wallpaper
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#141a2a'); gr.addColorStop(1, '#0a0c12'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(146,170,255,.06)'; g.beginPath(); g.arc(w * 0.75, h * 0.2, 500, 0, 7); g.fill();
    // menu bar
    g.fillStyle = 'rgba(10,12,16,.75)'; g.fillRect(0, 0, w, 34); UI.font(g, 16, 500); g.fillStyle = PAL.text; g.fillText('Finder   File   Edit   View', 18, 23); g.fillText('12:04', w - 70, 23);
    // a browser window (owner's work)
    UI.panel(g, 90, 90, 760, 480, null); g.fillStyle = '#1b1f27'; g.fillRect(92, 92, 756, 36); ['#e47e8c', '#e8bd83', '#73d4aa'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(114 + i * 22, 110, 7, 0, 7); g.fill(); });
    g.fillStyle = '#0f1218'; UI.rr(g, 200, 98, 520, 24, 12); g.fill(); UI.font(g, 14, 400); g.fillStyle = PAL.dim; g.fillText('notes.local / hexapod-build', 214, 115);
    UI.font(g, 30, 300); g.fillStyle = PAL.white; g.fillText('Hexapod build log', 130, 180); UI.font(g, 18, 400); g.fillStyle = PAL.text; ['Leg 3 servo replaced', 'Bearing order: pending', 'Gait test tonight'].forEach((s, i) => g.fillText('• ' + s, 130, 230 + i * 34));
    // calculator window
    if (sim.calc > 0) { g.save(); g.globalAlpha = sim.calc; const cx0 = kx - 20, cy0 = ky - 140; UI.panel(g, cx0, cy0, 420, 480, null); g.fillStyle = '#1b1f27'; g.fillRect(cx0 + 2, cy0 + 2, 416, 30); UI.font(g, 14, 500); g.fillStyle = PAL.dim; g.fillText('Calculator', cx0 + 170, cy0 + 22);
      g.fillStyle = sim.verify > 0 ? `rgba(115,212,170,${0.12 + 0.1 * Math.sin(t * 6)})` : 'transparent'; g.fillRect(cx0 + 16, cy0 + 44, 388, 70);
      UI.font(g, 54, 300); g.fillStyle = PAL.white; g.textAlign = 'right'; g.fillText(sim.display, cx0 + 396, cy0 + 100); g.textAlign = 'center';
      for (const k in keys) { const p = keys[k]; g.fillStyle = '=×÷−+'.includes(k) ? 'rgba(232,189,131,.25)' : 'rgba(255,255,255,.06)'; UI.rr(g, p.x - 40, p.y - 30, 82, 62, 10); g.fill(); UI.font(g, 26, 400); g.fillStyle = PAL.white; g.fillText(k, p.x, p.y + 9); }
      g.textAlign = 'left'; g.restore(); }
    // verification evidence card
    if (sim.verify > 0) { g.save(); g.globalAlpha = Math.min(1, sim.verify * 2); UI.panel(g, 90, 610, 760, 200, 'VERIFY · READ BACK FROM THE SCREEN'); UI.font(g, 20, 400, true); g.fillStyle = PAL.text; g.fillText('expected  84', 120, 680); g.fillText(`Display value  "${sim.display}"  (local simulation)`, 120, 714); g.fillStyle = sim.done ? PAL.green : PAL.amber; g.fillText(sim.done ? '✓ verified · result delivered by voice' : 'reading…', 120, 760); g.restore(); }
    // dock
    g.fillStyle = 'rgba(20,24,32,.7)'; UI.rr(g, w / 2 - 260, h - 74, 520, 62, 18); g.fill(); ['#4a6bd8', '#e8bd83', '#73d4aa', '#9aa4b4', '#e47e8c', '#92aaff'].forEach((c, i) => { g.fillStyle = c; UI.rr(g, w / 2 - 236 + i * 80, h - 66, 46, 46, 12); g.fill(); });
    UI.font(g, 12, 500); g.fillStyle = '#000'; g.fillText('CALC', w / 2 - 236 + 1 * 80 + 6, h - 38);
    // ripples
    sim.ripple = sim.ripple.filter((r) => t - r.t < 0.6); sim.ripple.forEach((r) => { const a = (t - r.t) / 0.6; g.strokeStyle = `rgba(170,190,255,${1 - a})`; g.lineWidth = 3; g.beginPath(); g.arc(r.x, r.y, 10 + a * 40, 0, 7); g.stroke(); });
    // owner cursor (visitor) + ghost cursor (Thozha)
    UI.cursor(g, sim.owner.x, sim.owner.y, 1.2, '#ffffff');
    UI.font(g, 13, 500, true); g.fillStyle = 'rgba(0,0,0,.6)'; UI.rr(g, sim.owner.x + 22, sim.owner.y + 30, 50, 22, 11); g.fill(); g.fillStyle = PAL.white; g.fillText('YOU', sim.owner.x + 32, sim.owner.y + 46);
    UI.cursor(g, sim.ghost.x, sim.ghost.y, 1.25, 'rgb(119,146,233)', 'rgba(145,170,255,.35)');
    g.fillStyle = 'rgb(24,27,35)'; UI.rr(g, sim.ghost.x + 24, sim.ghost.y + 32, 150, 26, 13); g.fill(); g.fillStyle = PAL.pri; g.fillText('THOZHA · ' + sim.label, sim.ghost.x + 34, sim.ghost.y + 50);
  }, { depth: 0.05 });
  // curve the monitor: bend the screen plane
  const pg = mon.screen.geometry; pg.dispose(); const cg = new THREE.PlaneGeometry(3.2, 1.8, 48, 1); const pa = cg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setZ(i, 0 * x); } /* curvature removed: it pushed the screen edges inside the bezel body (screen was occluded) */ cg.computeVertexNormals(); mon.screen.geometry = cg; mon.screen.position.z = 0.03;
  mon.group.position.set(0, 1.55, 0); scene.add(mon.group);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.62, 24), new THREE.MeshStandardMaterial({ color: '#2b2f36', metalness: 1, roughness: 0.3 })); stand.position.set(0, 0.92, -0.12); scene.add(stand);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 1.4), new THREE.MeshPhysicalMaterial({ color: '#21160f', roughness: 0.45, clearcoat: 0.5 })); desk.position.set(0, 0.6, 0.3); desk.receiveShadow = true; scene.add(desk);
  const ray = new THREE.Raycaster(), hits = [];
  let calculator = createCalculator(), lastDraw = -1;
  const run = () => {
    calculator = createCalculator(); lastDraw = -1;
    Object.assign(sim, { t0: performance.now() / 1000, i: 0, calc: 0, display: '0', verify: 0, done: false, label: 'listening', ripple: [] });
    ctx.live.textContent = '';
  };
  const sx = new Spring(25, 9);
  return {
    steps: 2, goals: [0.4, 1], scene, camera, assets: [], kRate: 1.2,
    post: { bloom: 0.55, threshold: 0.8, radius: 0.5 },
    copy: [
      { title: 'HeyClicky: you can see what it does.', text: 'When Thozha operates an app, a ghost cursor shows every real move and click — separate from your own pointer.', pos: 'topright', badge: 'Simulated desktop. It never controls your computer. In Thozha, physical acceptance of native clicks is still pending.' },
      { title: 'It checks the screen before it reports.', text: 'Clicks land on accessibility elements, not guessed coordinates, and the result is read back from the app.', pos: 'topright' },
    ],
    enter() { run(); chips(ctx, 'Ghost cursor demo', ['Replay task', 'Move your mouse over the screen — that is you'], (i) => { if (i === 0) run(); }); },
    demo() { if (sim.t0 < 0) run(); },
    update({ t, dt, k, pointer, exit }) {
      S.tick(t);
      const el = sim.t0 < 0 ? -1 : performance.now() / 1000 - sim.t0;
      while (sim.i < SCRIPT.length && el >= SCRIPT[sim.i][0]) {
        const [, a, b, c, d] = SCRIPT[sim.i++];
        if (a === 'say') sim.label = 'planning';
        if (a === 'move') { sim.label = 'moving'; if (d) sim.gTarget = { ...keys[d] }; else sim.gTarget = { x: W / 2 - 236 + 80 + 23, y: H - 43 }; }
        if (a === 'click') { sim.label = 'click'; sim.ripple.push({ x: sim.ghost.x, y: sim.ghost.y, t }); ctx.audio.play('click'); if (b !== 'dock-calc') sim.display = calculator.press(b); }
        if (a === 'open') sim.label = 'opening';
        if (a === 'verify') { sim.label = 'verifying'; sim.verify = 0.01; }
        if (a === 'done') { sim.done = calculator.display === '84'; sim.label = sim.done ? 'done' : 'check failed'; if (sim.done) ctx.audio.play('success'); ctx.live.textContent = sim.done ? `Verified the simulated Calculator display: ${calculator.display}.` : `Calculator check failed. Display: ${calculator.display}.`; }
      }
      if (el > 1.6) sim.calc = Math.min(1, sim.calc + dt * 3);
      if (sim.verify > 0) sim.verify = Math.min(1, sim.verify + dt);
      // ghost motion: eased, slightly arced like a human hand
      sim.ghost.x = lerp(sim.ghost.x, sim.gTarget.x, 1 - Math.exp(-dt * 7)); sim.ghost.y = lerp(sim.ghost.y, sim.gTarget.y, 1 - Math.exp(-dt * 7));
      // owner cursor from the visitor's pointer projected onto the monitor
      ray.setFromCamera(new THREE.Vector2(pointer.rx, pointer.ry), camera); hits.length = 0; mon.screen.raycast(ray, hits);
      if (hits[0]) { const uv = hits[0].uv; sim.owner.x = uv.x * W; sim.owner.y = (1 - uv.y) * H; }
      // Rate-limit 2D painting and GPU texture uploads independently of the 3D camera.
      const moving = el < SCRIPT.at(-1)[0] || sim.ripple.length || Math.hypot(sim.ghost.x - sim.gTarget.x, sim.ghost.y - sim.gTarget.y) > 0.4;
      const interval = 1 / (moving ? 24 : 16);
      if (lastDraw < 0 || t - lastDraw >= interval) { mon.draw(t); lastDraw = t; }
      mon.glow.intensity = 1.2;
      sx.t = pointer.x; const px = sx.step(dt);
      const narrow = camera.aspect < 1 ? 2.4 : 1; const push = easeIO(seg(k, 0.4, 1));
      // whole monitor stays in frame; push is gentle so the desktop is never cropped behind the copy
      camera.position.set(px * 0.12 + lerp(0.1, 0.4, push), 1.6 + pointer.y * 0.05, lerp(5.4, 4.6, push) * narrow - Math.max(0, exit) * 1.5);
      camera.lookAt(lerp(0.4, 0.6, push), 1.5, 0); // monitor sits left of the right-hand copy column camera.fov = 36 + Math.max(0, exit) * 18; camera.updateProjectionMatrix();
    },
  };
}
