import * as THREE from 'three';
import { easeIO, easeOut, seg, lerp, damp, Spring, PAL, UI, beam, haze } from '../core/kit.js';
import { chips } from './ui.js';
import { dressSet, KITS } from './dressing.js';
import { loadSet, glbScreen, screenBasic, lightSheet, col } from './env_common.js';

/* 12 - Verification and recovery. This chapter runs a REAL check in the visitor's browser: a tiny generated "portfolio" (HTML string)
   is rendered into a sandboxed iframe, and three assertions are executed against its DOM. The first candidate has a genuine bug (the
   menu button has no target); the check fails with evidence, the illustrative "coder" applies a patch, and the same checks rerun and
   pass. A SHA-256 of the passing candidate is computed with WebCrypto as proof of what was tested.
   Set: the Inspection Bay (blender/c12_bay.py -> public/models/c12_bay.glb). The result is a display on a test bench under two scanner
   gantries. Sweep 1 (red) exposes the failing check on the physical board, the repair arm patches the page, sweep 2 (green) passes it
   and a thermal slip prints the hash. The checks and hash are real; the machinery is staging. */
const V1 = `<!doctype html><html><head><title>Portfolio</title></head><body><header><h1>Vijay</h1><button id="menu">Menu</button></header><nav id="nav" hidden><a href="#work">Work</a></nav><main id="work"><article>Hexapod</article><article>Thozha</article></main><script>document.getElementById('menu').onclick=()=>{const n=document.getElementById('navigation');n.hidden=!n.hidden}<\/script></body></html>`;
const V2 = V1.replace("getElementById('navigation')", "getElementById('nav')");
const CHECKS = [
  ['page has a title', (d) => d.title === 'Portfolio'],
  ['two projects are listed', (d) => d.querySelectorAll('article').length === 2],
  ['menu button opens the navigation', (d) => { try { d.getElementById('menu').click(); } catch { return false; } return d.getElementById('nav').hidden === false; }],
];
async function runChecks(html) {
  const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts allow-same-origin'); f.style.cssText = 'position:fixed;left:-9999px;width:400px;height:300px'; document.body.append(f);
  const errors = [];
  await new Promise((r) => { f.onload = r; f.srcdoc = html; });
  // the first candidate's bug is intentional; capture it as evidence instead of letting it hit the console
  f.contentWindow.addEventListener('error', (e) => { errors.push(e.message); e.preventDefault(); });
  const res = CHECKS.map(([name, fn]) => { let ok = false; try { ok = !!fn(f.contentDocument, f.contentWindow); } catch (e) { errors.push(String(e.message || e)); } return { name, ok }; });
  await new Promise((r) => setTimeout(r, 50)); f.remove();
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(html)); const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { res, errors, hex };
}
const CHECK_SHORT = ['Page has a title', 'Two projects listed', 'Menu opens navigation'];

