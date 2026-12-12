import { dressSet, KITS } from './dressing.js';
import * as THREE from 'three';
import { ease, easeIO, seg, lerp, clamp01, Spring, PAL, UI, haze } from '../core/kit.js';
import { loadSet, bindScreen, preload } from './env_c567.js';

/* 06 — Understanding, planning, response
   The planning room (modelled in Blender: blender/c567/c06_set.py): a steel + walnut light-table with a frosted
   lightbox top, drafting lamp and desk props, a pin-board wall of pinned sheets, shelving and a plan chest.
   Physical paper cards are laid out on the table: the OBJECTIVE card deals out CONTEXT and then three sub-step
   cards in order; each step card then fills in its public task fields (tools, what it waits for, how it is
   checked) - the same fields the real task store records. Nothing here claims to show private chain-of-thought. */
const CW = 1.5, CH = 0.94, TY = 0.93 + 0.012;
const CARDS = [
  { label: 'OBJECTIVE', accent: '#b8690b', main: 'Build a personal portfolio website', sub: 'From the spoken request.' },
  { label: 'CONTEXT', accent: '#3a52c4', main: 'Name, projects, preferred style', sub: 'Reviewed memory + this conversation.' },
  { label: 'STEP 1 · RESEARCH', accent: '#3a52c4', main: 'Research layouts', rows: [['TOOLS', 'web_search'], ['WAITS FOR', 'nothing: starts first'], ['CHECK', 'sources are cited']] },
  { label: 'STEP 2 · CODE', accent: '#3a52c4', main: 'Write the site', rows: [['TOOLS', 'write_file · dev_agent'], ['WAITS FOR', 'step 1 (depends_on)'], ['CHECK', 'files written to workspace']] },
  { label: 'STEP 3 · VERIFY', accent: '#17805a', main: 'Verify the result', rows: [['TOOLS', 'run build · fetch preview'], ['WAITS FOR', 'step 2 (depends_on)'], ['CHECK', 'build passes · preview 200']], stamp: true },
];
function drawCard(g, W, H, c, rv) {
  g.fillStyle = '#eee8d6'; g.fillRect(0, 0, W, H);
  const v = g.createLinearGradient(0, 0, W, H); v.addColorStop(0, 'rgba(255,255,255,.35)'); v.addColorStop(1, 'rgba(120,100,60,.12)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  g.fillStyle = c.accent; g.fillRect(0, 0, W, 30);
  g.strokeStyle = 'rgba(70,58,34,.25)'; g.lineWidth = 3; g.strokeRect(16, 44, W - 32, H - 60);
  UI.font(g, 38, 700, true); g.fillStyle = c.accent; g.fillText(c.label, 54, 108);
  UI.font(g, c.rows ? 88 : 84, 700); g.fillStyle = '#15130e'; UI.wrap(g, c.main, 54, c.rows ? 212 : 220, W - 108, c.rows ? 96 : 94, 3);
  if (c.sub) { UI.font(g, 42, 400); g.fillStyle = '#4b4639'; UI.wrap(g, c.sub, 54, H - 78, W - 108, 52, 2); }
  if (c.rows) c.rows.forEach((r, i) => {
    const a = clamp01(i < 2 ? rv : rv - 1), y = 346 + i * 96; if (a <= 0) return; g.globalAlpha = a;
    g.fillStyle = 'rgba(70,58,34,.22)'; g.fillRect(54, y - 56, W - 108, 2);
    UI.font(g, 29, 700, true); g.fillStyle = '#6d6554'; g.fillText(r[0], 54, y); UI.font(g, 47, 600); g.fillStyle = i === 2 && c.stamp ? '#0f6a47' : '#15130e'; g.fillText(r[1], 318, y + 2); g.globalAlpha = 1;
  });
  if (c.stamp && rv > 2) { const a = clamp01(rv - 2); g.save(); g.globalAlpha = a; g.translate(W - 130, 128); g.rotate(-0.14); g.strokeStyle = '#17805a'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 72, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.stroke(); g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(-26, 4); g.lineTo(-6, 26); g.lineTo(30, -22); g.stroke(); g.restore(); }
}
function lightboxDraw(g, W, H, t) {
  g.fillStyle = '#c7d3f2'; g.fillRect(0, 0, W, H);
  const r = g.createRadialGradient(W / 2, H / 2, H * 0.1, W / 2, H / 2, W * 0.62); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(60,80,140,.55)'); g.fillStyle = r; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(40,60,110,.16)'; g.lineWidth = 1; for (let x = 0; x <= W; x += W / 96) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y <= H; y += W / 96) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.strokeStyle = 'rgba(40,60,110,.3)'; g.lineWidth = 2; for (let x = 0; x <= W; x += W / 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y <= H; y += W / 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
}
function shadowTex() { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.filter = 'blur(10px)'; g.fillStyle = '#000'; g.fillRect(24, 24, 80, 80); const t = new THREE.CanvasTexture(c); return t; }
export function build(ctx) {
  preload(['c06_set']);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070b'); scene.fog = new THREE.FogExp2('#05070b', 0.035);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 80);
  const hq = ctx.quality() === 'high';
  const mk = (type, ...a) => type; // (kept for readability)
  const pend = new THREE.SpotLight('#ffd2a0', 9, 9, 1.0, 0.95, 1.5); pend.position.set(0, 3.2, 0.3); pend.target.position.set(0, 0.93, 0.05); scene.add(pend, pend.target);
  const lamp = new THREE.SpotLight('#ffb36b', 9, 6, 0.55, 0.85, 1.6); lamp.position.set(-1.0, 1.68, -0.48); lamp.target.position.set(-0.4, 0.93, 0.1); scene.add(lamp, lamp.target);
  const wash = new THREE.SpotLight('#ffcf94', 30, 8, 0.8, 0.9, 1.5); wash.position.set(0.2, 3.35, -3.4); wash.target.position.set(0.2, 2.1, -4.1); scene.add(wash, wash.target);
  const rim = new THREE.SpotLight('#8fa6ff', 14, 14, 0.6, 0.9, 1.4); rim.position.set(4.5, 3.4, 3.2); rim.target.position.set(0, 0.9, 0); scene.add(rim, rim.target);
  const under = new THREE.PointLight('#bcd0ff', 2, 4, 1.8); under.position.set(0, 1.2, 0); scene.add(under);
  scene.add(new THREE.HemisphereLight('#26304a', '#0a0806', 0.5));
  const hz = { userData: { tick() {} } };
  const S = { ready: false, box: null, bulbs: [] };
  loadSet('c06_set', { clone: ['lamp_bulb', 'wall_strip', 'pend_strip_', 'lightbox'] }).then((set) => {
    scene.add(set.root); dressSet(scene, ctx, set.root, KITS.plan); S.box = bindScreen(set.get('lightbox'), 1024, (5.2 - 0.4) / (2.8 - 0.4), lightboxDraw, 0.5);
    S.bulbs = [set.get('lamp_bulb'), set.get('wall_strip'), set.get('pend_strip_0'), set.get('pend_strip_1')]; S.ready = true;
  });
  // ---- cards
  const shTex = shadowTex();
  const cards = CARDS.map((spec, i) => {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 642; const g = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.MeshLambertMaterial({ map: tex, color: '#d8d3c2' })); top.rotation.x = -Math.PI / 2; top.position.y = 0.0062;
    const body = new THREE.Mesh(new THREE.BoxGeometry(CW, 0.012, CH), new THREE.MeshLambertMaterial({ color: '#d9d2bd' }));
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(CW * 1.16, CH * 1.2), new THREE.MeshBasicMaterial({ map: shTex, color: '#000', transparent: true, opacity: 0.5, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.renderOrder = 1;
    const grp = new THREE.Group(); grp.add(body, top); const root = new THREE.Group(); root.add(grp); scene.add(root, sh);
    return { spec, cv, g, tex, top, grp, root, sh, rv: -1, lift: new Spring(60, 9), hov: 0, pos: new THREE.Vector3(), yaw: 0, sc: 1, vis: false, rot: (((i * 7919) % 13) - 6) * 0.004 };
  });
  const redraw = (c, rv) => { if (Math.abs(rv - c.rv) < 0.015) return; c.rv = rv; drawCard(c.g, 1024, 642, c.spec, rv); c.tex.needsUpdate = true; };
  const arrows = [0, 1].map(() => { const sh = new THREE.Shape(); sh.moveTo(0, -0.07); sh.lineTo(0.12, 0); sh.lineTo(0, 0.07); sh.lineTo(0.025, 0); sh.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.pri).multiplyScalar(1.2), toneMapped: false, transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; });
  // slots (desktop 3+2 grid, portrait stacks)
  const slots = (portrait) => portrait
    ? [[0, -1.5], [0, -0.45], [0, 0.6], [0, 1.65], [0, 2.7]]  // single column read downwards
    : [[-1.6, -0.52], [0, -0.52], [-1.6, 0.52], [0, 0.52], [1.6, 0.52]];
  const vStart = new THREE.Vector3(-0.1, 0, 0.0), tmp = new THREE.Vector3(), tmpO = new THREE.Vector3();
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TY), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  const sx = new Spring(25, 9), sy = new Spring(25, 9); let lastLand = 0, aspectPrev = 0;
  return {
    steps: 3, goals: [0.35, 0.75, 1], scene, camera, assets: [], kRate: 1.0,
    post: { grade: { sh: [0.95, 0.97, 1.02], hi: [1.08, 1.0, 0.88], sat: 0.9, haze: [0.4, 0.3, 0.2] }, bloom: 0.12, threshold: 1.0, radius: 0.3 },
    isReady: () => S.ready,
    copy: [
      { title: 'A request becomes a plan.', text: 'Work is written down as a task with an objective, the context it may use and short public steps.', pos: 'left' },
      { title: 'Tools and dependencies, decided up front.', text: 'Each agent may only use the tools allowed for its role. Steps that depend on others wait for them.', pos: 'left' },
      { title: 'And how success will be checked.', text: 'A conversation simply gets a spoken answer. Work moves on to execution — and to verification.', pos: 'left', badge: 'Public task fields only. Thozha never displays private model reasoning.' },
    ],
    update({ t, dt, k, pointer, exit }) {
      hz.userData.tick(t); const portrait = camera.aspect < 1; const sl = slots(portrait);
      // timeline
      const objIn = ease(seg(k, 0, 0.1)), objGo = easeIO(seg(k, 0.14, 0.3)), ctxGo = easeIO(seg(k, 0.14, 0.3));
      const deal = [0, 1, 2].map((i) => easeIO(seg(k, 0.3 + i * 0.1, 0.44 + i * 0.1)));
      const place = (c, i, from, to, f, arc = 0.12, spin = 0) => { c.pos.set(lerp(from[0], to[0], f), 0, lerp(from[1], to[1], f)); c.lift0 = Math.sin(f * Math.PI) * arc; c.yaw = spin * (1 - f); };
      const home = sl[0], mid = portrait ? [0, 0.2] : [-0.15, -0.05];
      const [oc, cc, s1, s2, s3] = cards;
      place(oc, 0, mid, home, objGo, 0.1, 0); oc.sc = lerp(1.14, 1, objGo); oc.vis = k > 0.002; oc.lift0 = (1 - objIn) * 0.7 + (oc.lift0 || 0);
      place(cc, 1, mid, sl[1], ctxGo, 0.08, 0.35); cc.vis = k > 0.14; cc.sc = 1;
      [s1, s2, s3].forEach((c, i) => { place(c, 2 + i, home, sl[2 + i], deal[i], 0.2, -0.5 + i * 0.3); c.vis = k > 0.3 + i * 0.1; c.sc = lerp(0.9, 1, deal[i]); });
      // pointer on the table plane for hover physics
      ndc.set(pointer.x, pointer.y); ray.setFromCamera(ndc, camera); const hv = ray.ray.intersectPlane(plane, hit);
      cards.forEach((c, i) => {
        const rv = c.spec.rows ? 3 * seg(k, 0.62 + (i - 2) * 0.07, 0.8 + (i - 2) * 0.07) : 0; redraw(c, c.spec.rows ? Math.round(rv * 50) / 50 : 0);
        const d = hv ? Math.hypot(hv.x - c.pos.x, hv.z - c.pos.z) : 9; c.lift.t = Math.max(0, 1 - d / 1.1); const L = c.lift.step(dt);
        c.root.visible = c.sh.visible = c.vis;
        c.root.position.set(c.pos.x, TY + (c.lift0 || 0) + L * 0.06, c.pos.z); c.root.rotation.set(0, c.yaw + c.rot, 0); c.grp.rotation.set(-L * 0.05 * ((hv ? hv.z - c.pos.z : 0) > 0 ? 1 : -1) * 0.8, 0, 0); c.root.scale.setScalar(c.sc);
        c.sh.position.set(c.pos.x + 0.03 + (c.lift0 || 0) * 0.3, 0.9405, c.pos.z + 0.05 + (c.lift0 || 0) * 0.3); c.sh.rotation.z = c.yaw + c.rot; c.sh.scale.setScalar(c.sc * (1 + (c.lift0 || 0) * 0.5)); c.sh.material.opacity = 0.5 * (1 - Math.min(1, (c.lift0 || 0) * 3) * 0.6);
        if (i >= 2 && deal[i - 2] >= 1 && deal[i - 2] > 0.999 && c.landed !== true) { c.landed = true; ctx.audio.play('tick'); } if (i >= 2 && deal[i - 2] < 0.5) c.landed = false;
      });
      arrows.forEach((a, i) => { const f = seg(k, 0.66 + i * 0.05, 0.76 + i * 0.05); a.material.opacity = f * 0.9; a.position.set(sl[2 + i][0] + CW / 2 + 0.035, TY + 0.008, sl[2 + i][1]); a.scale.setScalar(portrait ? 0.001 : 1); a.visible = !portrait; });
      if (S.ready) { S.box.draw(t); S.bulbs.forEach((b, i) => (b.material.emissiveIntensity = (i === 0 ? 3.4 : 2.4) + Math.sin(t * 0.7 + i) * 0.08)); }
      // camera: close on the objective/context, travels along the dealt row, then eases back to the whole table
      sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt);
      const a = easeIO(seg(k, 0.3, 0.62)), b = easeIO(seg(k, 0.82, 1.0));
      const b0 = easeIO(seg(k, 0.82, 1.0)); let fx, fz, dist, pitch;
      if (portrait) { fx = 0; fz = lerp(lerp(-1.0, 0.3, a), 0.55, b); dist = lerp(lerp(3.6, 4.0, a), 6.8, b); pitch = lerp(66, 62, b); }
      else { fx = lerp(lerp(-1.05, 0.55, a), 0.0, b); fz = lerp(lerp(-0.25, 0.4, a), -0.9, b); dist = lerp(lerp(5.2, 5.2, a), 7.6, b); pitch = lerp(lerp(50, 47, a), 31, b); }
      const pr = pitch * Math.PI / 180, fy = TY + (portrait ? 0 : 0.85 * b0), fly = 1 - easeIO(seg(t, 0, 1.8));
      camera.position.set(fx + px * 0.35, fy + Math.sin(pr) * dist + fly * 0.5 + py * 0.15, fz + Math.cos(pr) * dist + fly * 0.8 - Math.max(0, exit) * 2);
      camera.lookAt(fx, fy, fz);
      camera.fov = (portrait ? 46 : 34) + Math.max(0, exit) * 18;
      if (!portrait) { const W = 1000 * camera.aspect; camera.setViewOffset(W, 1000, -W * 0.10, 40, W, 1000); } else { const W = 1000 * camera.aspect; camera.setViewOffset(W, 1000, 0, 130, W, 1000); }
      camera.updateProjectionMatrix();
    },
  };
}
