import * as THREE from 'three';
import { ease, easeIO, seg, lerp, Spring, PAL, UI, glowSprite } from '../core/kit.js';
import { makeStage, slab, conduit } from './stage.js';

/* 06 — Understanding, planning, response
   The packet from the task engine lands on a drafting table of dark glass. Six machined plates rise out
   of the table one after another, each engraved with a public task-plan field (the same fields the real
   task store records: objective, context, steps, tools, dependencies, verification). Light runs between
   plates in dependency order. Nothing here claims to show private chain-of-thought. */
const FIELDS = [
  ['OBJECTIVE', 'Build a personal portfolio website', 'From the spoken request.'],
  ['CONTEXT', 'Name, projects, preferred style', 'Reviewed memory + this conversation.'],
  ['PLAN', '1 Research layouts  2 Write site  3 Verify', 'Short public steps, saved every round.'],
  ['TOOLS', 'web_search · write_file · dev_agent', 'Only tools allowed for this agent.'],
  ['DEPENDENCIES', 'coder waits for researcher', 'depends_on links between child tasks.'],
  ['VERIFICATION', 'Build passes · preview returns 200', 'Results are checked, not assumed.'],
];
export function build(ctx) {
  const S = makeStage(ctx, { fog: 0.05 }); const { scene, camera } = S;
  const table = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 2.6), new THREE.MeshPhysicalMaterial({ color: '#0b0e14', metalness: 0.3, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 0.25 }));
  // previously a mirror-gloss top turned every plate point light into a blown specular blob
  table.position.set(0, 0.9, 0); table.receiveShadow = true; scene.add(table);
  const tableEdge = new THREE.Mesh(new THREE.BoxGeometry(5.22, 0.006, 2.62), new THREE.MeshBasicMaterial({ color: PAL.pri, toneMapped: false })); tableEdge.position.set(0, 0.86, 0); scene.add(tableEdge);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.86, 2.0), new THREE.MeshStandardMaterial({ color: '#0d0f13', metalness: 0.8, roughness: 0.5 })); legs.position.set(0, 0.43, 0); scene.add(legs);
  const plates = FIELDS.map((f, i) => {
    const p = slab(1.25, 0.62, 720, (g, W, H, t, a) => {
      g.fillStyle = '#0e1117'; g.fillRect(0, 0, W, H); g.globalAlpha = a; UI.font(g, 26, 600, true); g.fillStyle = i === 5 ? PAL.green : PAL.pri; g.fillText(String(i + 1).padStart(2, '0') + '  ' + f[0], 34, 58);
      UI.font(g, 36, 400); g.fillStyle = PAL.white; UI.wrap(g, f[1], 34, 130, W - 68, 46, 3); UI.font(g, 22, 400); g.fillStyle = PAL.dim; g.fillText(f[2], 34, H - 34); g.globalAlpha = 1;
    }, { depth: 0.05 });
    const col = i % 3, row = Math.floor(i / 3); p.home = new THREE.Vector3((col - 1) * 1.55, 1.42 + (1 - row) * 0.0, -0.45 + row * 0.95); p.group.rotation.x = -0.35; scene.add(p.group); return p;
  });
  const links = []; for (let i = 0; i < 5; i++) { const a = plates[i].home, b = plates[i + 1].home; const c = conduit(new THREE.CatmullRomCurve3([a.clone().setY(0.95), a.clone().lerp(b, 0.5).setY(1.05), b.clone().setY(0.95)]), PAL.pri, 0.006, 60); scene.add(c); links.push(c); }
  const sx = new Spring(25, 9), sy = new Spring(25, 9);
  let shown = -1;
  return {
    steps: 3, goals: [0.35, 0.75, 1], scene, camera, assets: [], kRate: 1.2,
    post: { bloom: 0.35, threshold: 0.88, radius: 0.4 },
    copy: [
      { title: 'A request becomes a plan.', text: 'Work is written down as a task with an objective, the context it may use and short public steps.', pos: 'left' },
      { title: 'Tools and dependencies, decided up front.', text: 'Each agent may only use the tools allowed for its role. Steps that depend on others wait for them.', pos: 'left' },
      { title: 'And how success will be checked.', text: 'A conversation simply gets a spoken answer. Work moves on to execution — and to verification.', pos: 'left', badge: 'Public task fields only. Thozha never displays private model reasoning.' },
    ],
    update({ t, dt, k, pointer, exit }) {
      S.tick(t); links.forEach((c, i) => { c.userData.U.uT.value = t; c.userData.U.uOn.value = seg(k * 6, i + 1, i + 1.6) * 1.2; });
      const n = k * 6;
      plates.forEach((p, i) => {
        const a = easeIO(seg(n, i, i + 1)); const hover = Math.max(0, 1 - p.home.distanceTo(new THREE.Vector3(pointer.x * 3, 1.4, -pointer.y * 1.2)) / 0.9);
        p.group.position.copy(p.home); p.group.position.y = lerp(0.6, p.home.y, a) + hover * 0.08 + Math.sin(t * 0.8 + i) * 0.01; p.group.rotation.x = -0.35 - hover * 0.12;
        p.group.visible = a > 0.001; p.draw(t, a); p.glow.intensity = a * 0.12;
      });
      const cur = Math.min(5, Math.floor(n)); if (cur !== shown) { shown = cur; ctx.audio.play('tick'); }
      sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt);
      const narrow = camera.aspect < 1 ? 2.1 : 1;
      // subject sits in the right two-thirds so the left copy column never overlaps a plate
      const off = camera.aspect < 1 ? 0 : -0.75;
      camera.position.set(px * 0.25 + lerp(-0.6, 0.2, easeIO(k)) + off, 3.0 + py * 0.15, (4.4 + 0.5 * (1 - k)) * narrow - Math.max(0, exit) * 2);
      camera.lookAt(lerp(-0.2, 0.2, k) + off, 1.25, 0); camera.fov = 38 + Math.max(0, exit) * 18; camera.updateProjectionMatrix();
    },
  };
}
