import * as THREE from 'three';
import { instanceGLB } from '../core/assets.js';
import { roughTex } from '../core/kit.js';

/* Authored sets (blender/build_sets.py): env_chamber.glb (chapter 4) and env_stage.glb (chapter 10).
   Original geometry, flat PBR factors + emissive, a few hundred KB each. */
function tweak(root, { emissive = 1, rough = null, env = 0.25 } = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return; o.castShadow = false; o.receiveShadow = true; const m = o.material.clone(); o.material = m;
    m.envMapIntensity = env;
    if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.01) { m.emissiveIntensity = (m.emissiveIntensity || 1) * emissive; m.userData.glow = true; }
    if (rough && !m.userData.glow && m.metalness > 0.5) m.roughnessMap = rough;
    m.side = THREE.DoubleSide; if (m.name === 'basalt') m.color.multiplyScalar(2.6); if (m.name === 'steel') m.color.multiplyScalar(1.6);
  });
}

export function makeChamber(scene, { scale = 0.75, floorY = -1.9 } = {}) {
  const set = { group: new THREE.Group(), ready: false, floorY, glows: [] };
  set.group.position.y = floorY; set.group.scale.setScalar(scale); scene.add(set.group);
  set.load = instanceGLB('env_chamber').then(({ scene: s }) => {
    tweak(s, { emissive: 0.4, rough: roughTex() }); s.traverse((o) => { if (o.isMesh && o.material.userData.glow) set.glows.push(o.material); });
    set.group.add(s); set.ready = true;
  });
  set.setGlow = (v) => set.glows.forEach((m) => { if (m.userData.base === undefined) m.userData.base = m.emissiveIntensity; m.emissiveIntensity = m.userData.base * v; });
  return set;
}

/* Voice stage. The back wall faces +Z (the camera), centred on -Z. */
export function makeStageSet(scene, { y = 0, z = -0.2 } = {}) {
  const set = { group: new THREE.Group(), ready: false, glows: [] };
  set.group.position.set(0, y, z); scene.add(set.group);
  set.load = instanceGLB('env_stage').then(({ scene: s }) => {
    tweak(s, { emissive: 0.32, env: 0.2 }); s.traverse((o) => { if (o.isMesh && o.material.userData.glow) set.glows.push(o.material); });
    set.group.add(s); set.ready = true;
  });
  return set;
}
