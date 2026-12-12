import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { studioFloor, haze, surface, screenMat, roughTex, sharedGlow } from '../core/kit.js';

/* Shared set-building for chapters 5-15: a dark architectural stage (polished floor, haze, key/rim
   lights, a far wall with a light slot) so every chapter is grounded in one consistent physical world. */
export function makeStage(ctx, { backdrop = false, accent = '#6f8dff', bg = '#030407', fog = 0.07, floorColor = '#050608', key = '#ffe2c4', rim = '#7f98ff', envI = 0.3 } = {}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg); scene.fog = new THREE.FogExp2(bg, Math.max(fog, 0.1));
  scene.environment = ctx.env.studio; scene.environmentIntensity = envI;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.03, 120);
  const floor = studioFloor(0, 40, floorColor, 0.36, 10); scene.add(floor);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 12, 64, 1, true, Math.PI * 0.75, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: '#07090d', roughness: 0.9, side: THREE.BackSide, roughnessMap: roughTex() }));
  wall.position.set(0, 6, 4); scene.add(wall);
  const k = new THREE.SpotLight(key, 7, 14, 0.42, 0.9, 1.6); k.position.set(2.5, 5, 4); k.castShadow = ctx.quality() === 'high'; k.shadow.mapSize.set(1024, 1024); k.shadow.bias = -0.0005; scene.add(k, k.target);
  const r = new THREE.SpotLight(rim, 40, 20, 0.6, 0.8, 1.4); r.position.set(-4, 3.5, -3); scene.add(r, r.target);
  const h = new THREE.HemisphereLight('#2a3352', '#050403', 0.4); scene.add(h);
  const hz = haze(ctx.quality() === 'high' ? 500 : 180, [14, 5, 12], '#a9b8ff', 0.02, 0.28, 11); scene.add(hz);
  // architectural backdrop: an arc of dark fins with thin practical light slits, a light cove and a
  // soft horizon bloom, so the stage reads as a built set (same world as the hallway) rather than a void.
  if (backdrop) {
  const N = 25, fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 8, 0.5), new THREE.MeshStandardMaterial({ color: '#0d1016', metalness: 0.85, roughness: 0.38, roughnessMap: roughTex(), envMapIntensity: 0.8 }), N);
  const slit = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 6.4, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(0.55), toneMapped: false }), N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3();
  const warm = new THREE.Color('#ffb36b').multiplyScalar(0.8), cool = new THREE.Color(accent).multiplyScalar(0.55);
  for (let i = 0; i < N; i++) {
    const th = Math.PI * (0.72 + 0.56 * i / (N - 1)), R = 15.2;
    ps.set(R * Math.sin(th), 4, 4 + R * Math.cos(th)); q.setFromEuler(e.set(0, th + Math.PI, 0)); fins.setMatrixAt(i, m4.compose(ps, q, sc));
    const R2 = R - 0.27; ps.set(R2 * Math.sin(th), 4.2, 4 + R2 * Math.cos(th)); slit.setMatrixAt(i, m4.compose(ps, q, sc));
    slit.setColorAt(i, i % 9 === 4 ? warm : cool);
  }
  scene.add(fins, slit);
  const cove = new THREE.Mesh(new THREE.TorusGeometry(15.0, 0.035, 6, 96, Math.PI * 0.56), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.3), toneMapped: false }));
  cove.rotation.x = Math.PI / 2; cove.rotation.z = Math.PI * 0.72; cove.position.set(0, 7.9, 4); scene.add(cove);
  const horizon = new THREE.Sprite(new THREE.SpriteMaterial({ map: sharedGlow(), color: accent, transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  horizon.scale.set(34, 9, 1); horizon.position.set(0, 2.2, -10.5); scene.add(horizon);
  }
  return { scene, camera, key: k, rim: r, hemi: h, haze: hz, floor, tick: (t) => hz.userData.tick(t) };
}

/* A physical display slab: brushed dark aluminium body with a canvas-driven screen inset. */
const _slabMat = () => new THREE.MeshPhysicalMaterial({ color: '#15181e', metalness: 0.9, roughness: 0.35, roughnessMap: roughTex(), clearcoat: 0.4, clearcoatRoughness: 0.3 });
export function slab(w, h, px = 1024, draw, { depth = 0.035, bezel = 0.018, radius = 0.02 } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(w + bezel * 2, h + bezel * 2, depth, 4, radius), _slabMat()); body.castShadow = true; group.add(body);
  const s = surface(px, Math.round(px * h / w), draw);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat(s.tex)); scr.position.z = depth / 2 + 0.001; group.add(scr);
  const glow = new THREE.PointLight('#92aaff', 0.6, Math.max(w, h) * 1.6, 2); glow.position.z = 0.25; group.add(glow);
  return { group, surf: s, screen: scr, glow, draw: (t, ...a) => s.draw(t, ...a) };
}

/* Light conduit: a tube along a curve with packets travelling along it (data in flight). */
export function conduit(curve, color = '#92aaff', radius = 0.008, segs = 160) {
  const g = new THREE.TubeGeometry(curve, segs, radius, 8, false);
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uOn: { value: 1 }, uFlow: { value: 1 }, uSpeed: { value: 0.35 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vU; void main(){ vU=uv.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uT,uOn,uFlow,uSpeed; uniform vec3 uC; varying float vU; void main(){ float p=fract(vU*4.-uT*uSpeed*4.); float pk=pow(smoothstep(.0,1.,p),12.)*uFlow; float a=(.12+pk*1.6)*uOn; gl_FragColor=vec4(uC*a,a); }',
  });
  const mesh = new THREE.Mesh(g, m); mesh.userData.U = m.uniforms; return mesh;
}
