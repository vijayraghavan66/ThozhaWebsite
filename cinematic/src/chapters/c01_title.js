import * as THREE from 'three';
import { ease, seg, lerp, rng, beam, glowSprite, Spring } from '../core/kit.js';
import { makeLab, makeLaptopModel, DESK_AT } from './lab.js';
import { LAP_ROT } from './c02_laptop.js';
import { dustInBeams, lightShaft, FLOOR_Y } from './env_hall.js';
import { makeHud } from './hud.js';

/* 01 — THOZHA
   The name is a light-field: ~60k emitters sampled from original letterforms, condensing out of the dark
   inside the Thozha facility hall (the same hall, desk and closed laptop as chapters 2 and 3) between two
   light shafts, with dust that only shows inside the beams and a planar reflection of the word in the
   polished floor. The pointer is a velocity-sensitive field: moving fast parts the light like a hand through
   smoke, and it heals back on a spring. Scrolling makes the word collapse into a single filament of light
   that streams past the camera toward the closed laptop: it becomes the laptop's light in chapter 2. */
function sampleWord(word, n, R) {
  const W = 1600, H = 420, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = "200 330px 'Hanken Grotesk Variable', system-ui, sans-serif"; if ('letterSpacing' in g) g.letterSpacing = '38px';
  g.fillText(word, W / 2, H / 2 + 10);
  const d = g.getImageData(0, 0, W, H).data, pts = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4] > 128) pts.push([x, y]);
  const out = new Float32Array(n * 3), edge = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = pts[(R() * pts.length) | 0]; out[i * 3] = (p[0] / W - 0.5) * 8; out[i * 3 + 1] = -(p[1] / H - 0.5) * 2.1 + 1.25; out[i * 3 + 2] = (R() - 0.5) * 0.12 + (R() < 0.08 ? (R() - 0.5) * 0.9 : 0); edge[i] = R(); }
  return { out, edge };
}

