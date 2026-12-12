import * as THREE from 'three';
import { ease, easeIO, seg, lerp, Spring, PAL, UI, rng, glowSprite } from '../core/kit.js';
import { makeStage, slab, conduit } from './stage.js';

/* 07 — Specialist subagents (grounded: the feature matrix records a live run with a researcher, a coder
   that depends_on the researcher, and a verifier that depends_on the coder; max 2 tasks run in parallel).
   Three distinct workstations in one hall:
   - Researcher: a carousel of paper-thin source sheets that fly in and stack, quotes highlighted.
   - Coder: an isolated workspace monolith where code is written line by line, files appear.
   - Verifier: a test bench whose readout fails once, then passes after the supervisor's correction.
   Dependency conduits only light when the upstream finishes. */
const CODE = ['<!doctype html>', '<title>Portfolio</title>', '<header class="hero">', '  <h1>Vijay</h1>', '  <p>Robotics · Software</p>', '</header>', '<section id="work">', '  <article>Hexapod</article>', '  <article>Thozha</article>', '</section>', "import test from 'node:test'", "test('menu toggles', ...)"];
export function build(ctx) {
  const S = makeStage(ctx, { fog: 0.05 }); const { scene, camera } = S; const R = rng(5);
  const st = { r: 0, c: 0, v: 0, phase: 0 };
  const plinth = (x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.18, 64), new THREE.MeshPhysicalMaterial({ color: '#111419', metalness: 0.9, roughness: 0.3, clearcoat: 0.5 })); m.position.set(x, 0.09, 0); m.receiveShadow = true; scene.add(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.006, 6, 128), new THREE.MeshBasicMaterial({ color: PAL.pri, toneMapped: false, transparent: true, opacity: 0.5 })); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.19, 0); scene.add(ring); return ring; };
  const rings = [plinth(-3), plinth(0), plinth(3)];
  // researcher: sheets
  const sheetTex = []; const sheets = [];
  for (let i = 0; i < 14; i++) { const c = document.createElement('canvas'); c.width = 256; c.height = 340; const g = c.getContext('2d'); g.fillStyle = '#e9e6df'; g.fillRect(0, 0, 256, 340); g.fillStyle = '#222'; UI.font(g, 14, 600); g.fillText(['Bearing guide', 'Hexapod forum', 'Datasheet 608ZZ', 'Servo loads', 'Thrust bearings'][i % 5], 16, 28); for (let l = 0; l < 16; l++) { g.fillStyle = l === 5 || l === 9 ? 'rgba(232,189,131,.8)' : 'rgba(0,0,0,.25)'; g.fillRect(16, 46 + l * 17, 120 + R() * 100, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; sheetTex.push(t);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.48), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide })); m.castShadow = true; scene.add(m); sheets.push({ m, a: R() * 6.28, r: 1.6 + R() * 1.2, y: 0.8 + R() * 1.8, sp: 0.2 + R() * 0.3 }); }
  const research = slab(1.2, 0.75, 800, (g, W, H, t) => { g.fillStyle = PAL.bg; g.fillRect(0, 0, W, H); UI.font(g, 26, 600, true); g.fillStyle = PAL.pri; g.fillText('RESEARCHER', 28, 50); UI.font(g, 22, 400, true); g.fillStyle = PAL.dim; g.fillText('t1207624b · research mode', 28, 86);
    UI.font(g, 26, 400); g.fillStyle = PAL.text; ['Plan sub-questions', 'Read sources', 'Check quotes against pages', 'Write cited report'].forEach((s, i) => { const d = st.r > (i + 1) / 4; g.fillStyle = d ? PAL.green : PAL.text; g.fillText((d ? '✓ ' : '· ') + s, 28, 150 + i * 52); }); UI.bar(g, 28, H - 50, W - 56, 10, st.r); });
  research.group.position.set(-3, 1.55, 0); research.group.rotation.y = 0.35; scene.add(research.group);
  // coder: monolith
  const coder = slab(1.1, 1.6, 700, (g, W, H, t) => { g.fillStyle = '#0c0e13'; g.fillRect(0, 0, W, H); UI.font(g, 24, 600, true); g.fillStyle = PAL.pri; g.fillText('CODER · isolated workspace', 24, 44); UI.font(g, 20, 400, true); g.fillStyle = PAL.dim; g.fillText('depends_on: researcher', 24, 76);
    const n = Math.floor(st.c * CODE.length * 1.0); CODE.slice(0, n).forEach((l, i) => { g.fillStyle = l.startsWith('<') ? '#9fb4ff' : l.startsWith('  ') ? PAL.text : PAL.amber; g.fillText(l, 24, 130 + i * 34); });
    if (st.c < 1 && st.c > 0 && Math.sin(t * 8) > 0) { g.fillStyle = PAL.white; g.fillRect(24 + (CODE[n] || '').length * 0, 110 + n * 34, 12, 26); }
    UI.font(g, 20, 500, true); ['index.html', 'style.css', 'menu.test.js'].forEach((f, i) => { const on = st.c > 0.3 + i * 0.25; g.fillStyle = on ? PAL.green : 'rgba(255,255,255,.15)'; g.fillText((on ? '■ ' : '□ ') + f, 24, H - 100 + i * 30); }); }, { depth: 0.12 });
  coder.group.position.set(0, 1.25, 0); scene.add(coder.group);
  // verifier: bench
  const verify = slab(1.2, 0.75, 800, (g, W, H, t) => { g.fillStyle = PAL.bg; g.fillRect(0, 0, W, H); UI.font(g, 26, 600, true); g.fillStyle = PAL.pri; g.fillText('VERIFIER', 28, 50); UI.font(g, 22, 400, true); g.fillStyle = PAL.dim; g.fillText('depends_on: coder · node --test', 28, 86);
    const lines = st.v < 0.01 ? ['waiting for coder…'] : st.phase < 2 ? ['▶ menu toggles  ✓', '▶ saves note  ✓', '▶ unwritable dir  ✕', 'exit code 1'] : ['▶ menu toggles  ✓', '▶ saves note  ✓', '▶ unwritable dir  ✓', 'exit code 0  ·  sha256 3f2feb…'];
    UI.font(g, 26, 400, true); lines.slice(0, Math.ceil(lines.length * Math.min(1, st.v * 1.3))).forEach((l, i) => { g.fillStyle = l.includes('✕') || l.includes('code 1') ? PAL.red : l.includes('code 0') ? PAL.green : PAL.text; g.fillText(l, 28, 150 + i * 50); });
    if (st.phase === 1) { UI.font(g, 22, 500, true); g.fillStyle = PAL.amber; g.fillText('supervisor: correcting candidate…', 28, H - 30); } });
  verify.group.position.set(3, 1.55, 0); verify.group.rotation.y = -0.35; scene.add(verify.group);
  const c1 = conduit(new THREE.CatmullRomCurve3([new THREE.Vector3(-2.4, 1.0, 0.3), new THREE.Vector3(-1.2, 0.5, 0.6), new THREE.Vector3(-0.5, 0.6, 0.4)]), PAL.pri, 0.008, 80); scene.add(c1);
  const c2 = conduit(new THREE.CatmullRomCurve3([new THREE.Vector3(0.5, 0.6, 0.4), new THREE.Vector3(1.2, 0.5, 0.6), new THREE.Vector3(2.4, 1.0, 0.3)]), PAL.pri, 0.008, 80); scene.add(c2);
  const sup = glowSprite('#ffffff', 0.5, 0.6); sup.position.set(0, 3.2, -0.6); scene.add(sup);
  const sx = new Spring(25, 9); let lastPhase = -1, lastDraw = -1, lastTyped = 0;
  return {
    steps: 3, goals: [0.33, 0.66, 1], scene, camera, assets: [], kRate: 0.9,
    post: { bloom: 0.7, threshold: 0.7, radius: 0.6 },
    copy: [
      { title: 'Thozha delegates to specialists.', text: 'A researcher gathers sources and checks every quote against the page it came from.', pos: 'topright', badge: 'Recreated from a recorded run of the real assistant: researcher → coder → verifier.' },
      { title: 'A coder builds in an isolated workspace.', text: 'It starts only when the research it depends on is finished. Up to two tasks run in parallel.', pos: 'topright' },
      { title: 'An independent verifier checks the result.', text: 'Here it finds a failing test. The supervisor corrects the candidate and the verifier passes it again.', pos: 'topright' },
    ],
    update({ t, dt, k, pointer, exit }) {
      S.tick(t); c1.userData.U.uT.value = c2.userData.U.uT.value = t;
      st.r = seg(k, 0.02, 0.4); st.c = seg(k, 0.4, 0.72); st.v = seg(k, 0.72, 0.85); st.phase = k < 0.86 ? 0 : k < 0.94 ? 1 : 2;
      if (st.phase !== lastPhase) { if (st.phase === 0 && k > 0.8) ctx.audio.play('fail'); if (st.phase === 2) ctx.audio.play('success'); lastPhase = st.phase; }
      if (k > 0.8 && k < 0.86 && lastPhase === 0) { ctx.audio.play('fail'); lastPhase = 0.5; }
      c1.userData.U.uOn.value = st.r >= 1 ? 1.2 : 0.1; c2.userData.U.uOn.value = st.c >= 1 ? 1.2 : 0.1;
      rings.forEach((r, i) => (r.material.opacity = 0.2 + 0.8 * [st.r > 0 && st.r < 1, st.c > 0 && st.c < 1, st.v > 0][i]));
      sheets.forEach((s, i) => { const gather = st.r; const a = s.a + t * s.sp * (1 - gather); const home = new THREE.Vector3(-3 + (i % 4) * 0.02 - 0.4, 0.25 + i * 0.012, 0.5);
        const orb = new THREE.Vector3(-3 + Math.cos(a) * s.r, s.y + Math.sin(t + i) * 0.05, Math.sin(a) * s.r * 0.6);
        const g = ease(seg(gather, i / 14 * 0.8, i / 14 * 0.8 + 0.2)); s.m.position.lerpVectors(orb, home, g); s.m.rotation.set(lerp(Math.sin(t * 0.3 + i) * 0.4, -Math.PI / 2, g), a * (1 - g), 0); });
      if (t < lastDraw || t - lastDraw >= 1 / 16) {
        research.draw(t); coder.draw(t); verify.draw(t); lastDraw = t;
      }
      const typed = Math.floor(st.c * CODE.length);
      if (typed > lastTyped) ctx.audio.play('type');
      lastTyped = typed;
      sx.t = pointer.x; const px = sx.step(dt);
      const narrow = camera.aspect < 1 ? 2.2 : 1; const focus = lerp(-3, 3, easeIO(seg(k, 0.15, 0.9)));
      camera.position.set(focus * 0.55 + px * 0.5, 2.0 + pointer.y * 0.15, 4.8 * narrow - Math.max(0, exit) * 2);
      camera.lookAt(focus * 0.75, 1.3, 0); camera.fov = 36 + Math.max(0, exit) * 18; camera.updateProjectionMatrix();
    },
  };
}
