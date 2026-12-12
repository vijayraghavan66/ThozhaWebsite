import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { instanceGLB } from '../core/assets.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ease, easeIO, seg, lerp, rng, glowSprite, haze, Spring } from '../core/kit.js';

/* 04 — Neural understanding (visual metaphor)
   The anatomical brain scan (CC BY, Versal) is rendered as a dark, wet, translucent tissue shell with a
   fresnel rim. Inside it grows a dendritic forest: ~900 branching axons built by random walks that hug
   the cortex, each carrying travelling action potentials. The incoming signal (from the microphone in
   ch.3) enters at the auditory cortex (temporal lobe) and cascades through five regions, one per scroll
   step: hearing, context, intent, classification, selection. Pointer near a region excites it. */
export const STAGES = [
  { name: 'Hearing the words', col: '#ffcf94', at: [0.75, -0.15, 0.1] },
  { name: 'Recalling context', col: '#92aaff', at: [0.1, 0.55, -0.55] },
  { name: 'Recognising intent', col: '#c5a3ff', at: [-0.15, 0.45, 0.55] },
  { name: 'Classifying the request', col: '#73d4aa', at: [-0.7, 0.05, 0.05] },
  { name: 'Keeping what matters', col: '#ffffff', at: [0, 0.15, 0] },
];
export function build(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#020306'); scene.fog = new THREE.FogExp2('#020306', 0.12);
  scene.environment = ctx.env.studio; scene.environmentIntensity = 0.4;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.02, 80);
  const world = new THREE.Group(); scene.add(world);
  const U = { uT: { value: 0 }, uAct: { value: new Float32Array(5) }, uFocus: { value: new THREE.Vector3(9, 9, 9) }, uGrow: { value: 0 }, uCol: { value: STAGES.map((s) => new THREE.Color(s.col)) }, uCen: { value: STAGES.map((s) => new THREE.Vector3(...s.at)) } };
  let ready = false;
  const sx = new Spring(20, 8), sy = new Spring(20, 8);
  instanceGLB('brain').then(({ scene: b }) => {
    b.updateMatrixWorld(true); /* the GLB is meshopt-quantized (normalized Int16 positions). Transforming in place clamps to [-1,1]
       and tears the triangles, so dequantize to Float32 (in world space) before merging.
       The scan is 16 separate meshes (lobes, cerebellum, stem); previously only the first was used. */
    const parts = []; b.traverse((o) => { if (o.isMesh) parts.push(o); });
    const P = []; const v3 = new THREE.Vector3();
    for (const mesh of parts) {
      const src = mesh.geometry, pa = src.attributes.position, idx = src.index;
      const n = idx ? idx.count : pa.count;
      for (let i = 0; i < n; i++) { const vi = idx ? idx.getX(i) : i; v3.set(pa.getX(vi), pa.getY(vi), pa.getZ(vi)).applyMatrix4(mesh.matrixWorld); P.push(v3.x, v3.y, v3.z); }
    }
    let geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    // weld split vertices (position-only, so mergeVertices can match) -> smooth shared normals instead of facets
    geo.computeBoundingBox();
    const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()), s = 2.2 / Math.max(...bb.getSize(new THREE.Vector3()).toArray());
    geo.translate(-c.x, -c.y, -c.z); geo.scale(s, s, s);
    // vertices are split per face in the optimised GLB -> recomputed normals were flat (faceted "low-poly" look). Weld first.
    geo = mergeVertices(geo, 2e-4); // after normalising to 2.2 units, so the tolerance is scale-independent
    geo.computeVertexNormals();
    // orient: longest axis = front/back (z)
    const sz = new THREE.Box3().setFromBufferAttribute(geo.attributes.position).getSize(new THREE.Vector3()); if (sz.x > sz.z) geo.rotateY(Math.PI / 2);
    // tissue shell: dark wet translucent with fresnel rim and region glow from activity
    const shell = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, side: THREE.FrontSide,
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP=position; vec4 w=modelViewMatrix*vec4(position,1.); vec3 nn=normalMatrix*normal; vN=dot(nn,nn)>1e-12?normalize(nn):vec3(0.,0.,1.); vV=normalize(-w.xyz); gl_Position=projectionMatrix*w; }',
      fragmentShader: `uniform float uT; uniform float uAct[5]; uniform vec3 uCol[5]; uniform vec3 uCen[5]; uniform vec3 uFocus; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main(){ vec3 n = normalize(vN + vec3(1e-6)); float f = clamp(1. - abs(dot(n, normalize(vV))), 0., 1.); float rim = pow(f + 1e-5, 2.4);
          vec3 glow = vec3(0.); for (int i=0;i<5;i++){ float d = length(vP - uCen[i]); glow += uCol[i] * uAct[i] * exp(-d*d*3.5); }
          float m = exp(-pow(length(vP-uFocus),2.)*6.);
          vec3 col = vec3(.05,.06,.09) + rim * vec3(.45,.55,.9) * .6 + glow * (.25 + rim) + m * vec3(.3,.35,.6) * rim;
          float spec = pow(max(1e-5, dot(reflect(-normalize(vV), n), normalize(vec3(.3,.8,.5)))), 60.) * .18;
          vec4 o = vec4(col + spec, clamp(.18 + rim * .55 + length(glow) * .12, 0., 1.));
          gl_FragColor = (o.r == o.r && o.a == o.a) ? o : vec4(0.); }`,
    }));
    /* the folded scan has many overlapping layers; a depth pre-pass means only the front-most tissue is
       shaded (measured: 140 ms -> ~7 ms per frame on GTX 1650 Ti). Axons render before the pre-pass. */
    const pre = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false })); pre.renderOrder = 1; world.add(pre);
    shell.renderOrder = 2; shell.material.depthFunc = THREE.LessEqualDepth;
    world.add(shell);
    // dendritic forest: random walks constrained near the cortex surface
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(geo)).build(); const R = rng(17);
    const p = new THREE.Vector3(), n = new THREE.Vector3(), pos = [], aT = [], aStage = [], aPh = [];
    const NB = ctx.quality() === 'high' ? 950 : 420, STEPS = 16;
    const nearestStage = (v) => { let bi = 0, bd = 9; STAGES.forEach((s, i) => { const d = v.distanceTo(new THREE.Vector3(...s.at)); if (d < bd) { bd = d; bi = i; } }); return bi; };
    const seeds = [];
    for (let i = 0; i < NB; i++) {
      sampler.sample(p, n); const depth = 0.04 + R() * 0.32; const v = p.clone().addScaledVector(n, -depth); const st = nearestStage(v); const ph = R();
      let dir = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); const L = 0.03 + R() * 0.04; seeds.push(v.clone());
      for (let s = 0; s < STEPS; s++) {
        const nx = v.clone().addScaledVector(dir, L); // bend toward the centre slightly, wiggle
        dir.add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.7)).addScaledVector(v.clone().negate().normalize(), 0.08).normalize();
        pos.push(v.x, v.y, v.z, nx.x, nx.y, nx.z); aT.push(s / STEPS, (s + 1) / STEPS); aStage.push(st, st); aPh.push(ph, ph); v.copy(nx);
        if (R() < 0.12 && s > 3) { // branch
          const bdir = dir.clone().add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5)).normalize(); let bv = v.clone();
          for (let k = 0; k < 5; k++) { const bn = bv.clone().addScaledVector(bdir, L * 0.8); pos.push(bv.x, bv.y, bv.z, bn.x, bn.y, bn.z); aT.push((s + k) / STEPS, (s + k + 1) / STEPS); aStage.push(st, st); aPh.push(ph, ph); bv = bn; bdir.add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.6)).normalize(); }
        }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1)); g.setAttribute('aStage', new THREE.Float32BufferAttribute(aStage, 1)); g.setAttribute('aPh', new THREE.Float32BufferAttribute(aPh, 1));
    const axons = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uT, uGrow; uniform float uAct[5]; uniform vec3 uCol[5]; uniform vec3 uFocus; attribute float aT, aStage, aPh; varying vec3 vC; varying float vA;
        void main(){ int s=int(aStage+.5); float act=0.; vec3 col=vec3(.4,.5,.9); for(int i=0;i<5;i++){ if(i==s){act=uAct[i]; col=uCol[i];} }
          float m = exp(-pow(length(position-uFocus),2.)*8.);
          float head = fract(uT*(.25+.6*act) + aPh); float d = aT - head; float spike = exp(-d*d*900.) ;
          float grown = step(aT, uGrow*1.2 - aPh*.2);
          vC = mix(vec3(.35,.42,.75), col, .4+.6*act); vA = grown * (.035 + .06*act + spike*(.18+.9*act) + m*.4*(.3+spike));
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ gl_FragColor=vec4(vC*vA*1.5, vA); }',
    }));
    axons.renderOrder = 0; axons.frustumCulled = false; world.add(axons);
    // somata: instanced bright cell bodies at seeds
    const sg = new THREE.IcosahedronGeometry(0.008, 1), som = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: '#c8d4ff', toneMapped: false, transparent: true, opacity: 0.8 }), seeds.length);
    const m4 = new THREE.Matrix4(); seeds.forEach((v, i) => { const k = 0.5 + R(); m4.makeScale(k, k, k).setPosition(v); som.setMatrixAt(i, m4); }); world.add(som);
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
  const dust = haze(ctx.quality() === 'high' ? 600 : 200, [8, 5, 8], '#7f8fd0', 0.012, 0.3, 4); dust.position.y = -2.5; scene.add(dust);
  const backGlow = glowSprite('#3b4a9a', 9, 0.18); backGlow.position.set(0, 0, -4); scene.add(backGlow);
  const ray = new THREE.Raycaster(), hitS = new THREE.Sphere(new THREE.Vector3(), 1.1), hit = new THREE.Vector3();
  let lastStage = -1;
  return {
    steps: 5, scene, camera, assets: ['brain'], kRate: 1.3, STAGES,
    post: { bloom: 0.7, threshold: 0.55, radius: 0.6 },
    isReady: () => ready,
    copy: STAGES.map((s, i) => ({ title: s.name + '.', text: [
      'The voice arrives as audio. Gemini Live turns it into words while you are still speaking.',
      'It recalls what is relevant: the conversation so far and reviewed memories you allowed it to keep.',
      'It works out what you actually want, not just what you said.',
      'Is this a conversation, or work to be done? That decides where it goes next.',
      'Everything else is set aside. Only what matters travels on.',
    ][i], pos: i % 2 ? 'right' : 'left', badge: 'A visual metaphor. It does not depict how a language model works internally.' })),
    update({ t, dt, k, step, pointer, exit, enter }) {
      U.uT.value = t; dust.userData.tick(t);
      const inP = ctx.reduced ? 1 : ease(seg(t, 0, 2.4)); trail.material.uniforms.uP.value = inP * 1.35; head.position.copy(entry.getPointAt(Math.min(1, inP))); head.material.opacity = 1 - seg(inP, 0.9, 1); head.scale.setScalar(0.25 * (1 - seg(inP, 0.9, 1)) + 0.05);
      U.uGrow.value = ease(seg(t, 0.8, 4));
      const sf = k * 4; for (let i = 0; i < 5; i++) { const d = Math.abs(sf - i); U.uAct.value[i] = Math.max(0, 1 - d) * (i === 0 ? Math.max(inP, 0) : 1) + (i < sf ? 0.12 : 0); }
      const cs = Math.round(sf); if (cs !== lastStage) { lastStage = cs; ctx.audio.play('pulse'); }
      if (Math.random() < 0.08) ctx.audio.play('pulse');
      ray.setFromCamera(new THREE.Vector2(pointer.rx, pointer.ry), camera); world.updateMatrixWorld();
      if (ray.ray.intersectSphere(hitS, hit)) U.uFocus.value.copy(world.worldToLocal(hit.clone())); else U.uFocus.value.set(9, 9, 9);
      sx.t = pointer.x; sy.t = pointer.y; const px = sx.step(dt), py = sy.step(dt);
      world.rotation.y = -0.6 + k * 1.6 + px * 0.35 + t * 0.02; world.rotation.x = -py * 0.15;
      // camera flies in along the signal path then orbits close through the regions
      const focus = new THREE.Vector3(...STAGES[Math.min(4, Math.round(sf))].at).applyEuler(world.rotation);
      const fly = 1 - easeIO(seg(t, 0, 2.6));
      const narrow = camera.aspect < 1 ? 1.6 : 1;
      const dist = (lerp(5.2, 4.1, easeIO(seg(k, 0, 0.3))) + fly * 2.5) * narrow - Math.max(0, exit) * 2.2 + Math.max(0, -enter) * 0.5;
      camera.position.set(focus.x * 0.3 + fly * 2.2, 0.25 + focus.y * 0.3 + fly * -0.4, dist);
      camera.lookAt(focus.multiplyScalar(0.35)); camera.fov = 36 + Math.max(0, exit) * 24; camera.updateProjectionMatrix();
    },
  };
}
