import * as THREE from 'three';
import { instanceGLB } from '../core/assets.js';
import { fastCanvasTex } from '../core/kit.js';

/* Helpers for the Blender-authored sets of chapters 8, 9 and 11.
   The big static surfaces (floor, walls, desk top) were lit and baked in Cycles (direct + indirect + emission,
   unique UVs, see blender/*.py). Their lighting lives in the texture, so at runtime they are shown as an
   emissive map on a dark PBR surface (keeps a soft environment reflection, no double lighting). Props keep
   ordinary PBR materials and are lit by the few dynamic lights each chapter adds. */

/** Load a set GLB and prepare it. Returns { root, nodes } where nodes maps node name -> Object3D. */
export async function loadSet(name, { lit = 1.0, propEnv = 0.6, bakedEnv = 0.5, emitCap = 99 } = {}) {
  const { scene: root } = await instanceGLB(name);
  const nodes = {};
  root.traverse((o) => {
    if (o.name) nodes[o.name] = o;
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = false;
    const m = o.material;
    if (m.name && m.name.startsWith('bk_')) {
      const nm = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: m.map, emissiveIntensity: lit, roughness: Math.max(0.3, m.roughness), metalness: 0, envMapIntensity: bakedEnv });
      nm.name = m.name; nm.userData.baked = true; o.material = nm;
    } else { m.envMapIntensity = propEnv; if (m.emissiveIntensity > emitCap) m.emissiveIntensity = emitCap; if (m.map) m.map.anisotropy = 4; }
  });
  root.updateMatrixWorld(true);
  return { root, nodes };
}

/** Replace a node's material with a canvas-driven display (UVs authored in Blender; texture must not flip). */
export function bindScreen(node, tex, intensity = 1) {
  const g = node.geometry;
  if (g && !g.attributes.uv) { // Blender omits UVs on untextured planes: derive them (u along local x, v from top along local y)
    g.computeBoundingBox(); const bb = g.boundingBox, p = g.attributes.position, uv = new Float32Array(p.count * 2);
    const ax = (bb.max.y - bb.min.y) >= (bb.max.z - bb.min.z) ? 'y' : 'z', fx = bb.max.x - bb.min.x, fy = bb.max[ax] - bb.min[ax];
    for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - bb.min.x) / fx; uv[i * 2 + 1] = (p.getComponent(i, ax === 'y' ? 1 : 2) - bb.min[ax]) / fy; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  tex.flipY = false; if (tex.isCanvasTexture) fastCanvasTex(tex); else tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); m.color.setScalar(intensity);
  node.material = m; return m;
}

/** Keep a horizontal span in frame regardless of aspect: returns the vertical fov (deg) that shows `hfov` degrees across. */
export function fovFor(aspect, vfovLandscape, hfovPortrait) {
  if (aspect >= 1) return vfovLandscape;
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hfovPortrait) / 2) / aspect));
}

export function worldPos(node, out = new THREE.Vector3()) { node.updateWorldMatrix(true, false); return node.getWorldPosition(out); }
