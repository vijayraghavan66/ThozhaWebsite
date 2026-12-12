import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/* Cached asset access. A GLB is parsed once; chapters receive independent clones so a chapter can be
   disposed without breaking another one. Raw GPU resources are shared and released only when no chapter
   that might need them is within the streaming window (see main.js). */
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
export function loadGLB(name) {
  if (!cache.has(name)) cache.set(name, new Promise((res, rej) => loader.load(`/models/${name}.glb`, res, undefined, rej)));
  return cache.get(name);
}
export async function instanceGLB(name) {
  const g = await loadGLB(name);
  let skinned = false; g.scene.traverse((o) => { if (o.isSkinnedMesh) skinned = true; });
  return { scene: skinned ? cloneSkinned(g.scene) : g.scene.clone(true), animations: g.animations };
}
export function preload(names) { names.forEach((n) => loadGLB(n).catch(() => {})); }

const hdr = new Map();
export function loadEnv(renderer, name) {
  if (!hdr.has(name)) hdr.set(name, new Promise((res) => new RGBELoader().load(`/hdri/${name}.hdr`, (t) => {
    const pm = new THREE.PMREMGenerator(renderer); const e = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose(); res(e);
  })));
  return hdr.get(name);
}

export function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    ms.forEach((m) => { if (m.userData?.shared) return; for (const k in m) { const v = m[k]; if (v && v.isTexture && !v.userData.shared) v.dispose(); } m.dispose(); });
  });
}
