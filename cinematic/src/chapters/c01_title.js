import * as THREE from 'three';
import { ease, seg, lerp, rng, studioFloor, beam, haze, glowSprite, Spring } from '../core/kit.js';

/* 01 — THOZHA
   The name is a light-field: ~60k emitters sampled from original letterforms, layered in depth like a
   hologram condensed out of haze. The pointer is a velocity-sensitive field: moving fast parts the light
   like a hand through smoke, and it heals back on a spring. Scrolling makes the word collapse into a
   single filament of light that the camera follows forward — it becomes the laptop's light in chapter 2. */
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
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#030407'); scene.fog = new THREE.FogExp2('#030407', 0.06);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 120);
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
        gl_PointSize = min(sz * uPx * (18. / -mv.z), 12.);
        vA = 0.44 * (.35 + .9 * f) * (0.6 + .4 * sin(uT * 1.7 + aSeed.y * 60.)) * (1. + push * 2.) * (1. - c * .75);
        vC = mix(vec3(.62,.70,1.), vec3(1.,.86,.66), smoothstep(.85, 1., aSeed.z)) ;
        vC = mix(vC, vec3(.9,.95,1.), c);
      }`,
    fragmentShader: /* glsl */`varying float vA; varying vec3 vC; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); float a = smoothstep(.5, .0, d); a *= a; gl_FragColor = vec4(vC * a * vA * .9, a * vA); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  const make = () => { const { out } = sampleWord('THOZHA', N, R); const seed = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) seed[i] = R(); g.setAttribute('position', new THREE.BufferAttribute(out.slice(), 3)); g.setAttribute('aHome', new THREE.BufferAttribute(out, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3)); built = true; };
  document.fonts.load("200 100px 'Hanken Grotesk Variable'").then(make, make);

  // physical set: polished resin floor catching the reflection of the word, a dark architectural back wall with a slot of light
  const floor = studioFloor(0, 30, '#06080b', 0.32, 8); scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), new THREE.MeshStandardMaterial({ color: '#07090d', roughness: 0.85, metalness: 0.1 })); wall.position.set(0, 7, -7); scene.add(wall);
  const slot = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.02), new THREE.MeshBasicMaterial({ color: '#9fb4ff', toneMapped: false })); slot.position.set(0, 0.012, -2.2); slot.rotation.x = -Math.PI / 2; scene.add(slot);
  const b1 = beam('#8ea6ff', 9, 0.02, 2.4, 0.07); b1.position.set(0, 8.5, -0.3); scene.add(b1);
  const hz = haze(ctx.quality() === 'high' ? 700 : 260, [16, 6, 10], '#9cb0ff', 0.028, 0.35, 3); scene.add(hz);
  const core = glowSprite('#9fb4ff', 7, 0); core.position.set(0, 1.25, -0.6); core.scale.set(12, 2.4, 1); scene.add(core);
  const flare = glowSprite('#ffffff', 0.5, 0); flare.position.set(0, 1.25, 0.5); scene.add(flare);
  const spot = new THREE.SpotLight('#aabbff', 60, 20, 0.5, 0.9, 1.6); spot.position.set(0, 7, 1); spot.target.position.set(0, 0, 0); scene.add(spot, spot.target);

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
  const sway = new Spring(30, 9);
  let formed = false;
  return {
    steps: 2, scene, camera, assets: [], kRate: 1.4,
    post: { bloom: 0.22, threshold: 0.9, radius: 0.25 },
    isReady: () => built,
    copy: [
      { title: 'Thozha', text: 'Tamil for “friend”. A personal AI assistant that listens, understands and works your computer for you.', pos: 'center' },
      { title: 'It begins with a signal.', text: 'Move through the light. Keep scrolling to follow it.', pos: 'center' },
    ],
    enter() { formed = false; },
    update({ t, dt, k, pointer, exit, enter }) {
      U.uT.value = t; U.uPx.value = ctx.renderer.getPixelRatio();
      const form = ctx.reduced ? 1 : ease(seg(t, 0.2, 3.6)); U.uForm.value = form;
      if (form > 0.95 && !formed) { formed = true; ctx.audio.play('activate'); }
      const collapse = ease(seg(k, 0.15, 1)) * 0.55 + Math.max(0, exit) * 0.6; U.uCollapse.value = collapse;
      ray.setFromCamera(new THREE.Vector2(pointer.rx, pointer.ry), camera); if (ray.ray.intersectPlane(plane, hit)) U.uMouse.value.copy(hit);
      U.uVel.value = lerp(U.uVel.value, Math.min(1, Math.hypot(pointer.vx, pointer.vy) * 18), 0.15);
      core.material.opacity = 0.05 * form * (1 - collapse) + collapse * 0.35; flare.material.opacity = collapse; flare.scale.setScalar(0.4 + collapse * 4);
      b1.material.uniforms.uO.value = 0.05 + 0.05 * form; hz.userData.tick(t);
      sway.t = pointer.x; const sx = sway.step(dt);
      const dive = Math.max(0, exit) * 7 + ease(seg(k, 0.4, 1)) * 2.5;
      const asp = Math.max(1, 1.9 / camera.aspect);
      camera.position.set(sx * 0.5, 1.45 + pointer.y * 0.18, (lerp(13, 10.5, form) * asp) - dive); camera.lookAt(0, 1.2, -1);
      camera.fov = 30 + Math.max(0, exit) * 28; camera.updateProjectionMatrix();
    },
  };
}
