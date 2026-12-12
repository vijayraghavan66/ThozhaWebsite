import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
export const loadGLB = (name) => new Promise((res, rej) => loader.load(`/models/${name}.glb`, res, undefined, rej));
export function loadHDRI(renderer, name) {
  return new Promise((res) => new RGBELoader().load(`/hdri/${name}.hdr`, (t) => { const pm = new THREE.PMREMGenerator(renderer); const e = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose(); res(e); }));
}