export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020306'); scene.fog = new THREE.FogExp2('#03050a', 0.075);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.18;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 120);
  const R = rng(21), N = ctx.quality() === 'high' ? 64000 : 26000;
  let built = false; const g = new THREE.BufferGeometry(); const U = { uT: { value: 0 }, uForm: { value: 0 }, uCollapse: { value: 0 }, uMouse: { value: new THREE.Vector3(99, 99, 0) }, uVel: { value: 0 }, uPx: { value: ctx.renderer.getPixelRatio() } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uT, uForm, uCollapse, uVel, uPx; uniform vec3 uMouse; attribute vec3 aHome; attribute vec3 aSeed; varying float vA; varying vec3 vC;
      vec3 hash3(vec3 p){ p=fract(p*vec3(.1031,.103,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx)-.5; }
      void main(){
        vec3 home = aHome;
        float stagger = aSeed.x * .45;
        float f = smoothstep(stagger, stagger + .55, uForm);
        vec3 scatter = home + hash3(aSeed * 91.7) * vec3(14., 7., 10.) + vec3(0., 0., -4.);
        vec3 p = mix(scatter, home, f);
        // living shimmer: slow curl-ish drift that never fully settles
        p += vec3(sin(uT*.6 + aSeed.y*30.), cos(uT*.5 + aSeed.z*30.), sin(uT*.4 + aSeed.x*20.)) * .006 * (1. + aSeed.z);
        // pointer field: parts the light radially, strength grows with pointer speed
        vec3 d = p - uMouse; d.z *= .3; float r = length(d.xy);
        float push = (0.16 + uVel * 2.2) * exp(-r * r * 4.5);
        p.xy += normalize(d.xy + 1e-4) * push * .55; p.z += push * (aSeed.y - .3) * 1.5;
        // collapse: everything is pulled into a filament on the axis, then streams toward the camera
        float c = smoothstep(aSeed.x * .5, aSeed.x * .5 + .5, uCollapse);
        vec3 fil = vec3(p.x * (1. - c) * .02, 1.25 + (p.y - 1.25) * .02, p.z + c * (6. + aSeed.y * 18.));
        p = mix(p, fil, c);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float sz = (1.6 + aSeed.z * 3.2) * (1. + c * .6);
        gl_PointSize = min(sz * uPx * (6.2 / -mv.z), 6.);
        vA = 0.34 * (.35 + .9 * f) * (0.6 + .4 * sin(uT * 1.7 + aSeed.y * 60.)) * (1. + push * 2.) * (1. - c * .75);
        vC = mix(vec3(.62,.70,1.), vec3(1.,.86,.66), smoothstep(.85, 1., aSeed.z)) ;
        vC = mix(vC, vec3(.9,.95,1.), c);
      }`,
    fragmentShader: /* glsl */`varying float vA; varying vec3 vC; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); float a = smoothstep(.5, .0, d); a *= a; gl_FragColor = vec4(vC * a * vA * .9, a * vA); }`,
  });
  const word = new THREE.Group(); word.position.set(DESK_AT.x, -0.18, -0.55); word.scale.setScalar(0.29); scene.add(word);
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; word.add(pts);
  const make = () => { const { out } = sampleWord('THOZHA', N, R); const seed = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) seed[i] = R(); g.setAttribute('position', new THREE.BufferAttribute(out.slice(), 3)); g.setAttribute('aHome', new THREE.BufferAttribute(out, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3)); built = true; };
  document.fonts.load("200 100px 'Hanken Grotesk Variable'").then(make, make);

  // the physical set: the facility hall + desk + closed laptop (same place as chapters 2 and 3), polished mirror floor
  const lab = makeLab(scene, ctx); const D = lab.deskTop; lab.kit.origin.copy(D); lab.setLit(0.5);
  const hud = makeHud(); hud.st.power = 0; hud.draw(0);
  let lap = null; makeLaptopModel(hud).then((l) => { lap = l; l.group.position.copy(D); l.group.rotation.y = LAP_ROT; l.setOpen(0); l.setMark(0.7); scene.add(l.group); });
  // light shafts through the haze: two flanking the word, one behind it; dust is visible only inside them
  const SH = [{ x: DESK_AT.x - 0.95, z: -0.6, c: '#9bb0ff', o: 0.55 }, { x: DESK_AT.x + 0.95, z: -0.6, c: '#9bb0ff', o: 0.55 }, { x: DESK_AT.x, z: -2.7, c: '#c2cfff', o: 0.6 }];
  const beams = SH.map((b) => { const m = lightShaft({ color: b.c, len: 3.1, r0: 0.08, r1: 0.75, opacity: b.o }); m.position.set(b.x, 2.7, b.z); scene.add(m); return m; });
  const dust = dustInBeams(ctx.quality() === 'high' ? 2600 : 900, new THREE.Box3(new THREE.Vector3(-0.8, -0.2, -3.5), new THREE.Vector3(1.8, 2.5, 2.2)), SH.map((b) => ({ x: b.x, z: b.z, top: 2.7, bottom: -0.25, r0: 0.06, r1: 0.75 })), { size: 0.011, color: '#d3deff' });
  scene.add(dust);
  const core = glowSprite('#9fb4ff', 3, 0); core.position.set(DESK_AT.x, 0.12, -0.9); core.scale.set(3.4, 0.8, 1); scene.add(core);
  const flare = glowSprite('#ffffff', 0.5, 0); flare.position.set(DESK_AT.x, 0.15, 0.4); scene.add(flare);
  const wordLight = new THREE.PointLight('#a9bbff', 0, 6, 1.6); wordLight.position.set(DESK_AT.x, 0.25, -0.2); scene.add(wordLight);
  const wordLight2 = new THREE.PointLight('#a9bbff', 0, 4, 2); wordLight2.position.set(DESK_AT.x, 0.1, 0.6); scene.add(wordLight2);

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0.55), hit = new THREE.Vector3();
  const sway = new Spring(30, 9);
  let formed = false;
  return {
    steps: 2, scene, camera, assets: ['hall', 'laptop'], kRate: 1.4,
    post: { grade: { sh: [0.92, 0.97, 1.1], hi: [1.04, 1.0, 0.95], sat: 0.92, haze: [0.2, 0.3, 0.6] }, bloom: 0.42, threshold: 0.8, radius: 0.4 },
    isReady: () => built && lab.ready && !!lap,
    dispose: () => lab.floor?.dispose(),
    copy: [
      { title: 'Your friend, at your computer.', text: 'Thozha is Tamil for “friend”. A personal AI assistant that listens, understands and works your computer for you.', pos: 'left' },
      { title: 'It begins with a signal.', text: 'Move through the light. Keep scrolling to follow it.', pos: 'left' },
    ],
    enter() { formed = false; },
    update({ t, dt, k, pointer, exit, enter }) {
      U.uT.value = t; U.uPx.value = ctx.renderer.getPixelRatio();
      const form = ctx.reduced ? 1 : ease(seg(t, 0.2, 3.6)); U.uForm.value = form;
      if (form > 0.95 && !formed) { formed = true; ctx.audio.play('activate'); }
      const collapse = ease(seg(k, 0.15, 1)) * 0.55 + Math.max(0, exit) * 0.6; U.uCollapse.value = collapse;
      word.updateMatrixWorld(); ray.setFromCamera(new THREE.Vector2(pointer.rx, pointer.ry), camera); if (ray.ray.intersectPlane(plane, hit)) U.uMouse.value.copy(word.worldToLocal(hit.clone()));
      U.uVel.value = lerp(U.uVel.value, Math.min(1, Math.hypot(pointer.vx, pointer.vy) * 18), 0.15);
      core.material.opacity = 0.06 * form * (1 - collapse) + collapse * 0.3; flare.material.opacity = collapse * 0.8; flare.scale.setScalar(0.3 + collapse * 2.2);
      beams.forEach((b, i) => { b.material.uniforms.uO.value = SH[i].o * (0.3 + 0.7 * form) * (1 - collapse * 0.8); b.userData.tick(t); });
      dust.userData.tick(t); lab.haze.userData.tick(t);
      lab.setLit(lerp(0.5, 0.12, collapse) * (0.6 + 0.4 * form));
      wordLight.intensity = 5 * form * (1 - collapse * 0.7); wordLight2.intensity = 1.2 * form * (1 - collapse);
      lab.floor?.setGain(0.95 * (0.5 + 0.5 * form));
      sway.t = pointer.x; const sx = sway.step(dt);
      // camera: starts at the open end of the hall looking down it, drifts forward as the word condenses, then follows the filament in
      const dive = Math.max(0, exit) * 4.6 + ease(seg(k, 0.4, 1)) * 1.6;
      const portrait = camera.aspect < 1, asp = portrait ? Math.min(2.4, 1.2 / camera.aspect) : 1;
      camera.position.set(DESK_AT.x + sx * 0.25, 0.5 + pointer.y * 0.06, (lerp(3.6, 3.2, form) * asp) - dive); camera.lookAt(DESK_AT.x, -0.12, -0.7);
      camera.fov = 38 + Math.max(0, exit) * 24; camera.updateProjectionMatrix();
      if (window.__cam) { camera.position.fromArray(window.__cam); camera.lookAt(...window.__cam.slice(3, 6)); camera.fov = window.__cam[6] || 40; camera.updateProjectionMatrix(); } // DBG
    },
  };
}
