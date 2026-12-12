import { dressSet, KITS } from './dressing.js';
import * as THREE from 'three';
import { ease, easeIO, seg, lerp, clamp01, Spring, PAL, UI, rng, haze } from '../core/kit.js';
import { loadSet, bindScreen, lightPipe, pathCurve, preload } from './env_c567.js';
import PATHS from './data/c07_paths.json';

/* 07 — Specialist subagents (grounded: the feature matrix records a live run with a researcher, a coder
   that depends_on the researcher, and a verifier that depends_on the coder; max 2 tasks run in parallel).
   One facility, four stations (modelled in Blender: blender/c567/c07_set.py), each with its own working environment:
   - General:    the supervising agent's dispatch console under an amber ring.
   - Researcher: an archive wall (shelved boxes, rolling ladder, card catalogue) and a walnut reading desk.
                 Source sheets are taken from the archive and laid on the desk, quotes marked.
   - Coder:      a glass-walled terminal bench - code, terminal and files.
   - Verifier:   a test bench with a device under test, probes, scope and a signal stack-light that goes red, then green.
   Dependency light-pipes only light when the upstream agent has finished. */
const CODE = ['<!doctype html>', '<title>Portfolio</title>', '<header class="hero">', '  <h1>Vijay</h1>', '  <p>Robotics · Software</p>', '</header>', '<section id="work">', '  <article>Hexapod</article>', '  <article>Thozha</article>', '</section>'];
const RX = -5.2, VX = 5.2;
export function build(ctx) {
  preload(['c07_set']);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070b'); scene.fog = new THREE.FogExp2('#05070b', 0.03);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.42;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 80); const hq = ctx.quality() === 'high';
  const st = { r: 0, c: 0, v: 0, phase: 0, g: 0 };
  // lights per station (tungsten for the human archive, cool cyan for the coder, clinical white for the verifier)
  const L = (type, col, i, d, x, y, z, tx, ty, tz, ang = 0.7) => { const l = type === 'spot' ? new THREE.SpotLight(col, i, d, ang, 0.9, 1.5) : new THREE.PointLight(col, i, d, 1.7); l.position.set(x, y, z); if (type === 'spot') { l.target.position.set(tx, ty, tz); scene.add(l.target); } scene.add(l); return l; };
  const lampR = L('spot', '#ffb36b', 46, 6, RX - 0.85, 1.4, -2.7, RX - 0.1, 0.78, -2.5, 0.9); const archR = L('spot', '#ffd2a0', 60, 9, RX, 3.4, -0.6, RX, 1.6, -4.3, 0.7);
  const deskR = L('point', '#ffb36b', 3.5, 4, RX - 0.1, 2.3, -2.4);
  const keyC = L('spot', '#9fb4ff', 40, 8, 0, 3.4, 0.2, 0, 0.9, -1.4, 0.75); const lampC = L('point', '#7f98ff', 2, 4, 0, 1.6, -0.8);
  const keyV = L('spot', '#dfe8ff', 50, 9, VX, 3.4, 0.3, VX, 0.9, -1.4, 0.75); const stackL = L('point', '#4de8a8', 0, 2.2, VX + 1.12, 1.7, -1.1);
  const genL = L('point', '#ffb36b', 4, 6, 0, 2.6, -3.0); const wallW = L('spot', '#9fb4ff', 40, 16, 0, 6.4, -2.5, 0, 2.6, -4.8, 0.9);
  const torch = new THREE.PointLight('#ffd9a8', 2.0, 3.2, 1.8); scene.add(torch);
  scene.add(new THREE.HemisphereLight('#26304a', '#0a0806', 0.5));
  const hz = haze(hq ? 160 : 60, [26, 4, 12], '#b4c0ff', 0.010, 0.10, 17); hz.position.set(0, 0, -1.5); scene.add(hz);
  // dependency light-pipes, resting on the modelled floor stanchions
  const pRC = lightPipe(pathCurve(PATHS.rc), PAL.pri, { core: 0.014 }), pCV = lightPipe(pathCurve(PATHS.cv), PAL.pri, { core: 0.014 }); scene.add(pRC, pCV);
  // ---- screens
  const mono = (g, px, w = 400) => UI.font(g, px, w, true);
  const hdr = (g, W, a, b, col = PAL.pri) => { g.fillStyle = '#0b0e13'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.fillStyle = 'rgba(146,170,255,.1)'; g.fillRect(0, 0, g.canvas.width, 92); mono(g, 46, 700); g.fillStyle = col; g.fillText(a, 32, 62); if (b) { mono(g, 30, 400); g.fillStyle = PAL.dim; g.fillText(b, 32, 128); } };
  const D = {
    research: (g, W, H) => { hdr(g, W, 'RESEARCHER', 't1207624b · research mode'); ['Plan sub-questions', 'Read sources', 'Check quotes against pages', 'Write cited report'].forEach((s, i) => { const d = st.r > (i + 1) / 4; UI.font(g, 46, d ? 600 : 400); g.fillStyle = d ? PAL.green : '#c9d0de'; g.fillText((d ? '✓ ' : '· ') + s, 32, 220 + i * 84); }); UI.bar(g, 32, H - 70, W - 64, 16, st.r, PAL.green); },
    code: (g, W, H, t) => { hdr(g, W, 'CODER · isolated workspace', 'depends_on: researcher'); mono(g, 38, 500); const n = Math.floor(st.c * CODE.length);
      CODE.slice(0, n).forEach((l, i) => { g.fillStyle = l.startsWith('<') ? '#9fb4ff' : PAL.text; g.fillText(l, 32, 190 + i * 42); }); if (st.c > 0 && st.c < 1 && Math.sin(t * 8) > 0) { g.fillStyle = PAL.white; g.fillRect(32, 164 + n * 42, 16, 34); } },
    term: (g, W, H) => { g.fillStyle = '#080a0e'; g.fillRect(0, 0, W, H); mono(g, 38, 500); const lines = ['$ npm run build', st.c > 0.5 ? 'built in 1.2s' : '…', st.c > 0.8 ? 'preview: 200 OK' : '', st.c >= 1 ? '$ _' : '']; lines.forEach((l, i) => { g.fillStyle = l.includes('200') ? PAL.green : l.startsWith('$') ? PAL.amber : PAL.text; g.fillText(l, 28, 70 + i * 62); }); },
    files: (g, W, H) => { hdr(g, W, 'FILES'); mono(g, 36, 500); ['index.html', 'style.css', 'menu.test.js'].forEach((f, i) => { const on = st.c > 0.3 + i * 0.22; g.fillStyle = on ? PAL.green : 'rgba(255,255,255,.28)'; g.fillText((on ? '■ ' : '□ ') + f, 28, 200 + i * 80); }); },
    verify: (g, W, H) => { hdr(g, W, 'VERIFIER', 'depends_on: coder · node --test');
      const lines = st.v < 0.01 ? ['waiting for coder…'] : st.phase < 2 ? ['▶ menu toggles   ✓', '▶ saves note   ✓', '▶ unwritable dir   ✕', 'exit code 1'] : ['▶ menu toggles   ✓', '▶ saves note   ✓', '▶ unwritable dir   ✓', 'exit code 0 · sha256 3f2feb…'];
      mono(g, 42, 500); lines.slice(0, Math.ceil(lines.length * Math.min(1, st.v * 1.3 + (st.phase ? 1 : 0)))).forEach((l, i) => { g.fillStyle = l.includes('✕') || l.includes('code 1') ? PAL.red : l.includes('code 0') ? PAL.green : PAL.text; g.fillText(l, 32, 218 + i * 78); });
      if (st.phase === 1) { mono(g, 34, 600); g.fillStyle = PAL.amber; g.fillText('supervisor: correcting candidate…', 32, H - 40); } },
    scope: (g, W, H, t) => { g.fillStyle = '#06100c'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(115,212,170,.18)'; g.lineWidth = 1; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(i * W / 8, 0); g.lineTo(i * W / 8, H); g.stroke(); g.beginPath(); g.moveTo(0, i * H / 6); g.lineTo(W, i * H / 6); g.stroke(); }
      g.strokeStyle = st.phase === 0 && st.v > 0.2 ? PAL.red : PAL.green; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= W; x += 6) { const a = st.v > 0.01 ? (st.phase === 1 ? 0.2 : 1) : 0.05; const y = H / 2 + Math.sin(x * 0.04 + t * 6) * 38 * a * (st.phase === 0 && st.v > 0.2 ? Math.sin(x * 0.2) : 1); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); },
    general: (g, W, H) => { hdr(g, W, 'GENERAL · supervisor', 'delegates · tracks · corrects'); const rows = [['researcher', st.r], ['coder', st.c], ['verifier', st.phase === 2 ? 1 : st.v]]; rows.forEach(([n, p], i) => { const y = 180 + i * 110, done = p >= 1, run = p > 0 && p < 1; g.fillStyle = 'rgba(255,255,255,.05)'; UI.rr(g, 28, y - 52, W - 56, 88, 12); g.fill(); mono(g, 44, 600); g.fillStyle = '#c9d0de'; g.fillText(n, 56, y + 8); g.fillStyle = done ? PAL.green : run ? PAL.amber : PAL.dim; g.fillText(done ? '● done' : run ? '● running' : '○ queued', W - 330, y + 8); }); mono(g, 30, 400); g.fillStyle = PAL.dim; g.fillText('max 2 tasks run in parallel', 32, H - 34); },
    side: (g, W, H) => { g.fillStyle = '#0b0e13'; g.fillRect(0, 0, W, H); mono(g, 40, 500); g.fillStyle = PAL.dim; g.fillText('idle', 28, H / 2 + 14); },
  };
  const S = { ready: false, sheets: [] }; const R = rng(5);
  // source sheets (laid on the desk from the archive)
  const titles = ['Bearing guide', 'Hexapod forum', 'Datasheet 608ZZ', 'Servo loads', 'Thrust bearings'];
  const sheetTex = titles.map((tt, n) => { const c = document.createElement('canvas'); c.width = 256; c.height = 340; const g = c.getContext('2d'); g.fillStyle = '#e9e6df'; g.fillRect(0, 0, 256, 340); g.fillStyle = '#222'; UI.font(g, 20, 700); g.fillText(tt, 16, 34); for (let l = 0; l < 14; l++) { g.fillStyle = l === 4 + n % 3 || l === 9 ? 'rgba(232,170,80,.85)' : 'rgba(0,0,0,.28)'; g.fillRect(16, 56 + l * 20, 110 + R() * 110, 9); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
  const sheetGeo = new THREE.PlaneGeometry(0.3, 0.4);
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(sheetGeo, new THREE.MeshStandardMaterial({ map: sheetTex[i % 5], roughness: 0.85, side: THREE.DoubleSide, emissiveMap: sheetTex[i % 5], emissive: '#ffffff', emissiveIntensity: 0.15 }));
    const A = PATHS.archive, sx = A.x0 + 0.25 + ((i * 0.37) % 1) * (A.x1 - A.x0 - 0.5), sy = A.shelfY[i % 4] + 0.45;
    scene.add(m); S.sheets.push({ m, from: new THREE.Vector3(sx, sy, A.z + 0.3), to: new THREE.Vector3(PATHS.stack[0] + (R() - 0.5) * 0.06, PATHS.stack[1] + i * 0.0035, PATHS.stack[2] + (R() - 0.5) * 0.05), yaw: (R() - 0.5) * 0.5 });
  }
  const bind = {};
  loadSet('c07_set', { clone: ['bulb_', 'strip_', 'stack_', 'ring_gen'] }).then((set) => {
    scene.add(set.root); S.set = set; dressSet(scene, ctx, set.root, KITS.agents);
    const sc = (n, px, asp, d, gain = 1) => (bind[n] = bindScreen(set.get('screen_' + n), px, asp, d, gain));
    sc('research', 1024, 1.1 / 0.68, D.research); sc('code', 1024, 1.36 / 0.82, D.code); sc('term', 1024, 0.78 / 0.48, D.term); sc('files', 640, 0.46 / 0.76, D.files);
    sc('verify', 1024, 1.36 / 0.82, D.verify); sc('scope', 512, 0.42 / 0.26, D.scope); sc('general', 1024, 1.3 / 0.78, D.general); sc('gwl', 512, 0.5 / 0.32, D.side, 0.7); sc('gwr', 512, 0.5 / 0.32, D.side, 0.7);
    S.ring = set.get('ring_gen'); S.bulbR = [set.get('bulb_r'), set.get('bulb_r2')]; S.stripC = set.get('strip_c'); S.stripV = set.get('strip_v'); S.stk = ['red', 'amber', 'green'].map((n) => set.get('stack_' + n));
    S.ready = true;
  });
  const sx = new Spring(25, 9); const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1.4), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  let lastPhase = -1, lastDraw = -1, lastTyped = 0; const tv = new THREE.Vector3();
  return {
    steps: 3, goals: [0.33, 0.66, 1], scene, camera, assets: [], kRate: 0.9,
    post: { grade: { sh: [0.9, 1.0, 1.05], hi: [1.04, 1.0, 0.93], sat: 0.9, haze: [0.15, 0.35, 0.45] }, bloom: 0.2, threshold: 0.95, radius: 0.35 },
    isReady: () => S.ready,
    copy: [
      { title: 'Thozha delegates to specialists.', text: 'A researcher gathers sources and checks every quote against the page it came from.', pos: 'topright', badge: 'Recreated from a recorded run of the real assistant: researcher → coder → verifier.' },
      { title: 'A coder builds in an isolated workspace.', text: 'It starts only when the research it depends on is finished. Up to two tasks run in parallel.', pos: 'topright' },
      { title: 'An independent verifier checks the result.', text: 'Here it finds a failing test. The supervisor corrects the candidate and the verifier passes it again.', pos: 'topright' },
    ],
    update({ t, dt, k, pointer, exit }) {
      hz.userData.tick(t);
      st.r = seg(k, 0.02, 0.4); st.c = seg(k, 0.4, 0.72); st.v = seg(k, 0.72, 0.85); st.phase = k < 0.86 ? 0 : k < 0.94 ? 1 : 2;
      if (st.phase !== lastPhase) { if (st.phase === 1) ctx.audio.play('fail'); if (st.phase === 2) ctx.audio.play('success'); lastPhase = st.phase; }
      pRC.userData.U.uT.value = pCV.userData.U.uT.value = t; pRC.userData.U.uOn.value = st.r >= 1 ? 1.4 : 0.18; pCV.userData.U.uOn.value = st.c >= 1 ? 1.4 : 0.18;
      const deleg = Math.max(seg(k, 0, 0.06) * (1 - seg(k, 0.06, 0.14)), seg(k, 0.36, 0.42) * (1 - seg(k, 0.42, 0.5)), seg(k, 0.68, 0.74) * (1 - seg(k, 0.74, 0.82)));
      if (S.ready) {
        S.ring.material.emissiveIntensity = 1.4 + deleg * 3.5; S.bulbR.forEach((b) => (b.material.emissiveIntensity = 3.6 + Math.sin(t * 1.1) * 0.15)); S.stripC.material.emissiveIntensity = 0.9 + st.c * 0.5; S.stripV.material.emissiveIntensity = 1.1;
        const red = st.phase === 0 && st.v > 0.35, amb = st.phase === 1, grn = st.phase === 2; S.stk[0].material.emissiveIntensity = red ? 4 : 0.12; S.stk[1].material.emissiveIntensity = amb ? 4 : 0.12; S.stk[2].material.emissiveIntensity = grn ? 4 : 0.12;
        stackL.color.set(red ? '#ff4d5e' : amb ? '#ffb36b' : '#4de8a8'); stackL.intensity = red || amb || grn ? 2.6 : 0.0;
        if (t < lastDraw || t - lastDraw >= 1 / 16) { Object.values(bind).forEach((b) => b.draw(t)); lastDraw = t; }
      }
      genL.intensity = 3 + deleg * 6;
      // sheets: taken from the archive boxes and laid on the reading desk, one after another
      S.sheets.forEach((s, i) => { const f = ease(seg(st.r, 0.08 + i * 0.075, 0.28 + i * 0.075)); s.m.visible = f > 0.001 && f < 0.9995 || f >= 0.9995;
        s.m.position.lerpVectors(s.from, s.to, f); s.m.position.y += Math.sin(f * Math.PI) * 0.55; s.m.position.z += Math.sin(f * Math.PI) * 0.35;
        s.m.rotation.set(lerp(0, -Math.PI / 2, f), 0, 0); s.m.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), s.yaw * f); s.m.visible = f > 0.001; });
      const typed = Math.floor(st.c * CODE.length); if (typed > lastTyped) ctx.audio.play('type'); lastTyped = typed;
      // pointer torch: a warm inspection light that follows the cursor across the stations
      ndc.set(pointer.x, pointer.y); ray.setFromCamera(ndc, camera); if (ray.ray.intersectPlane(plane, hit)) { tv.copy(hit); tv.z += 0.9; tv.y = Math.max(0.5, Math.min(2.4, tv.y)); torch.position.lerp(tv, 0.18); }
      // camera: dolly along the stations as the run progresses
      sx.t = pointer.x; const px = sx.step(dt); const portrait = camera.aspect < 1;
      const fx = lerp(lerp(RX, 0, easeIO(seg(k, 0.3, 0.42))), VX, easeIO(seg(k, 0.64, 0.76)));
      const fly = 1 - easeIO(seg(t, 0, 1.6));
      camera.position.set(fx * 0.96 + px * 0.4, 2.35 + pointer.y * 0.12 + fly * 0.5, (portrait ? 6.3 : 4.9) + fly * 1.2 - Math.max(0, exit) * 2);
      camera.lookAt(fx, portrait ? 1.5 : 1.1, -2.4);
      camera.fov = (portrait ? 58 : 36) + Math.max(0, exit) * 18;
      if (!portrait) { const W = 1000 * camera.aspect; camera.setViewOffset(W, 1000, -W * 0.13, 70, W, 1000); } else { const W = 1000 * camera.aspect; camera.setViewOffset(W, 1000, 0, 110, W, 1000); }
      camera.updateProjectionMatrix();
    },
  };
}
