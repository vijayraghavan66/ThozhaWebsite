import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { instanceGLB } from '../core/assets.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ease, easeIO, seg, lerp, rng, glowSprite, Spring } from '../core/kit.js';
import { makeChamber } from './env_sets.js';
import { mirrorFloor, lightShaft } from './env_hall.js';

/* 04 — Neural understanding (visual metaphor)
   The anatomical brain scan (CC BY, Versal; blender/refine_brain.py) is a translucent specimen floating over
   a pedestal in a dark observation chamber (authored in Blender, blender/build_sets.py) with a mirror floor,
   gallery rings receding into the dark and an oculus shaft of light. Tissue is a physical material: wet
   clearcoat, sheen, thin-shell translucency (alpha grows toward the silhouette), a micro-noise on roughness and
   a subsurface rim glow, so the network inside stays visible through the front tissue.
   Inside, ~420 dendritic trees are GROWN along the cortical surface: each step is projected back onto the
   scan (nearest-surface snapping, a hair under the surface), branching 1-3 generations, tapering to the tips.
   They render as camera-facing ribbons whose growth front is scroll/time driven; action potentials travel
   root to tip. The incoming signal (from the microphone in ch.3) enters at the auditory cortex (temporal lobe)
   and cascades through five regions, one per scroll step: hearing, context, intent, classification, selection.
   Pointer near a region excites it. */
