import { dressSet, KITS } from './dressing.js';
import * as THREE from 'three';
import { easeIO, seg, lerp, Spring, PAL, UI, surface, haze } from '../core/kit.js';
import { chips } from './ui.js';
import { createCalculator } from './calculator.js';
import { loadSet, bindScreen, fovFor, worldPos } from './bake89.js';

/* 08 - HeyClicky-style ghost cursor (grounded: gui/ghost_cursor.py is a passive, click-through overlay
   painted only after core/screenact really dispatched input; Calculator and TextEdit accessibility
   routes exist; physical acceptance is pending).
   Set: "the night desk", a Blender-modelled workstation (blender/c08_desk.py): walnut desk, monitor with bezel and
   stand, keyboard, mouse, articulated lamp, headphones, shelf, window onto a night skyline. Floor, wall and desk
   lighting is baked in Cycles; the screen is a live emissive canvas. Thozha's ghost cursor (periwinkle halo, comet
   trail, shadow cast on the glass, label pill) runs a safe task: open Calculator, 12 x 7, read back "84".
   Everything on the screen is simulated; nothing touches the visitor's operating system. */
const W = 1600, H = 900;
const SCRIPT = [ // [time, action]
  [0.0, 'say', 'Open Calculator and work out 12 times 7'], [0.6, 'move', 70, 860], [1.3, 'click', 'dock-calc'], [1.6, 'open', 'calc'],
  [2.2, 'move', 0, 0, '7'], [2.6, 'move', 0, 0, '1'], [2.8, 'click', '1'], [3.1, 'move', 0, 0, '2'], [3.3, 'click', '2'], [3.7, 'move', 0, 0, '×'], [3.9, 'click', '×'],
  [4.3, 'move', 0, 0, '7'], [4.5, 'click', '7'], [4.9, 'move', 0, 0, '='], [5.1, 'click', '='], [5.7, 'verify'], [6.6, 'done'],
];
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020306');
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.03, 60);
  const sim = { t0: -1, ghost: { x: 800, y: 450 }, gTarget: { x: 800, y: 450 }, ripple: [], calc: 0, display: '0', verify: 0, done: false, label: 'idle', owner: { x: 400, y: 600 }, i: 0, trail: [] };
  const keys = {}; const kx = 980, ky = 300; ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+'].forEach((k, i) => (keys[k] = { x: kx + (i % 4) * 92 + 40, y: ky + Math.floor(i / 4) * 76 + 34 }));
  let calculator = createCalculator(), lastDraw = -1;
  const rasterWidth = ctx.quality() === 'high' ? 1600 : 1024;

  /* ---- the display: a 1600x900 logical desktop painted at raster resolution ---- */
  const draw = (g, rw, rh, t) => {
    const w = W, h = H; g.setTransform(rw / w, 0, 0, rh / h, 0, 0);
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1d2a48'); gr.addColorStop(0.55, '#10192e'); gr.addColorStop(1, '#0a0f1c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const rg = g.createRadialGradient(w * 0.78, h * 0.22, 0, w * 0.78, h * 0.22, 620); rg.addColorStop(0, 'rgba(146,170,255,.28)'); rg.addColorStop(1, 'rgba(146,170,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
    const rg2 = g.createRadialGradient(w * 0.15, h * 0.95, 0, w * 0.15, h * 0.95, 520); rg2.addColorStop(0, 'rgba(232,189,131,.14)'); rg2.addColorStop(1, 'rgba(232,189,131,0)'); g.fillStyle = rg2; g.fillRect(0, 0, w, h);
    // menu bar
    g.fillStyle = 'rgba(8,10,16,.82)'; g.fillRect(0, 0, w, 38); UI.font(g, 18, 600); g.fillStyle = PAL.white; g.fillText('Finder', 18, 26); UI.font(g, 18, 400); g.fillStyle = PAL.text; g.fillText('File   Edit   View   Go   Window', 86, 26); g.textAlign = 'right'; g.fillText('Tue 12:04', w - 20, 26); g.textAlign = 'left';
    // owner's window: browser with notes
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 36; g.shadowOffsetY = 12; g.fillStyle = '#e9edf5'; UI.rr(g, 90, 90, 780, 500, 14); g.fill(); g.restore();
    g.fillStyle = '#d3d9e6'; g.save(); UI.rr(g, 90, 90, 780, 44, 14); g.clip(); g.fillRect(90, 90, 780, 44); g.restore();
    ['#e47e8c', '#e8bd83', '#73d4aa'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(116 + i * 26, 112, 8, 0, 7); g.fill(); });
    g.fillStyle = '#f4f6fb'; UI.rr(g, 220, 98, 520, 28, 14); g.fill(); UI.font(g, 15, 500); g.fillStyle = '#4b5365'; g.fillText('notes.local / hexapod-build', 238, 118);
    UI.font(g, 38, 600); g.fillStyle = '#10141c'; g.fillText('Hexapod build log', 130, 206); UI.font(g, 22, 400); g.fillStyle = '#2b3242';
    ['Leg 3 servo replaced', 'Bearing order: pending', 'Gait test tonight'].forEach((s, i) => { g.fillStyle = '#6e83c2'; g.beginPath(); g.arc(138, 258 + i * 46 - 7, 5, 0, 7); g.fill(); g.fillStyle = '#2b3242'; g.fillText(s, 158, 258 + i * 46); });
    g.fillStyle = '#c7cfe0'; g.fillRect(130, 420, 700, 2); UI.font(g, 18, 400); g.fillStyle = '#5b6578'; g.fillText('Last edit 11:52 pm  -  synced to this computer only', 130, 452);
    // calculator window
    if (sim.calc > 0) { g.save(); g.globalAlpha = sim.calc; const cx0 = kx - 20, cy0 = ky - 140;
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.fillStyle = '#14171f'; UI.rr(g, cx0, cy0, 420, 480, 16); g.fill(); g.shadowColor = 'transparent';
      g.fillStyle = '#1e232d'; g.save(); UI.rr(g, cx0, cy0, 420, 480, 16); g.clip(); g.fillRect(cx0, cy0, 420, 34); g.restore();
      UI.font(g, 15, 500); g.fillStyle = PAL.dim; g.textAlign = 'center'; g.fillText('Calculator', cx0 + 210, cy0 + 23); g.textAlign = 'left';
      g.fillStyle = sim.verify > 0 ? `rgba(115,212,170,${0.2 + 0.12 * Math.sin(t * 6)})` : 'rgba(0,0,0,.25)'; UI.rr(g, cx0 + 16, cy0 + 48, 388, 70, 10); g.fill();
      UI.font(g, 56, 300); g.fillStyle = PAL.white; g.textAlign = 'right'; g.fillText(sim.display, cx0 + 392, cy0 + 104); g.textAlign = 'center';
      for (const k in keys) { const p = keys[k]; const op = '=×÷−+'.includes(k); g.fillStyle = op ? 'rgba(232,189,131,.9)' : 'rgba(255,255,255,.12)'; UI.rr(g, p.x - 40, p.y - 30, 82, 62, 12); g.fill(); UI.font(g, 28, 500); g.fillStyle = op ? '#1a1206' : PAL.white; g.fillText(k, p.x, p.y + 10); }
      g.textAlign = 'left'; g.restore(); }
    // verification evidence card
    if (sim.verify > 0) { g.save(); g.globalAlpha = Math.min(1, sim.verify * 2); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 30; g.fillStyle = '#10141c'; UI.rr(g, 90, 630, 780, 190, 14); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = sim.done ? 'rgba(115,212,170,.8)' : 'rgba(146,170,255,.5)'; g.lineWidth = 2; g.stroke();
      UI.font(g, 15, 600, true); g.fillStyle = PAL.pri; g.fillText('VERIFY · READ BACK FROM THE SCREEN', 116, 668); UI.font(g, 24, 400, true); g.fillStyle = PAL.text; g.fillText('expected  84', 116, 718); g.fillText(`display   "${sim.display}"   (local simulation)`, 116, 756); g.fillStyle = sim.done ? PAL.green : PAL.amber; g.fillText(sim.done ? '✓ verified · result delivered by voice' : 'reading…', 116, 796); g.restore(); }
    // dock
    g.fillStyle = 'rgba(14,18,26,.82)'; UI.rr(g, w / 2 - 270, h - 84, 540, 70, 20); g.fill(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.5; g.stroke();
    ['#4a6bd8', '#e8bd83', '#73d4aa', '#9aa4b4', '#e47e8c', '#92aaff'].forEach((c, i) => { g.fillStyle = c; UI.rr(g, w / 2 - 246 + i * 82, h - 74, 52, 52, 13); g.fill(); });
    UI.font(g, 13, 700); g.fillStyle = '#1a1206'; g.textAlign = 'center'; g.fillText('CALC', w / 2 - 246 + 82 + 26, h - 43); g.textAlign = 'left';
    // ripples
    sim.ripple = sim.ripple.filter((r) => t - r.t < 0.7); sim.ripple.forEach((r) => { const a = (t - r.t) / 0.7; g.strokeStyle = `rgba(170,196,255,${1 - a})`; g.lineWidth = 4 * (1 - a) + 1; g.beginPath(); g.arc(r.x, r.y, 12 + a * 56, 0, 7); g.stroke(); });
    // ghost trail (comet): fading, widening glow behind the cursor
    const tr = sim.trail; g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 1; i < tr.length; i++) { const a = i / tr.length; g.strokeStyle = `rgba(146,170,255,${a * 0.55})`; g.lineWidth = 3 + a * 16; g.shadowColor = 'rgba(146,170,255,.9)'; g.shadowBlur = 24 * a; g.beginPath(); g.moveTo(tr[i - 1].x, tr[i - 1].y); g.lineTo(tr[i].x, tr[i].y); g.stroke(); }
    g.restore();
    // owner cursor (visitor)
    UI.cursor(g, sim.owner.x, sim.owner.y, 1.3, '#ffffff');
    UI.font(g, 14, 600, true); g.fillStyle = 'rgba(0,0,0,.7)'; UI.rr(g, sim.owner.x + 24, sim.owner.y + 34, 52, 24, 12); g.fill(); g.fillStyle = PAL.white; g.fillText('YOU', sim.owner.x + 35, sim.owner.y + 51);
    // ghost cursor: pulsing halo, drop shadow cast onto the glass, bright periwinkle arrow with white rim
    const gx = sim.ghost.x, gy = sim.ghost.y, pulse = 1 + 0.12 * Math.sin(t * 5);
    const hl = g.createRadialGradient(gx, gy, 0, gx, gy, 70 * pulse); hl.addColorStop(0, 'rgba(160,184,255,.55)'); hl.addColorStop(0.45, 'rgba(120,150,255,.22)'); hl.addColorStop(1, 'rgba(120,150,255,0)'); g.fillStyle = hl; g.beginPath(); g.arc(gx, gy, 70 * pulse, 0, 7); g.fill();
    g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 14; g.shadowOffsetX = 9; g.shadowOffsetY = 13; UI.cursor(g, gx, gy, 1.7, 'rgb(0,0,0)'); g.restore();
    g.save(); g.shadowColor = 'rgba(146,170,255,1)'; g.shadowBlur = 22; UI.cursor(g, gx, gy, 1.7, '#a9bcff'); g.restore();
    UI.font(g, 15, 700, true); const lab = 'THOZHA · ' + sim.label.toUpperCase(), lw = g.measureText(lab).width + 28;
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 16; g.shadowOffsetY = 6; g.fillStyle = 'rgb(30,38,66)'; UI.rr(g, gx + 32, gy + 48, lw, 32, 16); g.fill(); g.restore(); g.strokeStyle = 'rgba(146,170,255,.9)'; g.lineWidth = 1.5; UI.rr(g, gx + 32, gy + 48, lw, 32, 16); g.stroke(); g.fillStyle = '#e6ecff'; g.fillText(lab, gx + 46, gy + 70);
    // glass: soft diagonal sheen + edge vignette so it reads as a lit panel, not a flat texture
    const sh = g.createLinearGradient(0, 0, w, h); sh.addColorStop(0, 'rgba(255,255,255,.05)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
    const vg = g.createRadialGradient(w / 2, h / 2, h * 0.55, w / 2, h / 2, w * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  };
  const disp = surface(rasterWidth, Math.round(rasterWidth * H / W), (g, rw, rh, t) => draw(g, rw, rh, t));
  disp.tex.generateMipmaps = true; disp.tex.minFilter = THREE.LinearMipmapLinearFilter; disp.tex.anisotropy = 8;

  /* ---- lights: warm lamp = the human, cool screen = the machine ---- */
  scene.add(new THREE.HemisphereLight('#1c2745', '#080604', 0.35));
  const lampL = new THREE.SpotLight('#ffb36b', 14, 3.2, 0.9, 0.9, 1.6); lampL.position.set(-0.4, 1.2, 0.0); scene.add(lampL, lampL.target);
  const lampP = new THREE.PointLight('#ffb36b', 0.9, 1.6, 2); scene.add(lampP);
  const screenL = new THREE.PointLight('#8fa6ff', 1.6, 2.4, 2); screenL.position.set(0.0, 1.07, 0.35); scene.add(screenL);
  const rimL = new THREE.SpotLight('#7f98ff', 6, 8, 0.7, 0.9, 1.4); rimL.position.set(-2.6, 1.6, 0.2); rimL.target.position.set(0, 1.0, -0.2); scene.add(rimL, rimL.target);
  const dust = haze(ctx.quality() === 'high' ? 160 : 60, [1.6, 1.0, 1.4], '#ffd9a8', 0.012, 0.35, 8); dust.position.set(-0.3, 1.1, -0.1); scene.add(dust);

  const set = { ready: false, screen: null, bulb: null };
  loadSet('c08_desk', { lit: 1.05, propEnv: 0.55, bakedEnv: 0.5 }).then(({ root, nodes }) => {
    scene.add(root); dressSet(scene, ctx, root, KITS.nook); set.screen = nodes.Screen; bindScreen(nodes.Screen, disp.tex, 1.0);
    if (nodes.lamp_bulb) { const p = worldPos(nodes.lamp_bulb); lampL.position.copy(p).add(new THREE.Vector3(0, -0.02, 0.01)); lampL.target.position.set(p.x - 0.12, 0.76, p.z + 0.12); lampP.position.copy(p); }
    set.ready = true;
  });

  const ray = new THREE.Raycaster(), hits = [];
  const run = () => {
    calculator = createCalculator(); lastDraw = -1;
    Object.assign(sim, { t0: performance.now() / 1000, i: 0, calc: 0, display: '0', verify: 0, done: false, label: 'listening', ripple: [], trail: [] });
    ctx.live.textContent = '';
  };
  const sx = new Spring(25, 9), sy = new Spring(25, 9);
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  const camA = { wide: [P(0.62, 1.25, 1.5), P(-0.12, 1.02, -0.2)], close: [P(0.36, 1.12, 0.78), P(0.14, 1.07, -0.18)] };
  const tmp = new THREE.Vector3(), tl = new THREE.Vector3();
  return {
    steps: 2, goals: [0.4, 1], scene, camera, assets: [], kRate: 1.2,
    isReady: () => set.ready,
    post: { grade: { sh: [0.96, 0.97, 1.03], hi: [1.07, 1.0, 0.9], sat: 0.95, haze: [0.35, 0.28, 0.2] }, bloom: 0.5, threshold: 0.85, radius: 0.55 },
    copy: [
      { title: 'HeyClicky: you can see what it does.', text: 'When Thozha operates an app, a ghost cursor shows every real move and click — separate from your own pointer.', pos: 'topright', badge: 'Simulated desktop. It never controls your computer. In Thozha, physical acceptance of native clicks is still pending.' },
      { title: 'It checks the screen before it reports.', text: 'Clicks land on accessibility elements, not guessed coordinates, and the result is read back from the app.', pos: 'topright' },
    ],
    enter() { run(); chips(ctx, 'Ghost cursor demo', ['Replay task', 'Move your mouse over the screen — that is you'], (i) => { if (i === 0) run(); }); },
    demo() { if (sim.t0 < 0) run(); },
    update({ t, dt, k, pointer, exit }) {
      dust.userData.tick(t);
      const el = sim.t0 < 0 ? -1 : performance.now() / 1000 - sim.t0;
      while (sim.i < SCRIPT.length && el >= SCRIPT[sim.i][0]) {
        const [, a, b, c, d] = SCRIPT[sim.i++];
        if (a === 'say') sim.label = 'planning';
        if (a === 'move') { sim.label = 'moving'; if (d) sim.gTarget = { ...keys[d] }; else sim.gTarget = { x: W / 2 - 246 + 82 + 26, y: H - 48 }; }
        if (a === 'click') { sim.label = 'click'; sim.ripple.push({ x: sim.ghost.x, y: sim.ghost.y, t }); ctx.audio.play('click'); if (b !== 'dock-calc') sim.display = calculator.press(b); }
        if (a === 'open') sim.label = 'opening';
        if (a === 'verify') { sim.label = 'verifying'; sim.verify = 0.01; }
        if (a === 'done') { sim.done = calculator.display === '84'; sim.label = sim.done ? 'done' : 'check failed'; if (sim.done) ctx.audio.play('success'); ctx.live.textContent = sim.done ? `Verified the simulated Calculator display: ${calculator.display}.` : `Calculator check failed. Display: ${calculator.display}.`; }
      }
      if (el > 1.6) sim.calc = Math.min(1, sim.calc + dt * 3);
      if (sim.verify > 0) sim.verify = Math.min(1, sim.verify + dt);
      // ghost motion: eased, with a comet trail sampled along the real path
      const px0 = sim.ghost.x, py0 = sim.ghost.y;
      sim.ghost.x = lerp(sim.ghost.x, sim.gTarget.x, 1 - Math.exp(-dt * 7)); sim.ghost.y = lerp(sim.ghost.y, sim.gTarget.y, 1 - Math.exp(-dt * 7));
      const spd = Math.hypot(sim.ghost.x - px0, sim.ghost.y - py0);
      if (spd > 0.15) { sim.trail.push({ x: sim.ghost.x, y: sim.ghost.y }); if (sim.trail.length > 18) sim.trail.shift(); } else if (sim.trail.length) sim.trail.shift();
      // owner cursor from the visitor's pointer projected onto the real monitor mesh
      if (set.screen) { scene.updateMatrixWorld(); ray.setFromCamera(new THREE.Vector2(pointer.rx, pointer.ry), camera); hits.length = 0; set.screen.raycast(ray, hits); if (hits[0]) { sim.owner.x = hits[0].uv.x * W; sim.owner.y = hits[0].uv.y * H; } }
      const moving = el < SCRIPT.at(-1)[0] || sim.ripple.length || sim.trail.length || Math.hypot(sim.ghost.x - sim.gTarget.x, sim.ghost.y - sim.gTarget.y) > 0.4;
      const interval = 1 / (moving ? 30 : 16);
      if (set.ready && (lastDraw < 0 || t - lastDraw >= interval)) { disp.draw(t); lastDraw = t; }
      screenL.intensity = 1.5 + (sim.calc * 0.4) + (sim.verify > 0 ? 0.3 : 0);
      lampL.intensity = 14 * (1 + 0.015 * Math.sin(t * 9.1));
      // camera: wide establishing view (lamp, window, desk) -> push in until the glass fills the frame
      sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt);
      const portrait = camera.aspect < 1; const push = easeIO(seg(k, 0.25, 1));
      tmp.lerpVectors(camA.wide[0], camA.close[0], push); tl.lerpVectors(camA.wide[1], camA.close[1], push);
      if (portrait) { tmp.z += 0.12 * push; tl.x -= 0.0; tl.y -= 0.2 * push; }
      camera.position.set(tmp.x + px * 0.05, tmp.y + py * 0.025, tmp.z - Math.max(0, exit) * 0.8); camera.lookAt(tl.x + px * 0.02, tl.y, tl.z);
      const f = fovFor(camera.aspect, lerp(32, 26, push), lerp(60, 52, push)); camera.fov = f + Math.max(0, exit) * 14; camera.updateProjectionMatrix();
    },
  };
}
