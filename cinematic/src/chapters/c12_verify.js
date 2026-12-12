import * as THREE from 'three';
import { easeIO, seg, lerp, Spring, PAL, UI } from '../core/kit.js';
import { makeStage, slab } from './stage.js';
import { chips } from './ui.js';

/* 12 — Verification and recovery. This chapter runs a REAL check in the visitor's browser: a tiny
   generated "portfolio" (HTML string) is rendered into a sandboxed iframe, and three assertions are
   executed against its DOM. The first candidate has a genuine bug (the menu button has no target);
   the check fails with evidence, the illustrative "coder" applies a patch, and the same checks rerun
   and pass. A SHA-256 of the passing candidate is computed with WebCrypto as proof of what was tested. */
const V1 = `<!doctype html><html><head><title>Portfolio</title></head><body><header><h1>Vijay</h1><button id="menu">Menu</button></header><nav id="nav" hidden><a href="#work">Work</a></nav><main id="work"><article>Hexapod</article><article>Thozha</article></main><script>document.getElementById('menu').onclick=()=>{const n=document.getElementById('navigation');n.hidden=!n.hidden}<\/script></body></html>`;
const V2 = V1.replace("getElementById('navigation')", "getElementById('nav')");
const CHECKS = [
  ['page has a title', (d) => d.title === 'Portfolio'],
  ['two projects are listed', (d) => d.querySelectorAll('article').length === 2],
  ['menu button opens the navigation', (d, w) => { try { d.getElementById('menu').click(); } catch { return false; } return d.getElementById('nav').hidden === false; }],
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
export function build(ctx) {
  const S = makeStage(ctx, { fog: 0.05 }); const { scene, camera } = S;
  const st = { run: 0, r1: null, r2: null, phase: 'idle', t: 0 };
  const bench = slab(2.4, 1.35, 1400, (g, W, H, t) => {
    g.fillStyle = '#0c0e13'; g.fillRect(0, 0, W, H); UI.font(g, 28, 600, true); g.fillStyle = PAL.pri; g.fillText('VERIFIER · checks executed live in this browser', 36, 56);
    const col = (x, title, r, label) => { UI.font(g, 24, 500, true); g.fillStyle = PAL.dim; g.fillText(title, x, 120);
      if (!r) { g.fillStyle = PAL.dim; UI.font(g, 24, 400, true); g.fillText(label, x, 170); return; }
      r.res.forEach((c, i) => { UI.font(g, 26, 400, true); g.fillStyle = c.ok ? PAL.green : PAL.red; g.fillText((c.ok ? '✓ ' : '✕ ') + c.name, x, 175 + i * 52); });
      UI.font(g, 20, 400, true); g.fillStyle = r.errors.length ? PAL.red : PAL.dim; g.fillText(r.errors.length ? 'error: ' + r.errors[0].slice(0, 46) : 'no runtime errors', x, 350);
      const ok = r.res.every((c) => c.ok); UI.font(g, 30, 600, true); g.fillStyle = ok ? PAL.green : PAL.red; g.fillText(ok ? 'PASS · exit 0' : 'FAIL · exit 1', x, 410);
      UI.font(g, 18, 400, true); g.fillStyle = PAL.dim; g.fillText('sha256 ' + r.hex.slice(0, 24) + '…', x, 446); };
    col(36, 'CANDIDATE 1', st.r1, st.phase === 'idle' ? 'waiting…' : 'running…');
    col(W / 2 + 20, 'CANDIDATE 2 (after fix)', st.r2, st.r1 ? (st.phase === 'fix' ? 'applying fix…' : 'waiting…') : '');
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(W / 2, 100); g.lineTo(W / 2, 470); g.stroke();
    UI.font(g, 22, 400, true); g.fillStyle = PAL.amber; if (st.r1) { g.fillText("fix: getElementById('navigation') → getElementById('nav')", 36, 530); }
    UI.font(g, 20, 400, true); g.fillStyle = PAL.dim; g.fillText(V1.slice(270, 380).replace(/\s+/g, ' '), 36, 600);
    if (st.r2 && st.r2.res.every((c) => c.ok)) { g.fillStyle = 'rgba(115,212,170,.12)'; UI.rr(g, 36, 640, W - 72, 90, 16); g.fill(); UI.font(g, 30, 500); g.fillStyle = PAL.green; g.fillText('Verified. Result delivered with the evidence above.', 64, 698); }
  }, { depth: 0.05 });
  bench.group.position.set(0, 1.55, 0); scene.add(bench.group);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.01, 8, 200), new THREE.MeshBasicMaterial({ color: PAL.pri, toneMapped: false, transparent: true, opacity: 0.5 })); ring.position.set(0, 1.55, -0.3); scene.add(ring);
  const go = async () => { st.phase = 'run1'; st.r1 = st.r2 = null; await new Promise((r) => setTimeout(r, 900)); st.r1 = await runChecks(V1); ctx.audio.play(st.r1.res.every((c) => c.ok) ? 'success' : 'fail'); st.phase = 'fix'; await new Promise((r) => setTimeout(r, 1600)); st.r2 = await runChecks(V2); const ok = st.r2.res.every((c) => c.ok); ctx.audio.play(ok ? 'success' : 'fail'); st.phase = 'done'; ctx.live.textContent = ok ? `Retest passed. Evidence: 3/3 checks, sha256 ${st.r2.hex.slice(0, 12)}…` : 'Retest failed.'; window.__verify = { r1: st.r1, r2: st.r2 }; };
  const sx = new Spring(25, 9);
  return {
    steps: 1, scene, camera, assets: [], kRate: 1.2,
    post: { bloom: 0.55, threshold: 0.8, radius: 0.5 },
    copy: [{ title: 'It checks its own work.', text: 'Results are tested, not assumed. When a check fails, the work is corrected and tested again.', pos: 'topright', badge: 'These checks really run in your browser on a tiny sample page. Modelled on Thozha’s verifier step.' }],
    enter() { go(); chips(ctx, 'Verification', ['Run the checks again'], () => go()); },
    demo() {},
    update({ t, dt, k, pointer, exit }) {
      S.tick(t); bench.draw(t); bench.glow.intensity = 1; ring.rotation.z = t * 0.1; ring.material.color.set(st.phase === 'done' && st.r2?.res.every((c) => c.ok) ? PAL.green : st.r1 && st.phase === 'fix' ? PAL.red : PAL.pri);
      sx.t = pointer.x; const px = sx.step(dt); const narrow = camera.aspect < 1 ? 2.4 : 1;
      camera.position.set(px * 0.3 + Math.sin(t * 0.1) * 0.1, 1.7 + pointer.y * 0.1, 3.4 * narrow - Math.max(0, exit) * 1.6 + (1 - easeIO(seg(t, 0, 2))) * 1.2);
      camera.lookAt(0, 1.5, 0); camera.fov = 36 + Math.max(0, exit) * 18; camera.updateProjectionMatrix();
    },
  };
}
