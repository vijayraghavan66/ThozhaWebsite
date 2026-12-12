import { dressSet, KITS } from './dressing.js';
import * as THREE from 'three';
import { easeIO, seg, lerp, damp, Spring, PAL, UI, beam, haze } from '../core/kit.js';
import { loadSet, glbScreen, screenBasic, col } from './env_common.js';

/* 14 - More it can do. Only capabilities present in the MarkThozha source (see FEATURES.md). The Capability Gallery
   (blender/c14_gallery.py -> public/models/c14_gallery.glb): eight plinths on an arc, each a concrete column with a brass cap, a glass
   vitrine holding a small brass/ceramic emblem and a slanted brass label plate carrying the capability name and its honest status.
   The camera glides along the arc; the plinth nearest the view centre lifts its emblem and lights up. */
const CARDS = [
  ['Codex project builder', 'Builds HTML or React projects in a sandboxed workspace and serves a local preview.', 'Live builds recorded'],
  ['Reviewed memory', 'Facts you choose to keep — list, edit, export or delete them. Secrets are redacted.', 'Implemented'],
  ['Conversation history', 'Search, export and delete past text conversations. Nothing silently deleted.', 'Implemented'],
  ['Routines', 'Scheduled or triggered routines, spoken or silent — e.g. an opt-in morning briefing.', 'Implemented'],
  ['Screen understanding', 'Look at the screen or a selected region when you ask it to.', 'Region capture pending acceptance'],
  ['Plugins', 'Drop-in single-file plugins that can be switched on or off.', 'Implemented'],
  ['Keyless fallback', 'Works with Codex CLI + local Whisper + system voice when no Gemini key is set.', 'Verified on Mac'],
  ['Undo first', 'Reversible actions run at once and can be undone; only irreversible ones ask.', 'Implemented'],
];
const R = 4.4, STEP = 0.34, N = CARDS.length; const ang = (i) => (i - (N - 1) / 2) * STEP;
const isOk = (c) => /Implemented|Verified|recorded/.test(c);
export function build(ctx) {
  const scene = new THREE.Scene(); const bg = '#05060a'; scene.background = new THREE.Color(bg); scene.fog = new THREE.FogExp2(bg, 0.028);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.95;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.03, 80); const high = ctx.quality() === 'high';
  const st = { ready: false, failed: false, f: 0, idx: -1 };
  let set = null; const N_ = {}; const dm = (n) => set.mats[n + '_dyn'] || set.mats[n];
  const key = new THREE.SpotLight('#ffe2c0', 60, 10, 0.34, 0.6, 1.2); key.castShadow = false; scene.add(key, key.target);
  const fill = new THREE.PointLight('#ffd9a8', 1.6, 1.8, 2); scene.add(fill);
  scene.add(new THREE.HemisphereLight('#2a3350', '#0a0806', 0.55));
  const hz = haze(high ? 360 : 110, [11, 4.5, 11], '#ffe0b8', 0.014, 0.2, 14); hz.position.set(0, 0, -3); scene.add(hz);
  const beams = []; if (high) for (let i = 0; i < N; i++) { const b = beam('#ffe0b8', 2.15, 0.05, 0.42, 0.075); b.position.set((R - 0.3) * Math.sin(ang(i)), 3.15, -(R - 0.3) * Math.cos(ang(i))); scene.add(b); beams.push(b); }
  const labels = CARDS.map(([a, b, c], i) => glbScreen(640, 290, (g, W, H, t, hot) => {
    g.fillStyle = '#0c0f15'; g.fillRect(0, 0, W, H); g.strokeStyle = hot ? '#e8bd83' : 'rgba(232,189,131,.5)'; g.lineWidth = hot ? 6 : 3; g.strokeRect(10, 10, W - 20, H - 20);
    UI.font(g, 26, 600, true); g.fillStyle = '#e8bd83'; g.fillText(String(i + 1).padStart(2, '0') + ' / 08', 32, 54);
    UI.font(g, 56, 600); g.fillStyle = '#f6f7fb'; UI.wrap(g, a, 32, 122, W - 64, 60, 2);
    const ok = isOk(c); const cy = H - 54; g.fillStyle = ok ? 'rgba(115,212,170,.16)' : 'rgba(232,189,131,.18)'; UI.rr(g, 28, cy - 38, W - 56, 62, 31); g.fill();
    g.fillStyle = ok ? '#73d4aa' : '#f0b45e'; g.beginPath(); g.arc(60, cy - 7, 11, 0, 7); g.fill(); UI.font(g, c.length > 26 ? 27 : 31, 600, true); g.fillStyle = ok ? '#8be8c0' : '#f6c27a'; g.fillText(c, 86, cy + 4); }));
  loadSet('c14_gallery', { gain: 2.2, env: 1.0 }).then((s) => {
    set = s; Object.assign(N_, s.nodes); scene.add(s.root); dressSet(scene, ctx, s.root, KITS.gallery);
    for (let i = 0; i < N; i++) {
      labels[i].force(0, false); N_['label_' + i].material = screenBasic(labels[i].tex, 0.95);
      const v = N_['vit_' + i]; v.material = new THREE.MeshPhysicalMaterial({ color: '#cfe0ff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 2.2, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.03 }); v.renderOrder = 2;
      const led = dm('led_m' + i); if (led) { led.emissive.set(isOk(CARDS[i][2]) ? '#46e6a0' : '#ffb04a'); led.emissiveIntensity = 1.2; }
      N_['emb_' + i].traverse((o) => { if (o.isMesh) o.castShadow = false; }); N_['emb_' + i].userData.y0 = N_['emb_' + i].position.y;
    }
    st.ready = true;
  }).catch((e) => { console.warn('c14 set failed', e); st.failed = true; });
  const sx = new Spring(18, 8), sy = new Spring(18, 8); const lift = new Array(N).fill(0); const copyRef = [{ title: 'And a lot more, already in the code.', text: 'Every capability shown here exists in Thozha’s source today, with its honest status.', pos: 'left' }, { title: 'Built to be trusted.', text: 'Memory you review, history you control, and actions you can undo.', pos: 'left' }];
  const setCap = (i) => { // the caption follows the plinth in view so its description and status stay readable (DOM text, not canvas)
    const [a, b, c] = CARDS[i]; const T = document.getElementById('title'), X = document.getElementById('text'), B = document.getElementById('badge'); if (!T || !X) return;
    T.textContent = a; X.textContent = b; if (B) { B.hidden = false; B.textContent = c; } ctx.live.textContent = `${a}. ${b} Status: ${c}.`; };
  return {
    steps: 2, goals: [0.3, 1], scene, camera, assets: ['c14_gallery'], kRate: 0.7,
    post: { grade: { sh: [0.94, 0.98, 1.05], hi: [1.03, 1.0, 0.97], sat: 0.9, haze: [0.25, 0.3, 0.4] }, bloom: 0.25, threshold: 0.94, radius: 0.35 },
    isReady: () => st.ready || st.failed, copy: copyRef,
    enter({ fromEnd } = {}) { ctx.ui.replaceChildren(); st.idx = -1; st.t0 = null; st.fromEnd = !!fromEnd; },
    update({ t: tAbs, dt, step, pointer, exit }) {
      hz.userData.tick(tAbs);
      if (!st.ready) { camera.position.set(0, 1.5, 1.2); camera.lookAt(0, 1.1, -4.4); return; }
      const GOALS = [0.3, 1]; if (st.t0 == null) { st.t0 = tAbs; st.kq = st.fromEnd ? 1 : 0; }
      const t = tAbs - st.t0, goal = GOALS[Math.min(step ?? 0, 1)]; st.kq = ctx.reduced ? goal : damp(st.kq, goal, 0.7, dt); const k = st.kq;
      const narrow = camera.aspect < 1; const tour = seg(k, 0.32, 1); const ptr = THREE.MathUtils.clamp(pointer.x, -1, 1) * 0.9;
      const fTarget = THREE.MathUtils.clamp(lerp(0, N - 1, easeIO(tour)) + (tour > 0.05 ? ptr : 0), 0, N - 1); st.f = damp(st.f, fTarget, 3.2, dt);
      const foc = easeIO(seg(k, 0.2, 0.5)); const idx = Math.round(st.f);
      if (foc > 0.6 && idx !== st.idx) { st.idx = idx; setCap(idx); ctx.audio.play('tick'); }
      for (let i = 0; i < N; i++) { const d = Math.abs(st.f - i); const want = foc * Math.max(0, 1 - d / 0.8); lift[i] = damp(lift[i], want, 6, dt); const e = N_['emb_' + i]; e.rotation.y = t * (0.4 + 0.3 * lift[i]) + i; e.position.y = e.userData.y0 + Math.sin(t * 1.3 + i) * 0.012 + lift[i] * 0.04; e.scale.setScalar(1 + lift[i] * 0.12);
        const led = dm('led_m' + i); if (led) led.emissiveIntensity = 0.7 + lift[i] * 2.2; if (high && beams[i]) beams[i].material.uniforms.uO.value = 0.04 + lift[i] * 0.09;
        if (labels[i].hot !== (lift[i] > 0.5)) { labels[i].hot = lift[i] > 0.5; labels[i].force(t, labels[i].hot); } }
      // lights follow the plinth in view
      const fc = lerp((N - 1) / 2, st.f, foc); const th = ang(0) + (fc / (N - 1)) * (ang(N - 1) - ang(0)); const P = new THREE.Vector3(R * Math.sin(th), 0, -R * Math.cos(th));
      const Pf = new THREE.Vector3(R * Math.sin(ang(0) + (st.f / (N - 1)) * (ang(N - 1) - ang(0))), 0, -R * Math.cos(ang(0) + (st.f / (N - 1)) * (ang(N - 1) - ang(0)))); key.position.set(Pf.x * 0.86, 3.4, Pf.z * 0.86 + 0.1); key.target.position.set(Pf.x, 1.1, Pf.z); key.intensity = 18 + 40 * foc; fill.position.set(Pf.x * 0.92, 1.25, Pf.z * 0.92 + 0.15);
      // camera: wide establishing view from the centre of the arc, then a glide toward the plinth in view
      sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt); const intro = 1 - easeIO(seg(t, 0, 2.4));
      const dir = new THREE.Vector3(Math.sin(th), 0, -Math.cos(th)); const back = narrow ? 1.6 : 0;
      const pos = new THREE.Vector3(0, 1.5, 1.0 + back).addScaledVector(dir, lerp(-0.2, narrow ? 1.9 : 2.25, foc));
      pos.x += px * 0.25; pos.y += py * 0.08 + intro * 0.5; pos.z += intro * 1.2 + Math.max(0, exit) * 1.5;
      const look = P.clone().multiplyScalar(lerp(0.9, 1.0, foc)); look.y = lerp(1.15, 1.0, foc);
      camera.position.copy(pos); camera.lookAt(look); camera.fov = (narrow ? 42 : lerp(40, 33, foc)) + Math.max(0, exit) * 12; camera.updateProjectionMatrix();
    },
  };
}
