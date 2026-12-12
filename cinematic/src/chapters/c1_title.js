import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ease, seg, wetFloor, glowTex, rng, lerp } from '../common.js';

/* original geometric letterforms: strokes as [x1,y1,x2,y2] in a 0..1 x 0..1.6 cell */
const GLYPH = {
  T: [[0, 1.6, 1, 1.6], [.5, 1.6, .5, 0]],
  H: [[0, 0, 0, 1.6], [1, 0, 1, 1.6], [0, .8, 1, .8]],
  Z: [[0, 1.6, 1, 1.6], [1, 1.6, 0, 0], [0, 0, 1, 0]],
  A: [[0, 0, .5, 1.6], [.5, 1.6, 1, 0], [.2, .5, .8, .5]],
};
export function build({ env }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070b'); scene.fog = new THREE.FogExp2('#05070b', 0.045); scene.environment = env; scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  const metal = new THREE.MeshPhysicalMaterial({ color: '#b7bdc9', metalness: 1, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
  const core = new THREE.MeshBasicMaterial({ color: '#cfdcff', toneMapped: false });
  const letters = new THREE.Group(); scene.add(letters);
  const word = 'THOZHA', SP = 1.35, TH = 0.17, pieces = [], R = rng(7);
  const o = new THREE.Vector3();
  [...word].forEach((ch, li) => {
    const x0 = (li - (word.length - 1) / 2) * SP - 0.5;
    if (ch === 'O') { // ring: torus-like extruded annulus
      const sh = new THREE.Shape(); sh.absellipse(0, 0, 0.52, 0.8, 0, 6.283); const hole = new THREE.Path(); hole.absellipse(0, 0, 0.34, 0.62, 0, 6.283, false); sh.holes.push(hole);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 4, curveSegments: 48 }), metal);
      m.position.set(x0 + 0.5, 0.8, -0.06); m.userData.home = m.position.clone(); m.userData.li = li; letters.add(m); pieces.push(m); return;
    }
    GLYPH[ch].forEach(([a, b, c, d]) => {
      const len = Math.hypot(c - a, d - b), ang = Math.atan2(d - b, c - a);
      const m = new THREE.Mesh(new RoundedBoxGeometry(len + TH, TH, 0.14, 4, 0.05), metal);
      m.position.set(x0 + (a + c) / 2, (b + d) / 2, 0); m.rotation.z = ang; m.userData.home = m.position.clone(); m.userData.rot = ang; m.userData.li = li; letters.add(m); pieces.push(m);
      const e = new THREE.Mesh(new THREE.BoxGeometry(len * 0.96, 0.012, 0.012), core); e.position.set(0, 0, 0.075); m.add(e); // luminous seam
    });
  });
  pieces.forEach((m) => { const a = R() * 6.283; m.userData.off = new THREE.Vector3(Math.cos(a) * (4 + R() * 6), (R() - 0.3) * 6, 6 + R() * 12); m.userData.spin = (R() - 0.5) * 6; });
  const floor = wetFloor(-0.02); scene.add(floor);
  // sweeping key light + cool rim
  const spot = new THREE.SpotLight('#ffffff', 220, 30, 0.5, 0.7, 1.4); spot.position.set(-6, 5, 7); scene.add(spot, spot.target); spot.target.position.set(0, 0.8, 0);
  const rim = new THREE.PointLight('#6f8bff', 30, 20, 1.6); rim.position.set(0, 2.2, -3); scene.add(rim);
  // dust in volumetric beam
  const N = 900, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos.set([(R() - .5) * 22, R() * 9, (R() - .5) * 16 - 2], i * 3); }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ size: 0.035, color: '#9db4ff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, map: glowTex() }));
  scene.add(dust);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#7f9bff', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(10, 3, 1); halo.position.set(0, 0.8, -0.4); scene.add(halo);

  return {
    steps: 2, scene, camera,
    update(t, dt, P, k /* 0..1 within chapter: 0 assembling, 1 consumed */, pointer) {
      const asm = ease(seg(k, 0, 0.45) + 0), out = ease(seg(k, 0.55, 1));
      const intro = ease(seg(t, 0.3, 3.4)); // autonomous assembly when entering
      pieces.forEach((m, i) => {
        const q = ease(seg(intro, i * 0.025, 0.55 + i * 0.025)), u = m.userData;
        m.position.copy(u.home).addScaledVector(u.off, 1 - q);
        const px = pointer.x * 4 - m.position.x, near = Math.max(0, 1 - Math.abs(px) / 1.6); // pointer nudges letters
        m.position.z += near * pointer.y * 0.25 + out * (6 + i * 0.5);
        m.position.y += out * (1 + (i % 3) * 0.8);
        m.rotation.z = (u.rot || 0) + (1 - q) * u.spin + near * pointer.x * 0.08;
        m.rotation.y = (1 - q) * u.spin * 0.6 + out * u.spin * 0.4;
      });
      spot.position.x = lerp(-6, 6, (Math.sin(t * 0.35) + 1) / 2); spot.intensity = 220 * (0.4 + 0.6 * intro);
      halo.material.opacity = 0.35 * intro * (1 - out); rim.intensity = 30 + out * 140;
      dust.rotation.y = t * 0.01; dust.position.z = out * 6;
      camera.position.set(pointer.x * 0.6, 1.1 + pointer.y * 0.25, lerp(9.2, 7.4, intro) * Math.max(1, 2.1 / camera.aspect) - out * 6.5); camera.lookAt(0, 0.8, 0);
      camera.fov = 34 + out * 40; camera.updateProjectionMatrix();
    },
  };
}
