import * as THREE from 'three';
import { instanceGLB } from '../core/assets.js';
import { PAL } from '../core/kit.js';

/* Shared helpers for the Thozha-facility sets built in Blender (blender/facility.py). The GLBs carry baked AO
   (occlusionTexture) and baked lit-albedo (emissiveTexture, texCoord 1); chapters animate named nodes. */
export async function loadSet(name, { gain = 1, env = 0.4, shadowStatic = false } = {}) {
  const { scene: root } = await instanceGLB(name);
  const nodes = {}, mats = {};
  root.traverse((o) => {
    if (o.name) nodes[o.name] = o;
    if (!o.isMesh) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    ms.forEach((m) => {
      if (m.name) mats[m.name] = m;
      m.envMapIntensity = env;
      if (m.emissiveMap) { m.emissiveIntensity = gain; m.userData.baked = true; }
    });
    o.userData.static = !!(o.name.endsWith('_static'));
    if (shadowStatic && o.userData.static) o.receiveShadow = true;
  });
  return { root, nodes, mats };
}

/* canvas texture oriented for glTF UVs (flipY false). draw(g, W, H, t, ...args) */
export function glbScreen(W, H, draw) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  let last = -1;
  return { cv, g, tex, draw(t, ...a) { if (t - last < 1 / 30 && t >= last) return; last = t; draw(g, W, H, t, ...a); tex.needsUpdate = true; }, force(t, ...a) { last = t; draw(g, W, H, t, ...a); tex.needsUpdate = true; } };
}
export const screenBasic = (tex, k = 1) => { const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); m.color.setScalar(k); return m; };

/* additive light sheet / soft cone helpers kept local so chapters stay self-contained */
export function lightSheet(w, h, color = '#ff4d5e') {
  const m = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uI: { value: 1 }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 uC; uniform float uI,uT; varying vec2 vUv; void main(){ float fall=pow(vUv.y,1.8); float edge=smoothstep(0.,.06,vUv.x)*smoothstep(1.,.94,vUv.x); float scan=.75+.25*sin(vUv.x*180.+uT*3.); float a=fall*edge*scan*uI; gl_FragColor=vec4(uC*a*.55,a*.55); }',
  });
  const g = new THREE.PlaneGeometry(w, h); const mesh = new THREE.Mesh(g, m); mesh.userData.U = m.uniforms; mesh.frustumCulled = false; return mesh;
}
const _c = {}; export const col = (c) => (_c[c] ||= new THREE.Color(c));
export { PAL };
