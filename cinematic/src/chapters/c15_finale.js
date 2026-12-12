import { dressSet, KITS } from './dressing.js';
import * as THREE from 'three';
import { ease, easeIO, seg, lerp, damp, Spring, PAL, beam, haze } from '../core/kit.js';
import { makeLaptopModel } from './lab.js';
import { makeHud } from './hud.js';
import { instanceGLB } from '../core/assets.js';
import { conduit } from './stage.js';
import { loadSet, col } from './env_common.js';

/* 15 - Finale: the payoff. One composed hero shot on a polished stone stage (blender/c15_stage.py -> c15_stage.glb): the real laptop on a
   plinth, the real brain (c15_brain.glb, ray-cast AO baked per vertex in Blender, subsurface-style shader here) floating over its
   pedestal, and the phone on its stand, lit by four practical can lights on a truss arch with faint volumetric shafts. Light travels along
   brass-lined channels in the floor and through the air between the three. Then the camera rises and the THOZHA light-field resolves above
   them (the title's particle language) as a bookend. */
const BRAIN_VERT = null;
function brainMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.42, metalness: 0, clearcoat: 0.75, clearcoatRoughness: 0.16, sheen: 0.4, sheenColor: new THREE.Color('#ff9a8a'), sheenRoughness: 0.6, vertexColors: true, envMapIntensity: 1.1 });
  const U = { uT: { value: 0 }, uPulse: { value: 0 } }; m.userData.U = U;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = U.uT; sh.uniforms.uPulse = U.uPulse;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; uniform float uT; uniform float uPulse;\nfloat bh(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }\nfloat bn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z); }')
      .replace('#include <color_fragment>', `
        float ao = vColor.r, cav = vColor.g, dep = vColor.b;
        float lobe = bn(vOP * 3.2) * 0.5 + bn(vOP * 9.0) * 0.25;
        vec3 crest = vec3(0.86, 0.60, 0.55), mid = vec3(0.74, 0.42, 0.38), deep = vec3(0.30, 0.07, 0.07);
        vec3 base = mix(deep, mix(mid, crest, smoothstep(0.35, 0.8, ao)), smoothstep(0.02, 0.62, ao));
        base *= 0.9 + 0.2 * lobe; base = mix(base, base * vec3(1.06, 1.0, 0.94), cav);
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (0.5 - vColor.g) * 0.22 + (1.0 - vColor.r) * 0.2 + (bn(vOP * 40.0) - 0.5) * 0.12, 0.2, 0.85);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float fr = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.4);
          // subsurface-style: light that has crossed thin tissue leaves warm and red; strongest at grazing angles on thin gyri
          totalEmissiveRadiance += vec3(0.9, 0.2, 0.12) * (0.04 + 0.55 * vColor.b) * fr * 0.55;
          // faint cool neural pulse sweeping through the sulci when the machine is 'thinking'
          float band = pow(max(0.0, sin(vOP.y * 7.0 - uT * 2.2) * 0.5 + 0.5), 10.0);
          totalEmissiveRadiance += vec3(0.25, 0.5, 1.0) * (1.0 - ao) * band * uPulse * 1.4; }`);
  };
  m.customProgramCacheKey = () => 'thozha-brain-v1';
  return m;
}
export function build(ctx) {
  const scene = new THREE.Scene(); const bg = '#030408'; scene.background = new THREE.Color(bg); scene.fog = new THREE.FogExp2(bg, 0.03);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.6;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.03, 120); const high = ctx.quality() === 'high';
  const hud = makeHud(); const objs = {}; const st = { ready: false, failed: false }; let set = null; const N = {};
  const brainMat = brainMaterial();
  // practical lights are created once the stage reports where its lamps are
  const spots = []; const hz = haze(high ? 520 : 180, [12, 6, 10], '#a9b8ff', 0.016, 0.26, 21); scene.add(hz);
  const rimL = new THREE.SpotLight('#8aa4ff', 24, 16, 0.6, 0.8, 1.3); rimL.position.set(-5, 2.6, -4); rimL.target.position.set(-0.5, 1.0, 0); scene.add(rimL, rimL.target);
  const rimR = new THREE.SpotLight('#ffcf9a', 10, 16, 0.6, 0.8, 1.3); rimR.position.set(5, 2.4, -3); rimR.target.position.set(0.5, 1.0, 0); scene.add(rimR, rimR.target);
  scene.add(new THREE.HemisphereLight('#2a3350', '#0a0806', 0.5));
  // back wall light: soft radial glow (no hard bloom): replaces the exported 'backlight' plane material
  const glowMat = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color('#bcd0ff') }, uI: { value: 1.05 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 uC; uniform float uI; varying vec2 vUv; void main(){ vec2 d=(vUv-vec2(.5,.45))*vec2(1.,1.35); float r=length(d); float a=smoothstep(.62,0.,r); a=a*a*(.55+.45*smoothstep(.5,0.,abs(vUv.y-.5))); gl_FragColor=vec4(uC*a*uI,a*uI); }' });

  loadSet('c15_stage', { gain: 1.35, env: 1.3 }).then((s) => {
    set = s; Object.assign(N, s.nodes); scene.add(s.root); dressSet(scene, ctx, s.root, KITS.finale); s.root.updateMatrixWorld(true);
    N.backlight.material = glowMat; N.backlight.renderOrder = -1;
    // lamps: a spot light per can + faint shaft, aimed at the object each can is for
    const targets = ['anchor_brain', 'anchor_laptop', 'anchor_laptop', 'anchor_phone'];
    for (let i = 0; i < 4; i++) {
      const L = N['lamp_lens_' + i]; const p = L.getWorldPosition(new THREE.Vector3()); const T = N[targets[i]].getWorldPosition(new THREE.Vector3()); T.y += i === 0 ? 0.7 : 0.35;
      const sp = new THREE.SpotLight(i === 0 ? '#cfe0ff' : '#ffe8cc', i === 3 ? 14 : 26, 9, 0.34, 0.65, 1.4); sp.position.copy(p); sp.target.position.copy(T); sp.castShadow = high && (i === 1); if (sp.castShadow) { sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0004; } scene.add(sp, sp.target); spots.push(sp);
      if (high) { const len = p.distanceTo(T); const b = beam(i === 0 ? '#cfe0ff' : '#ffe8cc', len, 0.04, 0.38, 0.05); b.position.copy(p); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), T.clone().sub(p).normalize()); scene.add(b); }
      const lm = (s.mats['lamp_lens_m' + i + '_dyn'] || s.mats['lamp_lens_m' + i]); if (lm) { lm.emissiveIntensity = 0.8; }
    }
    // travelling light: floor channels and air arcs between the three
    const A = N.anchor_laptop.getWorldPosition(new THREE.Vector3()), Bp = N.anchor_brain.getWorldPosition(new THREE.Vector3()), Ph = N.anchor_phone.getWorldPosition(new THREE.Vector3());
    const fz = 0.19; const mk = (pts, color, r) => { const c = conduit(new THREE.CatmullRomCurve3(pts), color, r, 120); scene.add(c); return c; };
    const lf = A.clone(); lf.y = fz; lf.z += 0.0; const bf = Bp.clone(); bf.y = fz; const pf = Ph.clone(); pf.y = fz;
    const mid = (a, b, h) => a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, h, 0));
    st.links = [mk([lf.clone().setY(fz), mid(lf, bf, 0).setY(fz), bf.clone().setY(fz)], PAL.pri, 0.014), mk([lf.clone().setY(fz), mid(lf, pf, 0).setY(fz), pf.clone().setY(fz)], PAL.amber, 0.014),
      mk([A.clone().add(new THREE.Vector3(0, 0.9, 0)), mid(A, Bp, 1.45).add(new THREE.Vector3(0, 0, 0.1)), Bp.clone().add(new THREE.Vector3(0, 0.62, 0))], PAL.pri, 0.007), mk([A.clone().add(new THREE.Vector3(0.3, 0.8, 0)), mid(A, Ph, 1.25), Ph.clone().add(new THREE.Vector3(0, 0.5, 0))], PAL.amber, 0.007)];
    st.A = A; st.B = Bp; st.P = Ph; st.ready = !!(objs.lap && objs.brain && objs.phone);
  }).catch((e) => { console.warn('c15 stage failed', e); st.failed = true; });

  makeLaptopModel(hud).then((l) => { l.setOpen(1); l.group.scale.setScalar(0.97 / 0.304); l.screen?.material && l.screen.material.color.setScalar(0.85); l.group.traverse((o) => { if (o.isMesh) { o.castShadow = high; } }); scene.add(l.group); objs.lap = l; });
  instanceGLB('c15_brain').then(({ scene: b }) => { const g = new THREE.Group(); b.traverse((o) => { if (o.isMesh) { o.material = brainMat; o.castShadow = high; } }); b.scale.setScalar(0.8); g.add(b); scene.add(g); objs.brain = g; });
  instanceGLB('phone').then(({ scene: r }) => { let ph = null; r.traverse((o) => { if (o.name === 'Phone') ph = o; }); r.traverse((o) => { if (o.isMesh) { let p = o, inside = false; while (p) { if (p === ph) inside = true; p = p.parent; } o.visible = inside; } }); r.updateMatrixWorld(true);
    const box = new THREE.Box3(); ph.traverse((o) => { if (o.isMesh) box.expandByObject(o); }); const s = 0.62 / Math.max(...box.getSize(new THREE.Vector3()).toArray()); const g = new THREE.Group(); r.position.sub(box.getCenter(new THREE.Vector3())); const h = new THREE.Group(); h.add(r); h.scale.setScalar(s); h.rotation.set(Math.PI / 2, Math.PI, 0); g.add(h); r.traverse((o) => { if (o.isMesh) o.castShadow = high; }); scene.add(g); objs.phone = g; });

  // title particles return (lightweight version of chapter 1's field)
  const NP = high ? 12000 : 5000, pos = new Float32Array(NP * 3), seed = new Float32Array(NP);
  const c2 = document.createElement('canvas'); c2.width = 1200; c2.height = 300; const g2 = c2.getContext('2d'); g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.font = "200 240px 'Hanken Grotesk Variable', sans-serif"; if ('letterSpacing' in g2) g2.letterSpacing = '30px'; g2.fillText('THOZHA', 600, 160);
  const d = g2.getImageData(0, 0, 1200, 300).data, cand = []; for (let y = 0; y < 300; y += 2) for (let x = 0; x < 1200; x += 2) if (d[(y * 1200 + x) * 4] > 128) cand.push([x, y]);
  for (let i = 0; i < NP; i++) { const p = cand[(Math.random() * cand.length) | 0] || [600, 150]; pos.set([(p[0] / 1200 - 0.5) * 5.6, 3.7 - (p[1] / 300 - 0.5) * 1.4, -1.6 + (Math.random() - 0.5) * 0.08], i * 3); seed[i] = Math.random(); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('aS', new THREE.BufferAttribute(seed, 1));
  const pU = { uT: { value: 0 }, uF: { value: 0 }, uPx: { value: 1 } };
  const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uT,uF,uPx; attribute float aS; varying float vA; void main(){ vec3 p=position; vec3 src=vec3(-1.5,2.4,.9); float f=smoothstep(aS*.5,aS*.5+.5,uF); p=mix(src+vec3(sin(aS*90.),cos(aS*70.),sin(aS*50.))*.25,p,f); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(1.3+aS*1.8)*uPx*(8./-mv.z); vA=f*(.55+.35*sin(uT*2.+aS*40.)); }',
    fragmentShader: 'varying float vA; void main(){ float a=smoothstep(.5,0.,length(gl_PointCoord-.5)); a*=a; gl_FragColor=vec4(vec3(.72,.8,1.)*a*vA,a*vA); }' }));
  pts.frustumCulled = false; scene.add(pts);
  const sx = new Spring(20, 8), sy = new Spring(20, 8); let closed = false; const tmpA = new THREE.Vector3();
  return {
    steps: 2, goals: [0.4, 1], scene, camera, assets: ['c15_stage', 'c15_brain', 'laptop', 'phone'], kRate: 0.9,
    post: { grade: { sh: [0.94, 0.96, 1.06], hi: [1.09, 1.01, 0.88], sat: 1.0, haze: [0.5, 0.35, 0.2] }, bloom: 0.22, threshold: 0.96, radius: 0.3 },
    isReady: () => (st.ready || st.failed) && !!objs.lap && !!objs.brain && !!objs.phone,
    copy: [
      { title: 'One assistant. Your computer, your voice, your phone.', text: 'It listens, understands, plans, works in the background, shows what it does, asks before anything irreversible, and checks its work.', pos: 'left' },
      { title: 'Thozha. Say it, and it is done.', text: 'A personal project by Vijay. The real assistant runs privately on his own machine — this site is an illustration.', pos: 'left' },
    ],
    enter({ fromEnd } = {}) { closed = false; st.t0 = null; st.fromEnd = !!fromEnd; ctx.ui.replaceChildren(); ctx.speech.play('resp_done', 'Thozha · sample voice'); },
    exit() { ctx.speech.stop(); },
    update({ t: tAbs, dt, step, pointer, exit }) {
      hz.userData.tick(tAbs); pU.uT.value = tAbs; pU.uPx.value = ctx.renderer.getPixelRatio(); brainMat.userData.U.uT.value = tAbs;
      if (!st.ready && set && objs.lap && objs.brain && objs.phone) st.ready = true;
      if (!st.ready) { camera.position.set(0.2, 1.6, 6); camera.lookAt(0, 1, 0); return; }
      const GOALS = [0.4, 1]; if (st.t0 == null) { st.t0 = tAbs; st.kq = st.fromEnd ? 1 : 0; }
      const t = tAbs - st.t0, goal = GOALS[Math.min(step ?? 0, 1)]; st.kq = ctx.reduced ? goal : damp(st.kq, goal, 0.9, dt); const k = st.kq;
      const join = ease(seg(t, 0.4, 3.2)), word = ease(seg(k, 0.45, 1)); pU.uF.value = word;
      if (word > 0.5 && !closed) { closed = true; ctx.audio.play('close'); }
      st.links.forEach((c, i) => { const U = c.userData.U; U.uT.value = t; U.uOn.value = join * (i < 2 ? 1.1 : 1.35) * (1 - word * 0.5); });
      // laptop: the real HUD on the real screen, kept below bloom threshold
      hud.st.power = 1; hud.st.boot = 1; hud.st.state = 'SPEAKING'; hud.st.level = 0.4 + 0.3 * Math.sin(t * 5); hud.st.reply = 'Your portfolio is ready. The preview passed its checks.'; hud.st.tasks = [{ label: 'Portfolio website', done: true }, { label: 'Bearing research', done: true }]; hud.draw(t);
      objs.lap.group.position.copy(st.A).add(tmpA.set(0, 0, 0)); objs.lap.group.rotation.y = Math.sin(t * 0.22) * 0.08;
      objs.brain.position.copy(st.B).add(tmpA.set(0, 0.64 + Math.sin(t * 0.7) * 0.025, 0)); objs.brain.rotation.y = t * 0.16 - 0.5; brainMat.userData.U.uPulse.value = 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.9)) * join;
      objs.phone.position.copy(st.P).add(tmpA.set(0, 0.33 + Math.sin(t * 0.8 + 1) * 0.008, 0.02)); objs.phone.rotation.set(-0.2, -0.38 + Math.sin(t * 0.4) * 0.05, 0);
      // camera: low three-quarter hero, slow pointer parallax, then rises to read the light-field wordmark
      sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt); const narrow = camera.aspect < 1 ? 1.75 : 1;
      const fly = 1 - easeIO(seg(t, 0, 3.4));
      camera.position.set(0.2 + px * 0.5 + fly * 2.2, lerp(1.45, 2.35, word) + py * 0.12 + fly * 0.9, (lerp(4.7, 6.2, word) + fly * 3.2) * narrow + Math.max(0, exit) * 1.5);
      camera.lookAt(-0.05, lerp(0.95, 1.9, word), lerp(-0.2, -0.6, word)); camera.fov = (narrow > 1 ? 36 : 32) + Math.max(0, exit) * 12; camera.updateProjectionMatrix();
    },
  };
}