export function build(ctx) {
  const scene = new THREE.Scene(); const bg = '#04060a'; scene.background = new THREE.Color(bg); scene.fog = new THREE.FogExp2(bg, 0.04);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.28;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.03, 80);
  const high = ctx.quality() === 'high';
  const st = { phase: 'idle', pt: 0, r1: null, r2: null, ready: false, failed: false, run: 0, tt: 0, p: 0 };
  let set = null; const N = {}; const dm = (n) => set.mats[n + '_dyn'] || set.mats[n];
  // lights: warm key over the bench, cool rim, one light that rides the gantry in the colour of its sweep
  const key = new THREE.SpotLight('#ffe3c4', 10, 12, 0.5, 0.7, 1.3); key.position.set(0.8, 4.2, 1.2); key.target.position.set(0, 0.9, 0); key.castShadow = high; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const rim = new THREE.SpotLight('#8aa4ff', 22, 14, 0.7, 0.8, 1.3); rim.position.set(-4.2, 3.2, -2.2); rim.target.position.set(0, 1, 0); scene.add(rim, rim.target);
  scene.add(new THREE.HemisphereLight('#1a2236', '#050403', 0.55));
  const sweepL = new THREE.PointLight('#8aa4ff', 0, 3.4, 1.8); scene.add(sweepL);
  const hz = haze(high ? 380 : 120, [9, 4, 7], '#a9b8ff', 0.014, 0.22, 12); scene.add(hz);
  const b1 = beam('#ffe2c0', 3.2, 0.2, 1.1, 0.07), b2 = beam('#cfdcff', 3.2, 0.2, 0.9, 0.05); b1.position.set(0, 3.2, 0); b2.position.set(1.6, 3.2, 0.7); if (high) scene.add(b1, b2);
  const sheet = lightSheet(1.76, 1.0); sheet.rotation.y = Math.PI / 2; sheet.visible = false; scene.add(sheet);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 1.76), new THREE.MeshBasicMaterial({ color: '#ff4d5e', toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); line.rotation.x = -Math.PI / 2; line.visible = false; scene.add(line);

  // DUT screen: the generated portfolio page as pixels on the physical display
  const dut = glbScreen(1024, 610, (g, W, H, t) => {
    const fixed = st.r2 && st.r2.res.every((c) => c.ok), open = st.phase === 'done' || (st.phase === 'sweep2' && st.p > 0.6);
    g.fillStyle = '#0d1016'; g.fillRect(0, 0, W, H); g.fillStyle = '#151a23'; g.fillRect(0, 0, W, 96);
    const bx = 36, by = 24, bw = 150, bh = 48; const bad = st.r1 && !fixed && st.phase !== 'idle'; const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    g.fillStyle = bad ? `rgba(228,126,140,${0.18 + 0.2 * pulse})` : 'rgba(146,170,255,.14)'; UI.rr(g, bx, by, bw, bh, 12); g.fill(); g.strokeStyle = bad ? PAL.red : PAL.pri; g.lineWidth = bad ? 3 : 2; g.stroke();
    UI.font(g, 26, 500, true); g.fillStyle = PAL.white; g.fillText('☰  Menu', bx + 20, by + 33);
    UI.font(g, 38, 600); g.fillStyle = PAL.white; g.fillText('Vijay', W - 170, 62);
    if (open) { g.fillStyle = '#1b2230'; UI.rr(g, bx, 106, 240, 66, 12); g.fill(); UI.font(g, 28, 400); g.fillStyle = PAL.green; g.fillText('Work  ·  open', bx + 20, 148); }
    [['Hexapod', 'Six-legged robot, custom gait'], ['Thozha', 'A voice-first assistant']].forEach(([a, b], i) => { const x = 40 + i * 470; g.fillStyle = '#131923'; UI.rr(g, x, 210, 440, 300, 18); g.fill(); g.fillStyle = i ? '#27304a' : '#2b3a38'; UI.rr(g, x + 20, 230, 400, 150, 12); g.fill();
      UI.font(g, 36, 600); g.fillStyle = PAL.white; g.fillText(a, x + 24, 430); UI.font(g, 24, 400); g.fillStyle = PAL.dim; g.fillText(b, x + 24, 470); });
    if (bad && st.phase !== 'fix') { UI.font(g, 20, 500, true); g.fillStyle = PAL.red; g.fillText("'navigation' not found", 200, 56); }
    if (st.phase === 'fix') { UI.font(g, 20, 500, true); g.fillStyle = PAL.amber; g.fillText("patch: 'navigation' -> 'nav'", 200, 56); }
  });
  // inspection board
  const board = glbScreen(1000, 696, (g, W, H) => {
    g.fillStyle = '#0a0d12'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(146,170,255,.35)'; g.lineWidth = 3; g.strokeRect(8, 8, W - 16, H - 16);
    UI.font(g, 30, 600, true); g.fillStyle = PAL.pri; g.fillText('INSPECTION', 40, 64); UI.font(g, 26, 500, true); g.fillStyle = PAL.dim;
    const second = st.r2 && (st.phase === 'sweep2' || st.phase === 'done'); g.textAlign = 'right'; g.fillText(second ? 'CANDIDATE 2 · patched' : 'CANDIDATE 1', W - 40, 64); g.textAlign = 'left';
    const r = second ? st.r2 : st.r1; const prog = (st.phase === 'sweep1' || st.phase === 'sweep2') ? st.p : 1;
    CHECK_SHORT.forEach((name, i) => { const y = 100 + i * 140; const shown = !!r && prog > (i + 0.4) / 3.2; const ok = shown && r.res[i].ok;
      g.fillStyle = 'rgba(255,255,255,.05)'; UI.rr(g, 40, y, W - 80, 112, 18); g.fill();
      const c = !shown ? '#3a404c' : ok ? PAL.green : PAL.red; g.fillStyle = c; g.shadowColor = shown ? c : 'transparent'; g.shadowBlur = shown ? 26 : 0; g.beginPath(); g.arc(104, y + 56, 30, 0, 7); g.fill(); g.shadowBlur = 0;
      UI.font(g, 38, 700); g.fillStyle = '#0a0d12'; g.textAlign = 'center'; g.fillText(!shown ? '' : ok ? '✓' : '✕', 104, y + 70); g.textAlign = 'left';
      UI.font(g, 42, 500); g.fillStyle = !shown ? PAL.dim : PAL.white; g.fillText(name, 160, y + 70);
      UI.font(g, 28, 600, true); g.fillStyle = c; g.textAlign = 'right'; g.fillText(!shown ? '...' : ok ? 'PASS' : 'FAIL', W - 64, y + 68); g.textAlign = 'left'; });
    const done = !!r && prog >= 1; const all = !!r && r.res.every((x) => x.ok); UI.font(g, 34, 700, true); g.fillStyle = !done ? PAL.dim : all ? PAL.green : PAL.red; g.fillText(!done ? 'checking...' : all ? 'ALL CHECKS PASSED · exit 0' : 'FAILED · exit 1', 40, 600);
    UI.font(g, 22, 400, true); g.fillStyle = PAL.dim; g.fillText(r ? 'sha256 ' + r.hex.slice(0, 40) + '…' : 'sha256 ...', 40, 650);
  });
  const slip = glbScreen(256, 384, (g) => { g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#222'; UI.font(g, 22, 700, true); g.fillText('THOZHA VERIFY', 16, 36); UI.font(g, 18, 400, true);
    const r = st.r2 || st.r1; ['3/3 checks', 'exit 0', 'sha256:'].forEach((x, i) => g.fillText(x, 16, 78 + i * 28)); if (r) for (let i = 0; i < 4; i++) g.fillText(r.hex.slice(i * 12, i * 12 + 12), 16, 170 + i * 24);
    g.fillStyle = '#222'; for (let i = 0; i < 24; i++) g.fillRect(16 + i * 9, 300, 3 + ((i * 7) % 5), 50); });

  const go = () => { ++st.run; st.phase = 'idle'; st.pt = st.tt; st.r1 = st.r2 = null; st.p = 0; };
  const finishChecks = async (which) => {
    const id = st.run; const r = await runChecks(which === 1 ? V1 : V2); if (id !== st.run) return;
    if (which === 1) { st.r1 = r; ctx.audio.play(r.res.every((c) => c.ok) ? 'success' : 'fail'); st.phase = 'sweep1'; st.pt = st.tt; }
    else { st.r2 = r; const ok = r.res.every((c) => c.ok); ctx.audio.play(ok ? 'success' : 'fail'); st.phase = 'sweep2'; st.pt = st.tt; ctx.live.textContent = ok ? `Retest passed. Evidence: 3/3 checks, sha256 ${r.hex.slice(0, 12)}…` : 'Retest failed.'; window.__verify = { r1: st.r1, r2: st.r2 }; }
  };

  loadSet('c12_bay', { gain: 2.4, env: 0.7 }).then((s) => {
    set = s; Object.assign(N, s.nodes); scene.add(s.root); dressSet(scene, ctx, s.root, KITS.verify);
    N.artefact_screen.material = screenBasic(dut.tex, 0.92); N.board_screen.material = screenBasic(board.tex, 0.95); N.slip.material = screenBasic(slip.tex, 0.9); N.slip.visible = false;
    ['gantry_a', 'gantry_b', 'eye', 'arm_j1'].forEach((n) => N[n]?.traverse((o) => { if (o.isMesh) o.castShadow = high; }));
    s.root.traverse((o) => { if (o.isMesh && o.userData.static) o.receiveShadow = high; });
    st.slipY = N.slip.position.y; st.slipZ = N.slip.position.z; st.ready = true;
  }).catch((e) => { console.warn('c12 set failed', e); st.failed = true; });

  const sx = new Spring(22, 9), sy = new Spring(22, 9); let eyeX = 0; const armP = { yaw: 0, a1: -0.2, a2: 2.0, tip: 0 };
  const S_ = new THREE.Vector3(-0.6, 1.06, 0.12), TGT = new THREE.Vector3(-0.44, 1.74, -0.05), L1 = 0.4, L2 = 0.445;
  const ik = (T, out) => {
    const dx = T.x - S_.x, dz = T.z - S_.z, h = T.y - S_.y, r = Math.hypot(dx, dz), D = Math.min(L1 + L2 - 0.01, Math.hypot(r, h)); const al = Math.atan2(r, h);
    const ga = Math.acos(THREE.MathUtils.clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), be = Math.acos(THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
    out.yaw = Math.atan2(dx, dz); out.a1 = al - ga; out.a2 = Math.PI - be;
  };
  const tgtPose = {}; ik(TGT, tgtPose);
  const failC = col('#ff3d52'), okC = col('#46e6a0'), scanC = col('#8aa4ff'); const cur = new THREE.Color();
  return {
    steps: 1, scene, camera, assets: ['c12_bay'], kRate: 1.2,
    post: { grade: { sh: [0.9, 1.01, 1.03], hi: [1.0, 1.02, 0.98], sat: 0.88, haze: [0.15, 0.35, 0.35] }, bloom: 0.28, threshold: 0.93, radius: 0.35 },
    isReady: () => st.ready || st.failed,
    copy: [{ title: 'It checks its own work.', text: 'Results are tested, not assumed. When a check fails, the work is corrected and tested again.', pos: 'left', badge: 'These checks really run in your browser on a tiny sample page. Modelled on Thozha’s verifier step.' }],
    enter() { st.tt = 0; st.t0 = null; go(); chips(ctx, 'Verification', ['Run the checks again'], () => go()); },
    demo() {},
    update({ t: tAbs, dt, pointer, exit }) {
      if (st.ready && st.t0 == null) { st.t0 = tAbs; st.pt = 0; }
      const t = st.t0 == null ? 0 : tAbs - st.t0; st.tt = t; hz.userData.tick(tAbs);
      const ph = st.phase, ft = t - st.pt;
      if (ph === 'idle' && ft > 1.1 && st.ready) { st.phase = 'wait1'; finishChecks(1); }
      if (ph === 'sweep1') { st.p = seg(ft, 0, 2.8); if (ft > 3.4) { st.phase = 'fix'; st.pt = t; st.p = 0; } }
      if (ph === 'fix') { st.p = seg(ft, 0, 3.4); if (ft > 3.6) { st.phase = 'wait2'; finishChecks(2); } }
      if (ph === 'sweep2') { st.p = seg(ft, 0, 2.8); if (ft > 3.6) { st.phase = 'done'; st.pt = t; } }
      if (!st.ready) { camera.position.set(0, 2, 5); camera.lookAt(0, 1, 0); return; }
      const p = st.phase, f2 = t - st.pt;
      // gantry A: parks left, sweeps right in sweep1/sweep2, returns during the repair
      let gx = -1.75;
      if (p === 'sweep1' || p === 'sweep2') gx = lerp(-1.75, 1.75, easeIO(st.p)); else if (p === 'fix') gx = lerp(1.75, -1.75, easeIO(seg(f2, 0, 1.1)));
      else if (p === 'done') gx = lerp(1.75, -1.75, easeIO(seg(f2, 0.8, 3.4))); else gx = -1.75 + Math.sin(t * 0.8) * 0.04;
      N.gantry_a.position.x = gx;
      eyeX = damp(eyeX, THREE.MathUtils.clamp(gx * 0.7, -1.4, 1.4), 2.2, dt); N.eye.position.x = eyeX;
      // sweep sheet, contact line and the light that rides the gantry
      const sweeping = p === 'sweep1' || p === 'sweep2';
      cur.copy(p === 'sweep1' ? failC : (p === 'sweep2' || p === 'done') ? okC : scanC);
      sheet.visible = line.visible = sweeping; const bench = 0.93, top = 1.87; sheet.position.set(gx, (top + bench) / 2, 0); sheet.scale.set(1, top - bench, 1);
      sheet.material.uniforms.uC.value.copy(cur); sheet.material.uniforms.uT.value = t; const env = seg(st.p, 0, 0.06) * (1 - seg(st.p, 0.94, 1)); sheet.material.uniforms.uI.value = sweeping ? env : 0;
      line.position.set(gx, bench + 0.004, 0); line.material.color.copy(cur).multiplyScalar(1.4);
      sweepL.position.set(gx, 1.3, 0.2); sweepL.color.copy(cur); sweepL.intensity = sweeping ? 5.5 * env : 0;
      const em = dm('scan_emit'); if (em) { em.emissive.copy(cur); em.emissiveIntensity = sweeping ? 3.2 : 1.0; }
      if (dm('eye_lens_m')) dm('eye_lens_m').emissive.copy(sweeping ? cur : scanC);
      // beacon
      const bc = (p === 'done' || (p === 'sweep2' && st.p > 0.95)) ? okC : (st.r1 && ((p === 'sweep1' && st.p > 0.5) || p === 'fix' || p === 'wait2')) ? failC : scanC;
      if (dm('beacon_m')) { dm('beacon_m').emissive.copy(bc); dm('beacon_m').emissiveIntensity = 2.2 + 1.0 * Math.sin(t * (bc === failC ? 9 : 3)); }
      // repair arm reaches the menu button during the fix
      const fixing = p === 'fix'; const reach = fixing ? easeIO(seg(f2, 0.9, 1.8)) * (1 - easeIO(seg(f2, 2.9, 3.5))) : 0;
      armP.yaw = lerp(-0.2, tgtPose.yaw, reach); armP.a1 = lerp(-0.2, tgtPose.a1, reach); armP.a2 = lerp(2.0, tgtPose.a2, reach);
      N.arm_j1.rotation.y = armP.yaw; N.arm_j2.rotation.x = armP.a1; N.arm_j3.rotation.x = armP.a2;
      armP.tip = damp(armP.tip, fixing && reach > 0.9 ? 1 : 0, 10, dt); if (dm('arm_tip_m')) dm('arm_tip_m').emissiveIntensity = 1.5 + armP.tip * (4 + 3 * Math.sin(t * 30));
      // slip printed from the printer slot
      N.slip.visible = p === 'done' || (p === 'sweep2' && st.p > 0.9); const sp = p === 'done' ? easeOut(seg(f2, 0, 1.2)) : seg(st.p, 0.9, 1) * 0.3; N.slip.position.z = st.slipZ + sp * 0.12;
      dut.draw(t); board.draw(t); slip.draw(t);
      // camera: three-quarter hero of the bench with the board lower right; pointer parallax; slow push once verified
      const narrow = camera.aspect < 1; sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt);
      const push = p === 'done' ? easeIO(seg(f2, 0.3, 3)) : 0; const intro = 1 - easeIO(seg(t, 0, 2.4));
      const bx = narrow ? 0.1 : -0.45, byy = narrow ? 2.0 : 1.65, bz = narrow ? 8.0 : 3.9, tx = narrow ? 0.55 : 0.75;
      camera.position.set(bx + px * 0.3 - intro * 1.2 + push * 0.3, byy + py * 0.1 + intro * 0.6 - push * 0.08, bz - push * 0.5 + intro * 1.3 + Math.max(0, exit) * 1.6);
      camera.lookAt(tx + push * 0.12, 1.2, 0); camera.fov = (narrow ? 38 : 36) + Math.max(0, exit) * 14; camera.updateProjectionMatrix();
    },
  };
}