export const STAGES = [
  { name: 'Hearing the words', col: '#ffcf94', at: [0.75, -0.15, 0.1] },
  { name: 'Recalling context', col: '#92aaff', at: [0.1, 0.55, -0.55] },
  { name: 'Recognising intent', col: '#c5a3ff', at: [-0.15, 0.45, 0.55] },
  { name: 'Classifying the request', col: '#73d4aa', at: [-0.7, 0.05, 0.05] },
  { name: 'Keeping what matters', col: '#ffffff', at: [0, 0.15, 0] },
];
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020306'); scene.fog = new THREE.FogExp2('#030410', 0.045);
  scene.environment = ctx.env.loft || ctx.env.studio; scene.environmentIntensity = 0.32;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.02, 80);
  const world = new THREE.Group(); scene.add(world);
  const U = { uT: { value: 0 }, uAct: { value: new Float32Array(5) }, uFocus: { value: new THREE.Vector3(9, 9, 9) }, uGrow: { value: 0 }, uWid: { value: 0.0072 }, uCol: { value: STAGES.map((s) => new THREE.Color(s.col)) }, uCen: { value: STAGES.map((s) => new THREE.Vector3(...s.at)) } };
  let ready = false, disposed = false;
  const sx = new Spring(20, 8), sy = new Spring(20, 8);

  // ---- the chamber (authored set) with its mirror floor, pedestal glow and light shafts ----
  const chamber = makeChamber(scene, { scale: 0.75, floorY: -1.95 });
  const mirror = mirrorFloor(scene, ctx, { y: -1.95 + 0.004, size: 9, tint: '#9db0ff', gain: 0.55, blur: 0.004, base: '#04050a', fade: 0.05 });
  const shaft = lightShaft({ color: '#aebfff', len: 7.2, r0: 1.2, r1: 0.55, opacity: 0.2 }); shaft.position.set(0, 5.3, 0); scene.add(shaft);
  const pedGlow = glowSprite('#7f98ff', 3.2, 0.14); pedGlow.position.set(0, -1.5, 0); scene.add(pedGlow);
  const keyL = new THREE.SpotLight('#ffe0c8', 26, 14, 0.5, 0.8, 1.6); keyL.position.set(-3.2, 3.4, 4.2); keyL.target.position.set(0, 0, 0); scene.add(keyL, keyL.target);
  const rimL = new THREE.SpotLight('#7f98ff', 70, 16, 0.6, 0.7, 1.4); rimL.position.set(3.6, 2.2, -4.2); rimL.target.position.set(0, 0, 0); scene.add(rimL, rimL.target);
  const under = new THREE.PointLight('#7f98ff', 6, 5, 2); under.position.set(0, -1.3, 0.2); scene.add(under);
  scene.add(new THREE.HemisphereLight('#2a3352', '#06050a', 0.35));
  // wash lights on the chamber walls and gallery rings (emissive strips alone do not light their surroundings)
  [[-5.4, 0.5, -3.5], [5.4, 0.5, -3.5], [0, 0.6, -7], [-6.4, 0.4, 2.2], [6.4, 0.4, 2.2]].forEach(([x, y, z]) => { const l = new THREE.PointLight('#6f88ff', 22, 9, 1.8); l.position.set(x, y, z); scene.add(l); });

  instanceGLB('brain-refined').then(({ scene: b }) => {
    if (disposed) return;
    b.updateMatrixWorld(true);
    const parts = []; b.traverse((o) => { if (o.isMesh) parts.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
    const geo = parts.length === 1 ? parts[0] : mergeGeometries(parts); if (parts.length !== 1) parts.forEach((g) => g.dispose());
    geo.computeBoundingBox();
    const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()), sc = 2.2 / Math.max(...bb.getSize(new THREE.Vector3()).toArray());
    geo.translate(-c.x, -c.y, -c.z); geo.scale(sc, sc, sc);
    const sz = new THREE.Box3().setFromBufferAttribute(geo.attributes.position).getSize(new THREE.Vector3()); if (sz.x > sz.z) geo.rotateY(Math.PI / 2);
    if (!geo.attributes.normal) geo.computeVertexNormals();

    // ---- tissue: physical, translucent, wet ----
    const tissue = new THREE.MeshPhysicalMaterial({ color: '#43304f', roughness: 0.42, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.28, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color('#a68cff'), transparent: true, opacity: 0.5, depthWrite: false, envMapIntensity: 1.1, side: THREE.FrontSide, specularIntensity: 0.8 });
    tissue.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uAct: U.uAct, uCol: U.uCol, uCen: U.uCen, uFocus: U.uFocus, uT: U.uT });
      sh.vertexShader = 'varying vec3 vLP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLP = position;');
      sh.fragmentShader = 'uniform float uAct[5]; uniform vec3 uCol[5]; uniform vec3 uCen[5]; uniform vec3 uFocus; uniform float uT; varying vec3 vLP;\n' +
        'float hsh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\n' +
        'float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hsh(i), hsh(i + vec3(1,0,0)), f.x), mix(hsh(i + vec3(0,1,0)), hsh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hsh(i + vec3(0,0,1)), hsh(i + vec3(1,0,1)), f.x), mix(hsh(i + vec3(0,1,1)), hsh(i + vec3(1,1,1)), f.x), f.y), f.z); }\n' +
        sh.fragmentShader
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (vn(vLP * 38.) - .5) * .34 + (vn(vLP * 9.) - .5) * .18, .12, .95);')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            vec3 gl = vec3(0.); for (int i = 0; i < 5; i++) { float d = length(vLP - uCen[i]); gl += uCol[i] * uAct[i] * exp(-d * d * 3.2); }
            float fr = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 2.4);
            float mfoc = exp(-pow(length(vLP - uFocus), 2.) * 6.);
            totalEmissiveRadiance += vec3(.20, .12, .30) * fr * .9 + gl * (.12 + fr * .9) + vec3(.3, .35, .6) * mfoc * fr * .8;`)
          .replace('#include <opaque_fragment>', `#include <opaque_fragment>
            float fa = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 1.6); gl_FragColor.a = clamp(.2 + fa * .6 + length(gl) * .12, 0., 1.);`);
    };
    tissue.customProgramCacheKey = () => 'thozha-tissue';
    const shell = new THREE.Mesh(geo, tissue);
    /* the folded scan has many overlapping layers; a depth pre-pass means only the front-most tissue is shaded.
       Network ribbons render before it (order 0), the pre-pass writes depth (1), the shell tests LessEqual (2). */
    const geoPre = geo.clone().scale(0.968, 0.968, 0.968);  // sunk 3%: the network lies 6-18 mm under the surface and must still pass the depth test
    const pre = new THREE.Mesh(geoPre, new THREE.MeshBasicMaterial({ colorWrite: false })); pre.renderOrder = 1; world.add(pre);
    shell.renderOrder = 2; shell.material.depthFunc = THREE.LessEqualDepth; world.add(shell);

    // ---- surface sample cloud + spatial hash (cell 0.045) for surface-following growth ----
    const R = rng(17);
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(geo)).setRandomGenerator(R).build();
    const M = 52000, SP = new Float32Array(M * 3), SN = new Float32Array(M * 3), p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < M; i++) { sampler.sample(p, n); SP.set([p.x, p.y, p.z], i * 3); SN.set([n.x, n.y, n.z], i * 3); }
    const CELL = 0.045, grid = new Map(), key = (x, y, z) => ((x + 64) * 128 + (y + 64)) * 128 + (z + 64);
    for (let i = 0; i < M; i++) { const k = key(Math.floor(SP[i * 3] / CELL), Math.floor(SP[i * 3 + 1] / CELL), Math.floor(SP[i * 3 + 2] / CELL)); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
    const nearest = (v) => { const cx = Math.floor(v.x / CELL), cy = Math.floor(v.y / CELL), cz = Math.floor(v.z / CELL); let best = -1, bd = 1e9;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const l = grid.get(key(cx + dx, cy + dy, cz + dz)); if (!l) continue; for (const i of l) { const ddx = SP[i * 3] - v.x, ddy = SP[i * 3 + 1] - v.y, ddz = SP[i * 3 + 2] - v.z, d = ddx * ddx + ddy * ddy + ddz * ddz; if (d < bd) { bd = d; best = i; } } }
      return best; };
    const nearestStage = (v) => { let bi = 0, bd = 9; STAGES.forEach((s, i) => { const d = v.distanceTo(new THREE.Vector3(...s.at)); if (d < bd) { bd = d; bi = i; } }); return bi; };

    // ---- grow the dendritic trees along the cortex ----
    const NT = ctx.quality() === 'high' ? 640 : 260, L = 0.034;
    const P0 = [], P1 = [], DD = [], PH = [], roots = [];
    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), q = new THREE.Quaternion();
    const walk = (start, nrm, dir0, steps, gen, t0, tSpan, stage, ph) => {
      let pos = start.clone(), N = nrm.clone(), dir = dir0.clone(); const out = [];
      for (let s = 0; s < steps; s++) {
        dir.addScaledVector(N, -dir.dot(N)).normalize();                                   // stay tangent to the cortex
        tmpA.set(R() - 0.5, R() - 0.5, R() - 0.5).addScaledVector(N, -0.5 * 0 ).multiplyScalar(0.55); tmpA.addScaledVector(N, -tmpA.dot(N));
        dir.addScaledVector(tmpA, 1).normalize();                                          // wander
        const np = pos.clone().addScaledVector(dir, L); const id = nearest(np);
        if (id < 0) break; tmpB.set(SP[id * 3], SP[id * 3 + 1], SP[id * 3 + 2]); N.set(SN[id * 3], SN[id * 3 + 1], SN[id * 3 + 2]);
        const depth = 0.006 + 0.004 * gen; const snapped = tmpB.clone().addScaledVector(N, -depth);
        const tt0 = t0 + tSpan * s / steps, tt1 = t0 + tSpan * (s + 1) / steps;
        P0.push(pos.x, pos.y, pos.z); P1.push(snapped.x, snapped.y, snapped.z); DD.push(tt0, tt1, gen, stage); PH.push(ph);
        out.push({ p: snapped.clone(), N: N.clone(), dir: snapped.clone().sub(pos).normalize(), t: tt1, s });
        dir.copy(snapped).sub(pos).normalize(); pos = snapped;
      }
      return out;
    };
    const grow = (start, nrm, stage, ph) => {
      const dir0 = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      const trunk = walk(start, nrm, dir0, 26 + ((R() * 14) | 0), 0, 0, 0.5, stage, ph);
      for (const node of trunk) {
        if (node.s < 4 || R() > 0.14) continue;
        for (let b = 0; b < 1 + ((R() * 1.6) | 0); b++) {                                  // generation 1 branches off the trunk
          q.setFromAxisAngle(node.N, (R() < 0.5 ? -1 : 1) * (0.45 + R() * 0.9)); const bd = node.dir.clone().applyQuaternion(q);
          const br = walk(node.p, node.N, bd, 9 + ((R() * 10) | 0), 1, node.t, 0.38, stage, ph);
          for (const n2 of br) { if (n2.s < 3 || R() > 0.1) continue; q.setFromAxisAngle(n2.N, (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.9)); walk(n2.p, n2.N, n2.dir.clone().applyQuaternion(q), 5 + ((R() * 6) | 0), 2, n2.t, 0.28, stage, ph); }
        }
      }
    };
    for (let i = 0; i < NT; i++) {
      const id = (R() * M) | 0; p.set(SP[id * 3], SP[id * 3 + 1], SP[id * 3 + 2]); n.set(SN[id * 3], SN[id * 3 + 1], SN[id * 3 + 2]);
      const st = nearestStage(p), ph = R(); const start = p.clone().addScaledVector(n, -0.008); roots.push(start); grow(start, n, st, ph);
    }
    // ---- ribbons: one camera-facing quad per segment ----
    const NS = PH.length, base = new THREE.InstancedBufferGeometry();
    base.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); base.setIndex([0, 1, 2, 0, 2, 3]);
    base.setAttribute('aP0', new THREE.InstancedBufferAttribute(new Float32Array(P0), 3)); base.setAttribute('aP1', new THREE.InstancedBufferAttribute(new Float32Array(P1), 3));
    base.setAttribute('aD', new THREE.InstancedBufferAttribute(new Float32Array(DD), 4)); base.setAttribute('aPh', new THREE.InstancedBufferAttribute(new Float32Array(PH), 1)); base.instanceCount = NS;
    const ribbons = new THREE.Mesh(base, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `uniform float uT, uGrow, uWid; uniform float uAct[5]; uniform vec3 uCol[5]; uniform vec3 uFocus; attribute vec3 aP0, aP1; attribute vec4 aD; attribute float aPh; varying vec3 vC; varying float vA; varying float vE;
        void main(){ int s = int(aD.w + .5); float act = 0.; vec3 col = vec3(.4,.5,.9); for (int i=0;i<5;i++){ if (i==s){ act = uAct[i]; col = uCol[i]; } }
          float tt = mix(aD.x, aD.y, position.x); float front = uGrow * 1.35 - aPh * .3; float g = smoothstep(aD.x - .03, aD.y, front);
          vec3 pw = mix(aP0, aP1, position.x); vec4 m0 = modelViewMatrix * vec4(aP0, 1.), m1 = modelViewMatrix * vec4(aP1, 1.);
          vec3 dir = normalize(m1.xyz - m0.xyz + 1e-6); vec3 side = normalize(vec3(-dir.y, dir.x, 0.) + vec3(1e-5, 0., 0.));
          float w = uWid * (1. - aD.z * .26) * (.45 + .55 * (1. - tt)) * g * (1. + act * .6); vec4 mv = mix(m0, m1, position.x) + vec4(side * position.y * w, 0.);
          gl_Position = projectionMatrix * mv;
          float head = fract(uT * (.16 + .5 * act) + aPh); float d = tt - head; float spike = exp(-d * d * 520.); float d2 = tt - fract(head + .45); spike += .6 * exp(-d2 * d2 * 520.) * act;
          float tip = exp(-pow((tt - front) / .03, 2.)) * (1. - step(.999, uGrow));
          float m = exp(-pow(length(pw - uFocus), 2.) * 8.);
          vA = g * (.2 + .16 * act + spike * (.45 + 1.5 * act) + m * .5 * (.3 + spike)) + tip * 1.4;
          vC = mix(vec3(.38, .45, .8), col, .35 + .65 * act); vC = mix(vC, vec3(1.), min(1., spike * .6 + tip)); vE = position.y; }`,
      fragmentShader: 'varying vec3 vC; varying float vA; varying float vE; void main(){ float e = 1. - abs(vE); float a = vA * e * e; gl_FragColor = vec4(vC * a * 1.5, a); }',
    }));
    ribbons.frustumCulled = false; ribbons.renderOrder = 0; world.add(ribbons);
    // ---- synaptic somas: one soft node per dendritic root, firing in stage colour with travelling bursts ----
    {
      const sp = new Float32Array(roots.length * 3), sa = new Float32Array(roots.length * 2);
      roots.forEach((r, i) => { sp.set([r.x, r.y, r.z], i * 3); sa.set([nearestStage(r), R()], i * 2); });
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(sa, 2));
      const somas = new THREE.Points(sg, new THREE.ShaderMaterial({
        uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `uniform float uT, uGrow; uniform float uAct[5]; uniform vec3 uCol[5]; attribute vec2 aS; varying vec3 vC; varying float vA;
          void main(){ int s = int(aS.x + .5); float act = 0.; vec3 col = vec3(.5,.6,1.); for (int i=0;i<5;i++){ if (i==s){ act = uAct[i]; col = uCol[i]; } }
            float fire = pow(max(0., sin(uT * (1.1 + 2.4 * act) + aS.y * 40.)), 18.);
            vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = (1.6 + 5. * fire * (.3 + act)) * 30. / -mv.z * smoothstep(.1, .5, uGrow);
            vC = mix(vec3(.45,.55,.95), col, .3 + .7 * act); vC = mix(vC, vec3(1.), fire * .5); vA = (.04 + .06 * act + fire * (.25 + .5 * act)) * .6; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = (exp(-d * d * 40.) + .25 * exp(-d * d * 8.)) * vA; gl_FragColor = vec4(vC * a, a); }',
      }));
      somas.frustumCulled = false; somas.renderOrder = 1; world.add(somas);
    }
    // somata at the roots
    const sg = new THREE.IcosahedronGeometry(0.0055, 1), som = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: '#a9bcff', toneMapped: false, transparent: true, opacity: 0.8 }), roots.length);
    const m4 = new THREE.Matrix4(); roots.forEach((v, i) => { const k = 0.6 + R() * 0.9; m4.makeScale(k, k, k).setPosition(v); som.setMatrixAt(i, m4); }); som.renderOrder = 0; world.add(som);
    ready = true;
  });
  // signal entering from the microphone: a bright head with trail along a spline into the temporal lobe
  const entry = new THREE.CatmullRomCurve3([new THREE.Vector3(3.2, -0.9, 2.6), new THREE.Vector3(2.0, -0.5, 1.4), new THREE.Vector3(1.2, -0.2, 0.5), new THREE.Vector3(0.75, -0.15, 0.1)]);
  const trailG = new THREE.TubeGeometry(entry, 120, 0.006, 6, false);
  const trail = new THREE.Mesh(trailG, new THREE.ShaderMaterial({ uniforms: { uP: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vU; void main(){ vU=uv.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uP; varying float vU; void main(){ float a=smoothstep(uP-.35,uP,vU)*step(vU,uP); gl_FragColor=vec4(vec3(1.,.85,.62)*a*2.,a); }' }));
  scene.add(trail);
  const head = glowSprite('#ffd9a8', 0.25, 1); scene.add(head);
  const ray = new THREE.Raycaster(), hitS = new THREE.Sphere(new THREE.Vector3(), 1.1), hit = new THREE.Vector3();
  let lastStage = -1;
  return {
    steps: 5, scene, camera, assets: ['brain-refined', 'env_chamber'], kRate: 1.3, STAGES,
    dispose: () => { disposed = true; mirror.dispose?.(); },
    post: { grade: { sh: [0.98, 0.92, 1.12], hi: [0.98, 1.02, 1.06], sat: 1.05, haze: [0.35, 0.2, 0.7] }, bloom: 0.7, threshold: 0.55, radius: 0.6 },
    isReady: () => ready && chamber.ready,
    copy: STAGES.map((s, i) => ({ title: s.name + '.', text: [
      'The voice arrives as audio. Gemini Live turns it into words while you are still speaking.',
      'It recalls what is relevant: the conversation so far and reviewed memories you allowed it to keep.',
      'It works out what you actually want, not just what you said.',
      'Is this a conversation, or work to be done? That decides where it goes next.',
      'Everything else is set aside. Only what matters travels on.',
    ][i], pos: i % 2 ? 'right' : 'left', badge: 'A visual metaphor. It does not depict how a language model works internally.' })),
    update({ t, dt, k, step, pointer, exit, enter }) {
      U.uT.value = t; shaft.userData.tick(t);
      const inP = ctx.reduced ? 1 : ease(seg(t, 0, 2.4)); trail.material.uniforms.uP.value = inP * 1.35; head.position.copy(entry.getPointAt(Math.min(1, inP))); head.material.opacity = 1 - seg(inP, 0.9, 1); head.scale.setScalar(0.25 * (1 - seg(inP, 0.9, 1)) + 0.05);
      U.uGrow.value = ctx.reduced ? 1 : ease(seg(t, 0.8, 5.2));
      const sf = k * 4; for (let i = 0; i < 5; i++) { const d = Math.abs(sf - i); U.uAct.value[i] = Math.max(0, 1 - d) * (i === 0 ? Math.max(inP, 0) : 1) + (i < sf ? 0.12 : 0); }
      const cs = Math.round(sf); if (cs !== lastStage) { lastStage = cs; ctx.audio.play('pulse'); }
      const act = Math.max(...U.uAct.value); under.intensity = 5 + 8 * act; pedGlow.material.opacity = 0.12 + 0.18 * act; chamber.setGlow?.(0.8 + 0.5 * act);
      ray.setFromCamera(new THREE.Vector2(pointer.rx, pointer.ry), camera); world.updateMatrixWorld();
      if (ray.ray.intersectSphere(hitS, hit)) U.uFocus.value.copy(world.worldToLocal(hit.clone())); else U.uFocus.value.set(9, 9, 9);
      sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt);
      world.rotation.y = -0.6 + k * 1.6 + px * 0.35 + t * 0.02; world.rotation.x = -py * 0.15; world.position.y = Math.sin(t * 0.5) * 0.02;
      // camera flies in along the signal path then orbits close through the regions
      const focus = new THREE.Vector3(...STAGES[Math.min(4, Math.round(sf))].at).applyEuler(world.rotation);
      const fly = 1 - easeIO(seg(t, 0, 2.6));
      const narrow = camera.aspect < 1 ? 1.6 : 1;
      const dist = (lerp(5.2, 4.1, easeIO(seg(k, 0, 0.3))) + fly * 2.5) * narrow - Math.max(0, exit) * 2.2 + Math.max(0, -enter) * 0.5;
      camera.position.set(focus.x * 0.3 + fly * 2.2, 0.15 + focus.y * 0.3 + fly * -0.4, dist);
      camera.lookAt(focus.multiplyScalar(0.35).add(new THREE.Vector3(0, -0.1, 0))); camera.fov = 36 + Math.max(0, exit) * 24; camera.updateProjectionMatrix();
      if (window.__cam) { camera.position.fromArray(window.__cam); camera.lookAt(...window.__cam.slice(3, 6)); camera.fov = window.__cam[6] || 40; camera.updateProjectionMatrix(); } // DBG
    },
  };
}
