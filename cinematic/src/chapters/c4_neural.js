import * as THREE from 'three';
import { ease, seg, glowTex, lerp, rng } from '../common.js';

export const STAGES = [
  { name: 'Speech recognition', color: '#58d6ff' }, { name: 'Context retrieval', color: '#ffbf66' }, { name: 'Intent recognition', color: '#ff6fd0' },
  { name: 'Request classification', color: '#7dffb0' }, { name: 'Selecting what matters', color: '#a98bff' },
];
export function build() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#04050a'); scene.fog = new THREE.FogExp2('#04050a', 0.09);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  const R = rng(11), N = 1100, nodes = [];
  const anchors = [[-1.5, -0.6, 0.1], [0, 0.2, -1.4], [0.8, 0.9, 1.1], [0, 0, 0.1], [0.2, 1.3, -0.3]].map((a) => new THREE.Vector3(...a));
  while (nodes.length < N) { // brain-like volume: two hemispheres, gyri ripple, fissure
    const u = R() * 2 - 1, th = R() * 6.2832, s = Math.sqrt(1 - u * u), shell = R() < 0.72 ? 1 : 0.35 + R() * 0.6;
    let x = s * Math.cos(th), y = u, z = s * Math.sin(th); const gy = 1 + 0.07 * Math.sin(x * 9 + y * 5) * Math.sin(z * 8 - y * 3) + 0.04 * Math.sin(y * 17 + z * 5);
    const p = new THREE.Vector3(x * 1.55, y * 1.05 * (y < 0 ? 0.8 : 1), z * 1.25).multiplyScalar(gy * shell); p.x += Math.sign(p.x || 1) * 0.1; if (Math.abs(p.x) < 0.12 && shell === 1) continue;
    let b = 0, bd = 9; anchors.forEach((a, i) => { const d = a.distanceTo(p); if (d < bd) { bd = d; b = i; } }); p.stage = b; nodes.push(p);
  }
  // edges: 3 nearest neighbours, drawn as curved polylines with travelling-pulse shader
  const SEGS = 9, pos = [], along = [], stage = [], phase = [], seen = new Set();
  nodes.forEach((a, i) => {
    const near = nodes.map((b, j) => [a.distanceToSquared(b), j]).filter(([, j]) => j !== i).sort((p, q) => p[0] - q[0]).slice(0, 3);
    near.forEach(([, j]) => { const key = i < j ? i + '_' + j : j + '_' + i; if (seen.has(key)) return; seen.add(key); const b = nodes[j], mid = a.clone().add(b).multiplyScalar(0.5), n = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.25); mid.add(n);
      const ph = R(); let prev = a; for (let s = 1; s <= SEGS; s++) { const f = s / SEGS, q = new THREE.Vector3().copy(a).multiplyScalar((1 - f) ** 2).addScaledVector(mid, 2 * f * (1 - f)).addScaledVector(b, f * f); const f0 = (s - 1) / SEGS, q0 = s === 1 ? a : prev;
        pos.push(q0.x, q0.y, q0.z, q.x, q.y, q.z); along.push(f0, f); stage.push(a.stage, a.stage); phase.push(ph, ph); prev = q; } });
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1)); geo.setAttribute('aStage', new THREE.Float32BufferAttribute(stage, 1)); geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
  const U = { uTime: { value: 0 }, uAct: { value: new Float32Array(5) }, uMouse: { value: new THREE.Vector3(9, 9, 9) }, uCol: { value: STAGES.map((s) => new THREE.Color(s.color)) }, uReveal: { value: 0 } };
  const edgeMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `uniform float uTime; uniform vec3 uMouse; uniform float uAct[5]; uniform vec3 uCol[5]; uniform float uReveal; attribute float aAlong; attribute float aStage; attribute float aPhase; varying vec3 vC; varying float vA;
      void main(){ vec3 p=position; vec3 d=p-uMouse; float m=smoothstep(1.3,0.0,length(d)); p+=normalize(d+1e-4)*m*0.35; int s=int(aStage+0.5); float act=0.; vec3 col=vec3(.25,.3,.5);
        for(int i=0;i<5;i++){ if(i==s){ act=uAct[i]; col=uCol[i]; } }
        float head=fract(aPhase-uTime*(0.35+0.25*act)); float pulse=smoothstep(.22,0.,abs(fract(aAlong*.25+head)-.5)*2.-.7)*0.; float w=fract(aAlong-head+aPhase); float tail=pow(max(0.,1.-w*1.8),3.);
        vC=col; vA=(0.2+1.4*act*tail+0.5*act+0.9*m)*uReveal; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main(){ gl_FragColor=vec4(vC*vA*1.6,vA); }`,
  });
  const edges = new THREE.LineSegments(geo, edgeMat); edges.frustumCulled = false;
  // nodes: instanced glowing beads (sizes vary), lit by stage activation via instanceColor
  const ig = new THREE.IcosahedronGeometry(1, 1), im = new THREE.MeshBasicMaterial({ toneMapped: false }), inst = new THREE.InstancedMesh(ig, im, N), m4 = new THREE.Matrix4(), col = new THREE.Color();
  const sizes = nodes.map(() => 0.006 + R() * 0.009);
  const group = new THREE.Group(); group.add(edges, inst); scene.add(group);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#6a6dff', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(9, 7, 1); halo.position.z = -1.5; scene.add(halo);
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
  return {
    steps: 5, scene, camera, stages: STAGES,
    update(t, dt, P, k, pointer, info) {
      U.uTime.value = t; const reveal = ease(seg(t, 0.2, 2.2)); U.uReveal.value = reveal;
      const stageF = k * 5; for (let i = 0; i < 5; i++) U.uAct.value[i] = i === Math.min(4, Math.floor(stageF)) ? 1 : (i < stageF ? 0.18 : 0);
      info.stage = Math.min(4, Math.floor(stageF));
      group.rotation.y = t * 0.06 + pointer.x * 0.45; group.rotation.x = -pointer.y * 0.2;
      ray.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), camera); ray.ray.intersectPlane(plane, hit); if (hit) { group.updateMatrixWorld(); U.uMouse.value.copy(group.worldToLocal(hit.clone())); }
      nodes.forEach((n, i) => { const a = U.uAct.value[n.stage]; col.set(STAGES[n.stage].color).multiplyScalar(0.25 + a * 1.8); m4.makeScale(sizes[i] * (1 + a * 1.5), sizes[i] * (1 + a * 1.5), sizes[i] * (1 + a * 1.5)).setPosition(n); inst.setMatrixAt(i, m4); inst.setColorAt(i, col); });
      inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true;
      const fly = 1 - ease(seg(t, 0, 2.6)); camera.position.set(0, 0.1, lerp(5.4, 9, 0) - fly * 3.5 - 0.2 * Math.sin(t * 0.2)); camera.lookAt(0, 0, 0);
    },
  };
}
