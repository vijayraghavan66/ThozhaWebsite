import * as THREE from 'three';
import { ease, easeIO, seg, lerp, Spring, PAL, glowSprite, haze } from '../core/kit.js';
import { makeLaptopModel } from './lab.js';
import { makeHud } from './hud.js';
import { instanceGLB } from '../core/assets.js';
import { conduit } from './stage.js';

/* 15 — Finale. Everything returns: the laptop (computer), the brain (intelligence), the phone (companion)
   orbit a centre of light. Light conduits connect them into one system; then the camera rises and the
   connection lines resolve into the THOZHA light-field again (the title's particle language) above the
   real objects — a bookend. Sound resolves with the "close" cue. */
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020306'); scene.fog = new THREE.FogExp2('#020306', 0.06);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.03, 120);
  const hud = makeHud(); const objs = {};
  makeLaptopModel(hud).then((l) => { l.setOpen(1); l.group.scale.setScalar(4); l.group.position.set(0, 0, 0); scene.add(l.group); objs.lap = l; });
  instanceGLB('brain').then(({ scene: b }) => { const box = new THREE.Box3().setFromObject(b), s = 0.9 / Math.max(...box.getSize(new THREE.Vector3()).toArray()); b.scale.setScalar(s); const c = new THREE.Box3().setFromObject(b).getCenter(new THREE.Vector3()); const g = new THREE.Group(); b.position.sub(c); g.add(b); b.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshPhysicalMaterial({ color: '#2a2f45', roughness: 0.35, metalness: 0.1, clearcoat: 1, sheen: 1, sheenColor: new THREE.Color('#92aaff'), emissive: '#1b2350', emissiveIntensity: 0.6 }); }); g.position.set(-1.7, 1.4, -0.4); scene.add(g); objs.brain = g; });
  instanceGLB('phone').then(({ scene: r }) => { let ph = null; r.traverse((o) => { if (o.name === 'Phone') ph = o; }); r.traverse((o) => { if (o.isMesh) { let p = o, inside = false; while (p) { if (p === ph) inside = true; p = p.parent; } o.visible = inside; } }); r.updateMatrixWorld(true); const box = new THREE.Box3(); ph.traverse((o) => { if (o.isMesh) box.expandByObject(o); }); const s = 0.55 / Math.max(...box.getSize(new THREE.Vector3()).toArray()); const g = new THREE.Group(); r.position.sub(box.getCenter(new THREE.Vector3())); const h = new THREE.Group(); h.add(r); h.scale.setScalar(s); g.add(h); g.position.set(1.7, 1.2, -0.2); scene.add(g); objs.phone = g; });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 64), new THREE.MeshPhysicalMaterial({ color: '#05060a', roughness: 0.45, metalness: 0.3, clearcoat: 0.25 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const key = new THREE.SpotLight('#dfe6ff', 16, 20, 0.6, 0.9, 1.4); key.position.set(0, 6, 3); scene.add(key, key.target);
  const rim = new THREE.SpotLight('#92aaff', 50, 20, 0.7, 0.8, 1.4); rim.position.set(0, 3, -5); scene.add(rim, rim.target);
  const core = glowSprite('#cfd9ff', 0.45, 0.45); core.position.set(0, 1.6, 0.2); scene.add(core);
  const links = [[new THREE.Vector3(-1.7, 1.4, -0.4)], [new THREE.Vector3(1.7, 1.2, -0.2)], [new THREE.Vector3(0, 0.8, 0)]].map(([p], i) => { const c = conduit(new THREE.CatmullRomCurve3([p, p.clone().lerp(new THREE.Vector3(0, 1.6, 0.2), 0.5).add(new THREE.Vector3(0, 0.4, 0.3)), new THREE.Vector3(0, 1.6, 0.2)]), [PAL.pri, PAL.amber, PAL.green][i], 0.01, 80); scene.add(c); return c; });
  const hz = haze(ctx.quality() === 'high' ? 600 : 200, [12, 6, 10], '#a9b8ff', 0.02, 0.3, 21); scene.add(hz);
  // title particles return (lightweight version of chapter 1's field)
  const N = 14000, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  const c2 = document.createElement('canvas'); c2.width = 1200; c2.height = 300; const g2 = c2.getContext('2d'); g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.font = "200 240px 'Hanken Grotesk Variable', sans-serif"; if ('letterSpacing' in g2) g2.letterSpacing = '30px'; g2.fillText('THOZHA', 600, 160);
  const d = g2.getImageData(0, 0, 1200, 300).data, cand = []; for (let y = 0; y < 300; y += 2) for (let x = 0; x < 1200; x += 2) if (d[(y * 1200 + x) * 4] > 128) cand.push([x, y]);
  for (let i = 0; i < N; i++) { const p = cand[(Math.random() * cand.length) | 0] || [600, 150]; pos.set([(p[0] / 1200 - 0.5) * 5.2, 3.6 - (p[1] / 300 - 0.5) * 1.3, -1.2 + (Math.random() - 0.5) * 0.08], i * 3); seed[i] = Math.random(); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('aS', new THREE.BufferAttribute(seed, 1));
  const pU = { uT: { value: 0 }, uF: { value: 0 }, uPx: { value: 1 } };
  const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uT,uF,uPx; attribute float aS; varying float vA; void main(){ vec3 p=position; vec3 src=vec3(0.,1.6,.2); float f=smoothstep(aS*.5,aS*.5+.5,uF); p=mix(src+vec3(sin(aS*90.),cos(aS*70.),sin(aS*50.))*.2,p,f); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(1.4+aS*2.)*uPx*(8./-mv.z); vA=f*(.6+.4*sin(uT*2.+aS*40.)); }',
    fragmentShader: 'varying float vA; void main(){ float a=smoothstep(.5,0.,length(gl_PointCoord-.5)); a*=a; gl_FragColor=vec4(vec3(.7,.78,1.)*a*vA,a*vA); }' }));
  pts.frustumCulled = false; scene.add(pts);
  const sx = new Spring(20, 8), sy = new Spring(20, 8); let closed = false;
  return {
    steps: 2, goals: [0.4, 1], scene, camera, assets: ['laptop', 'brain', 'phone'], kRate: 0.9,
    post: { bloom: 0.5, threshold: 0.8, radius: 0.5 },
    isReady: () => !!objs.lap && !!objs.brain && !!objs.phone,
    copy: [
      { title: 'One assistant. Your computer, your voice, your phone.', text: 'It listens, understands, plans, works in the background, shows what it does, asks before anything irreversible, and checks its work.', pos: 'left' },
      { title: 'Thozha. Say it, and it is done.', text: 'A personal project by Vijay. The real assistant runs privately on his own machine — this site is an illustration.', pos: 'center' },
    ],
    enter() { closed = false; ctx.ui.replaceChildren(); ctx.speech.play('resp_done', 'Thozha · sample voice'); },
    exit() { ctx.speech.stop(); },
    update({ t, dt, k, pointer, exit }) {
      hz.userData.tick(t); pU.uT.value = t; pU.uPx.value = ctx.renderer.getPixelRatio();
      const join = ease(seg(t, 0.4, 3)), word = ease(seg(k, 0.45, 1)); pU.uF.value = word;
      if (word > 0.5 && !closed) { closed = true; ctx.audio.play('close'); }
      links.forEach((c, i) => { c.userData.U.uT.value = t; c.userData.U.uOn.value = join * 1.3 * (1 - word * 0.6); });
      core.material.opacity = 0.5 + 0.4 * join; core.scale.setScalar(0.6 + join * 0.6 + word * 0.8);
      if (objs.lap) { hud.st.power = 1; hud.st.boot = 1; hud.st.state = 'SPEAKING'; hud.st.level = 0.4 + 0.3 * Math.sin(t * 5); hud.st.reply = 'Your portfolio is ready. The preview passed its checks.'; hud.st.tasks = [{ label: 'Portfolio website', done: true }, { label: 'Bearing research', done: true }]; hud.draw(t); objs.lap.group.rotation.y = Math.sin(t * 0.2) * 0.1; }
      if (objs.brain) { objs.brain.rotation.y = t * 0.2; objs.brain.position.y = 1.4 + Math.sin(t * 0.7) * 0.05; }
      if (objs.phone) { objs.phone.rotation.y = -0.4 + Math.sin(t * 0.4) * 0.2; objs.phone.position.y = 1.2 + Math.sin(t * 0.8 + 1) * 0.05; }
      sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt); const narrow = camera.aspect < 1 ? 1.9 : 1;
      const fly = 1 - easeIO(seg(t, 0, 3));
      camera.position.set(px * 0.6 + fly * 2, lerp(1.6, 2.4, word) + py * 0.2 + fly, (lerp(5.6, 7.4, word) + fly * 3) * narrow);
      camera.lookAt(0, lerp(1.3, 2.4, word), 0); camera.updateProjectionMatrix();
    },
  };
}
