import * as THREE from 'three';
import { easeIO, seg, lerp, Spring, PAL, UI } from '../core/kit.js';
import { makeStage, slab } from './stage.js';

/* 14 — More it can do. Only capabilities present in the MarkThozha source (see FEATURES.md). A slow
   arc of physical cards in a gallery; each card is a capability with its honest status. The card
   nearest the pointer leans toward the visitor on a spring (physical response, not rotation). */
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
export function build(ctx) {
  const S = makeStage(ctx, { fog: 0.05 }); const { scene, camera } = S;
  const cards = CARDS.map(([a, b, c], i) => {
    const s = slab(0.9, 1.15, 600, (g, W, H) => { g.fillStyle = '#0e1117'; g.fillRect(0, 0, W, H); UI.font(g, 20, 500, true); g.fillStyle = PAL.dim; g.fillText(String(i + 1).padStart(2, '0'), 30, 50);
      UI.font(g, 44, 300); g.fillStyle = PAL.white; UI.wrap(g, a, 30, 140, W - 60, 52, 2); UI.font(g, 26, 400); g.fillStyle = PAL.text; UI.wrap(g, b, 30, 300, W - 60, 36, 6);
      const ok = /Implemented|Verified|recorded/.test(c); g.fillStyle = ok ? 'rgba(115,212,170,.14)' : 'rgba(232,189,131,.14)'; UI.rr(g, 30, H - 92, W - 60, 56, 28); g.fill(); UI.font(g, 20, 500, true); g.fillStyle = ok ? PAL.green : PAL.amber; g.fillText(c, 52, H - 56); }, { depth: 0.03 });
    s.draw(0); s.surf.draw = () => {}; const ang = (i - (CARDS.length - 1) / 2) * 0.32; s.a = ang; s.group.position.set(Math.sin(ang) * 5, 1.4, -Math.cos(ang) * 5 + 4.4); s.group.rotation.y = -ang; scene.add(s.group); s.spring = new Spring(90, 10); return s; });
  const sx = new Spring(20, 8);
  return {
    steps: 2, goals: [0.3, 1], scene, camera, assets: [], kRate: 0.8,
    post: { bloom: 0.5, threshold: 0.85, radius: 0.5 },
    copy: [
      { title: 'And a lot more, already in the code.', text: 'Every capability shown here exists in Thozha’s source today, with its honest status.', pos: 'top' },
      { title: 'Built to be trusted.', text: 'Memory you review, history you control, and actions you can undo.', pos: 'top' },
    ],
    enter() { ctx.ui.replaceChildren(); },
    update({ t, dt, k, pointer, exit }) {
      S.tick(t); const pan = lerp(-0.9, 0.9, easeIO(k));
      cards.forEach((c) => { const d = Math.abs(c.a - (pan + pointer.x * 0.5)); c.spring.t = Math.max(0, 1 - d / 0.35); const v = c.spring.step(dt);
        c.group.position.set(Math.sin(c.a) * (5 - v * 0.5), 1.4 + v * 0.06, -Math.cos(c.a) * (5 - v * 0.5) + 4.4); c.group.rotation.set(-v * 0.08, -c.a, 0); c.glow.intensity = 0.2 + v; });
      sx.t = pointer.y; const narrow = camera.aspect < 1 ? 1.6 : 1;
      camera.position.set(0, 1.55 + sx.step(dt) * 0.1, 4.4 + 0.2 * narrow - Math.max(0, exit) * 2); camera.lookAt(Math.sin(pan) * 5, 1.4, -Math.cos(pan) * 5 + 4.4); camera.fov = (38 + Math.max(0, exit) * 18) * (narrow > 1 ? 1.4 : 1); camera.updateProjectionMatrix();
    },
  };
}
